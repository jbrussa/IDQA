import os
import uuid  # Nos permite crear un identificador único a nivel global
from datetime import datetime, timedelta

from fastapi import FastAPI, Request, Body, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from classes.BOT import BOT
from classes.SQLite_service import SQLite_service

# Base de datos de ejemplo que se usa si el usuario no sube ninguna
DEFAULT_DB = "database/Chinook_Sqlite.sqlite"
SYSTEM_DB = "database/base.db"  # Para sesiones e historial
UPLOAD_FOLDER = "upload-database"  # Carpeta para bases de datos subidas por el usuario
ALLOWED_EXTENSIONS = (".db", ".sqlite", ".sqlite3")
MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB

# Límites de la demo pública (configurables por variables de entorno)
MAX_QUESTIONS_PER_IP = int(os.getenv("MAX_QUESTIONS_PER_IP", "10"))      # por IP cada 24 h
MAX_TOKENS_PER_DAY = int(os.getenv("MAX_TOKENS_PER_DAY", "300000"))      # tope global cada 24 h
MAX_QUERY_CHARS = int(os.getenv("MAX_QUERY_CHARS", "500"))               # largo máximo de una pregunta
LIMIT_WINDOW = timedelta(hours=24)
SQLITE_HEADER = b"SQLite format 3\x00"

app = FastAPI(title="IDQA - Intelligent Database Query Assistant")
bot = BOT()

# SQLite service para gestión del sistema (sesiones, historial)
system_sqlite_service = SQLite_service(SYSTEM_DB)
system_sqlite_service.create_table_sessions()
system_sqlite_service.create_table_historial()
system_sqlite_service.create_table_uso()
os.makedirs(UPLOAD_FOLDER, exist_ok=True)


class QueryModel(BaseModel):
    query: str


# Orígenes permitidos: configurables con ALLOWED_ORIGINS="https://a.com,https://b.com"
origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,https://dia-ego8.onrender.com",
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def require_session(request: Request) -> str:
    """Valida que el header 'id' corresponda a una sesión existente y vigente."""
    session_id = request.headers.get("id")
    if not session_id:
        raise HTTPException(status_code=400, detail="No existe la sesión")
    sesion = system_sqlite_service.fetch_data_session(session_id)
    system_sqlite_service.check_expiry(sesion)
    return session_id


def get_client_ip(request: Request) -> str:
    """
    IP real del visitante. Detrás de un proxy (Render, etc.) la IP directa es la
    del proxy, así que se usa el primer valor de X-Forwarded-For si existe.
    """
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def usage_for(ip: str) -> dict:
    since = datetime.now() - LIMIT_WINDOW
    used = system_sqlite_service.count_questions_by_ip(ip, since)
    return {
        "used": used,
        "limit": MAX_QUESTIONS_PER_IP,
        "remaining": max(MAX_QUESTIONS_PER_IP - used, 0),
    }


def check_limits(ip: str) -> dict:
    """Lanza 429 si se superó el límite por IP o el presupuesto global de tokens."""
    usage = usage_for(ip)
    if usage["remaining"] <= 0:
        raise HTTPException(
            status_code=429,
            detail=f"You've used your {MAX_QUESTIONS_PER_IP} free questions for today. Come back tomorrow!",
        )
    if system_sqlite_service.sum_tokens(datetime.now() - LIMIT_WINDOW) >= MAX_TOKENS_PER_DAY:
        raise HTTPException(
            status_code=429,
            detail="The demo reached its daily usage limit. Please try again tomorrow.",
        )
    return usage


def remove_uploaded_db(session_id: str) -> None:
    for ext in ALLOWED_EXTENSIONS:
        path = os.path.join(UPLOAD_FOLDER, f"{session_id}{ext}")
        if os.path.exists(path):
            os.remove(path)


# Endpoints
@app.get("/ping")
async def ping():
    return {"ping": "pong"}


@app.post("/session")
async def register_session(request: Request) -> dict[str, str]:
    session_id = str(uuid.uuid4())
    system_sqlite_service.insert_session(session_id, get_client_ip(request))
    return {"id": session_id}


@app.post("/query")
def query(request: Request, query: QueryModel = Body(...)):
    session_id = require_session(request)

    text = query.query.strip()
    if not text:
        raise HTTPException(status_code=400, detail="La consulta está vacía")
    if len(text) > MAX_QUERY_CHARS:
        raise HTTPException(
            status_code=400,
            detail=f"Questions can be up to {MAX_QUERY_CHARS} characters long.",
        )

    ip = get_client_ip(request)
    usage = check_limits(ip)

    data_sqlite_service = SQLite_service.create_for_session(session_id, DEFAULT_DB)

    dateTimeQuery = datetime.now()
    try:
        response, tokens = bot.message(text, session_id, data_sqlite_service)
    except Exception as e:
        print(f"Error al consultar al modelo: {e}")
        raise HTTPException(
            status_code=502,
            detail="The AI service is not available right now. Please try again later.",
        )
    dateTimeResponse = datetime.now()

    system_sqlite_service.insert_uso(ip, session_id, tokens)
    system_sqlite_service.insert_historial(
        session_id, text, response, dateTimeQuery, dateTimeResponse
    )
    return {"response": response, "remaining": usage["remaining"] - 1}


@app.get("/usage")
async def get_usage(request: Request):
    """Preguntas usadas y restantes para la IP del visitante."""
    return usage_for(get_client_ip(request))


@app.post("/upload-db")
async def upload_database(request: Request, file: UploadFile = File(...)):
    session_id = require_session(request)

    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    file_extension = os.path.splitext(file.filename)[1].lower()
    if file_extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Only .db, .sqlite or .sqlite3 files are allowed")

    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File is too large (max 50 MB)")
    if not content.startswith(SQLITE_HEADER):
        raise HTTPException(status_code=400, detail="The file is not a valid SQLite database")

    # Una sola base por sesión
    remove_uploaded_db(session_id)
    with open(os.path.join(UPLOAD_FOLDER, f"{session_id}{file_extension}"), "wb") as buffer:
        buffer.write(content)

    return {"message": "Archivo subido correctamente"}


@app.delete("/upload-db")
async def reset_database(request: Request):
    """Vuelve a la base de datos de ejemplo."""
    session_id = require_session(request)
    remove_uploaded_db(session_id)
    return {"message": "Usando la base de datos de ejemplo"}


@app.get("/schema", response_model=dict[str, list[dict[str, str]]])
async def get_schema(request: Request):
    """
    Devuelve el esquema de la base de datos del usuario si subió una,
    o el de la base de datos de ejemplo si no.
    """
    session_id = request.headers.get("id")
    data_sqlite_service = SQLite_service.create_for_session(session_id, DEFAULT_DB)
    return data_sqlite_service.get_schema()
