# IDQA · Intelligent Database Query Assistant

**Talk to your database in plain language.** IDQA lets you upload a SQLite database, ask questions in natural language (English or Spanish), and get answers as clear tables and summaries. No SQL required.

## Features

- **Natural language → SQL**: an LLM with tool calling writes the query, runs it, reads the result and explains it. It retries on its own when a query fails.
- **Bring your own database**: drag and drop any `.db`, `.sqlite` or `.sqlite3` file, or use the built-in **Chinook** music store sample.
- **Schema explorer**: browse and search tables and columns, with color-coded types.
- **Conversation memory**: each session keeps its own chat history for follow-up questions.
- **Safe by design**: queries run on a **read-only** SQLite connection, only `SELECT`/`WITH` statements are allowed, uploads are checked for a valid SQLite header, and sessions expire after 15 minutes, and usage is rate-limited (see below).

## Tech stack

| Layer    | Technology                                           |
| -------- | ---------------------------------------------------- |
| Frontend | React 19, react-markdown + GFM, custom CSS           |
| Backend  | Python, FastAPI                                      |
| Database | SQLite (user data + sessions/history)                |
| AI       | OpenAI Chat Completions with function calling        |

## How it works

```
User question ──► FastAPI /query ──► LLM (schema + history as context)
                                         │  tool call: execute_sql_query(sql)
                                         ▼
                                SQLite (read-only connection)
                                         │  rows as JSON
                                         ▼
                                 LLM writes the answer (Markdown) ──► React chat
```

## Running locally

### Backend (`/backend`)

Requires Python 3.10+.

```bash
cd backend
python -m venv venv
# Windows: .\venv\Scripts\activate   ·   Linux/macOS: . venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env`:

```env
OPENAI_API_KEY=sk-...
# Optional
OPENAI_MODEL=gpt-4.1-mini
ALLOWED_ORIGINS=http://localhost:3000

# Public demo limits (rolling 24 h window)
MAX_QUESTIONS_PER_IP=10
MAX_TOKENS_PER_DAY=300000
MAX_QUERY_CHARS=500
```

Start the API at http://localhost:8000 (interactive docs at `/docs`):

```bash
uvicorn main:app --reload --port 8000
```

### Frontend (`/frontend`)

Requires Node 18+.

```bash
cd frontend
npm install
npm start
```

The app opens at http://localhost:3000. By default it talks to `http://localhost:8000`. To point it at another backend, create `frontend/.env.local`:

```env
REACT_APP_API_URL=https://your-backend.example.com
```

## API

| Method   | Endpoint     | Description                                    |
| -------- | ------------ | ---------------------------------------------- |
| `POST`   | `/session`   | Creates a session and returns its `id`         |
| `POST`   | `/query`     | Asks a question (header `id`, body `{query}`)  |
| `POST`   | `/upload-db` | Uploads a SQLite file for the session          |
| `DELETE` | `/upload-db` | Goes back to the sample database               |
| `GET`    | `/schema`    | Returns the active database schema             |
| `GET`    | `/usage`     | Questions used / left for the visitor's IP     |
| `GET`    | `/ping`      | Health check                                   |

## Demo usage limits

The public demo has no user accounts, so usage is capped in three layers:

1. **Per visitor**: 10 questions per IP every 24 hours (`MAX_QUESTIONS_PER_IP`). The UI shows how many are left.
2. **Global budget**: once all visitors together spend `MAX_TOKENS_PER_DAY` tokens in 24 hours, the demo pauses until the window frees up. This protects the bill even if someone rotates IPs.
3. **Per question**: questions are capped at 500 characters, only the last 10 chat messages are sent as context, and each model answer is capped at 1,000 tokens.

Failed requests (e.g. an OpenAI outage) don't count against a visitor's quota.
