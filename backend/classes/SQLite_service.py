import json
import sqlite3
from typing import List, Dict
import os
from pathlib import Path
from datetime import datetime,timedelta
from fastapi import HTTPException


class SQLite_service:
    def __init__(self, db_path: str):
        self.db_path = db_path

    def get_connection(self, read_only: bool = False):
        if read_only:
            # Modo solo lectura a nivel SQLite: ninguna consulta puede modificar la base
            uri = Path(self.db_path).resolve().as_uri() + "?mode=ro"
            return sqlite3.connect(uri, uri=True)
        return sqlite3.connect(self.db_path)

    @staticmethod
    def get_database_path_for_session(session_id: str, default_db: str = "database/Chinook_Sqlite.sqlite") -> str:
        """
        Determina qué base de datos usar para una sesión:
        - Si existe una base de datos personalizada para la sesión, la usa
        - Si no, usa la base de datos por defecto
        """
       
        if not session_id:
            return default_db
        
        upload_folder = "upload-database"
        
        # Buscar archivos con diferentes extensiones
        possible_extensions = ['.db', '.sqlite', '.sqlite3']
        
        for ext in possible_extensions:
            custom_db_path = os.path.join(upload_folder, f"{session_id}{ext}")
            if os.path.exists(custom_db_path):
                print(f" Usando base de datos personalizada: {custom_db_path}")
                return custom_db_path
        
        print(f" Usando base de datos por defecto: {default_db}")
        return default_db
    
    @classmethod
    def create_for_session(cls, session_id: str, default_db: str = "database/Chinook_Sqlite.sqlite"):
        """
        Factory method para crear una instancia de SQLite_service 
        con la base de datos apropiada para la sesión
        """
        db_path = cls.get_database_path_for_session(session_id, default_db)
        return cls(db_path)

    def get_schema(self) -> Dict[str, List[Dict[str, str]]]: 
        """
        Devuelve el esquema de la base de datos:
        {
            "nombre_tabla": [
                {"name": "columna", "type": "tipo"},
                ...
            ],
            ...
        }
        """
        schema = {}
        with self.get_connection() as conn:
            cursor = conn.cursor()

            # Obtener nombres de todas las tablas
            cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';")
            tables = cursor.fetchall()  # Lista como: [("clientes",), ("pedidos",)]

            for (table_name,) in tables:
                cursor.execute(f"PRAGMA table_info('{table_name}');")
                columns = cursor.fetchall()
                schema[table_name] = [
                    {"name": col[1], "type": col[2]} for col in columns
                ]

        return schema
    

    def execute_sql_query(self, sql_code: str, read_only: bool = False) -> str:
        try:
            with self.get_connection(read_only=read_only) as conn:
                cursor = conn.cursor()
                cursor.execute(sql_code)

                if cursor.description is not None:
                    # Buscamos el nombre de las columnas
                    columns = [desc[0] for desc in cursor.description]
                    # Obtenemos todas las filas, lista de tuplas
                    rows = cursor.fetchall()
                    # Convertimos las filas a una lista de diccionarios
                    result = [dict(zip(columns, row)) for row in rows]
                    return json.dumps(result, indent=2)
                else:
                    conn.commit()
                    return json.dumps({"status": "success", "rows_affected": cursor.rowcount})

        except sqlite3.Error as e:
            return json.dumps({"status": "error", "message": str(e)})
        
    ## SESIONES

    # Crear tabla de sesiones si no existe
    def create_table_sessions(self) -> None:
        # Ruta completa a la base de datos dentro de 'db'
        db_path = os.path.join("database", "base.db")

       # Usamos with para manejar la conexión automáticamente, se cierra sola
        with sqlite3.connect(db_path) as conn:

            cursor = conn.cursor()
            # Crear la tabla para almacenar sesiones
            cursor.execute("""
            CREATE TABLE IF NOT EXISTS sesiones (
                id TEXT NOT NULL,
                ip TEXT NOT NULL,
                fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """)
             # Guardar cambios
            conn.commit()

        return

    def insert_session(self, session_id: str, ip_cliente: str) -> None:
        
        # Fecha y hora actual en formato para la bd
        dateTime = datetime.now().isoformat()   

        db_path = os.path.join("database", "base.db")

        with sqlite3.connect(db_path) as conn:

            cursor = conn.cursor()
            # Insertamos datos en tabla sesiones
            cursor.execute("INSERT INTO sesiones (id, ip, fecha) VALUES (?, ?, ?)", (session_id, ip_cliente, dateTime))   
            conn.commit()

        return


    def fetch_data_session(self, session_id: str) -> list[str]:

        db_path = os.path.join("database", "base.db") 

        with sqlite3.connect(db_path) as conn:
            cursor = conn.cursor()

            # Busco en bd los datos de la session_id, y me trae solo uno. Si no existe error 400
            sesion = cursor.execute("SELECT * from sesiones where id = ?", (session_id,)).fetchone()
            if not sesion:
                raise HTTPException(status_code=400, detail="No existe la sesión")
        
        return sesion
    
    def check_expiry(self, sesion: list[str]) -> None:
        
         # Compruebo que no hayan pasado 15 minutos desde que se inició la sesión
        dateTime = sesion[2]
        dateTimeFormateado = datetime.fromisoformat(dateTime)
        if  datetime.now() - dateTimeFormateado > timedelta(minutes = 15):
            raise HTTPException(status_code=400, detail="La sesión ha caducado")
        
        return
    

    ## HISTORIAL
    def create_table_historial(self) -> None:
        # Ruta completa a la base de datos dentro de 'db'
        db_path = os.path.join("database", "base.db")

       # Usamos with para manejar la conexión automáticamente, se cierra sola
        with sqlite3.connect(db_path) as conn:

            cursor = conn.cursor()
            # Crear la tabla para almacenar historial
            cursor.execute("""
            CREATE TABLE IF NOT EXISTS historial (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                idsession TEXT NOT NULL,
                rol TEXT NOT NULL,
                mensaje TEXT NOT NULL,
                fecha_hora DATETIME DEFAULT CURRENT_TIMESTAMP)
            """)
             # Guardar cambios
            conn.commit()

        return
    
    def insert_historial(self, session_id: str, query: str, response:str, dateTimeQuery: datetime, dateTimeResponse: datetime) -> None:
            
            # Fecha y hora en formato para la bd
            dateTimeQueryFormatted = dateTimeQuery.isoformat()   
            dateTimeResponseFormatted = dateTimeResponse.isoformat()   

            db_path = os.path.join("database", "base.db")

            with sqlite3.connect(db_path) as conn:

                cursor = conn.cursor()

                # Insertamos datos en tabla historial
                cursor.execute("INSERT INTO historial (idsession, rol, mensaje, fecha_hora) VALUES (?, ?, ?, ?)", (session_id, "user", query, dateTimeQueryFormatted)) 
                cursor.execute("INSERT INTO historial (idsession, rol, mensaje, fecha_hora) VALUES (?, ?, ?, ?)", (session_id, "assistant", response, dateTimeResponseFormatted))   
                conn.commit()

    def search_history(self, session_id: str, limit: int = 10) -> list[str]:
        """Devuelve los últimos `limit` mensajes de la sesión, en orden cronológico."""
        db_path = os.path.join("database", "base.db")

        with sqlite3.connect(db_path) as conn:
            cursor = conn.cursor()
            history = cursor.execute("""
                SELECT rol, mensaje FROM (
                    SELECT rol, mensaje, id FROM historial
                    WHERE idsession = ?
                    ORDER BY id DESC
                    LIMIT ?
                ) ORDER BY id ASC
            """, (session_id, limit)).fetchall()

        # formatear en par rol mensaje
        return [f"{rol}: {mensaje}" for rol, mensaje in history]

    ## USO (límites de la demo)
    def create_table_uso(self) -> None:
        with sqlite3.connect(self.db_path) as conn:
            conn.execute("""
            CREATE TABLE IF NOT EXISTS uso (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ip TEXT NOT NULL,
                idsession TEXT NOT NULL,
                fecha_hora TEXT NOT NULL,
                tokens INTEGER NOT NULL DEFAULT 0
            )
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_uso_fecha ON uso (fecha_hora)")
            conn.commit()

    def insert_uso(self, ip: str, session_id: str, tokens: int) -> None:
        with sqlite3.connect(self.db_path) as conn:
            conn.execute(
                "INSERT INTO uso (ip, idsession, fecha_hora, tokens) VALUES (?, ?, ?, ?)",
                (ip, session_id, datetime.now().isoformat(), tokens),
            )
            conn.commit()

    def count_questions_by_ip(self, ip: str, since: datetime) -> int:
        with sqlite3.connect(self.db_path) as conn:
            return conn.execute(
                "SELECT COUNT(*) FROM uso WHERE ip = ? AND fecha_hora >= ?",
                (ip, since.isoformat()),
            ).fetchone()[0]

    def sum_tokens(self, since: datetime) -> int:
        with sqlite3.connect(self.db_path) as conn:
            return conn.execute(
                "SELECT COALESCE(SUM(tokens), 0) FROM uso WHERE fecha_hora >= ?",
                (since.isoformat(),),
            ).fetchone()[0]
