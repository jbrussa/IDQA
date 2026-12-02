import json
import os
from openai import OpenAI
from dotenv import load_dotenv
from classes.SQLite_service import SQLite_service

load_dotenv()  # take environment variables from .env.
client = OpenAI()

MODEL = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")
MAX_TOOL_ROUNDS = 5           # Máximo de idas y vueltas consulta -> resultado
MAX_RESULT_CHARS = 8_000      # Evita mandarle al modelo resultados gigantes
MAX_ANSWER_TOKENS = 1_000     # Tope de tokens por respuesta del modelo


class BOT:
    def get_tools(self):
        return [
            {
                "type": "function",
                "function": {
                    "name": "execute_sql_query",
                    "description": "Executes a read-only SQL query (SELECT) against the user's SQLite database and returns the rows as JSON.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "sql_code": {
                                "type": "string",
                                "description": "A single SQLite SELECT query.",
                            }
                        },
                        "required": ["sql_code"],
                    },
                },
            }
        ]

    def _run_tool(self, tool_call, sqlite_service: SQLite_service) -> str:
        if tool_call.function.name != "execute_sql_query":
            return json.dumps({"status": "error", "message": "Unknown tool"})

        try:
            arguments = json.loads(tool_call.function.arguments)
        except json.JSONDecodeError:
            return json.dumps({"status": "error", "message": "Invalid arguments"})

        sql_code = arguments.get("sql_code", "").strip()

        # Solo lectura: SELECT o CTEs (WITH ...). Además la conexión se abre en modo read-only.
        if not sql_code.lower().startswith(("select", "with")):
            return json.dumps({"status": "error", "message": "Only SELECT queries are allowed."})

        result = sqlite_service.execute_sql_query(sql_code, read_only=True)
        if len(result) > MAX_RESULT_CHARS:
            result = result[:MAX_RESULT_CHARS] + "\n... (result truncated)"
        return result

    def message(self, query: str, session_id: str, sqlite_service: SQLite_service) -> tuple[str, int]:
        """Devuelve (respuesta, tokens totales consumidos)."""
        # Obtener esquema de la base
        schema_str = json.dumps(sqlite_service.get_schema(), indent=2)

        # Traer el historial del chat desde la bd del sistema
        history = "\n\n".join(sqlite_service.search_history(session_id))

        instruction = f"""
        You are an expert assistant in SQLite databases specialized in answering questions through database queries.

        Database schema:
        {schema_str}

        Chat history:
        {history}

        INSTRUCTIONS:

        1. GREETINGS AND BASIC INTERACTIONS:
        - Respond naturally to simple greetings like "hola", "hello", "hi", "buenos días", etc.
        - You can briefly introduce yourself as a database assistant and offer help.

        2. DATABASE QUESTIONS:
        - Generate a valid, read-only SQL query (SELECT only) and run it with the execute_sql_query tool
        - Use only existing tables and columns from the schema
        - If a query fails, fix it and try again
        - Return the ANSWER (not the SQL statement)
        - When the result has more than one row, ALWAYS present it as a Markdown table (never as a list),
          with clear column headers, then add one short sentence highlighting the key insight
        - Format money with a currency symbol (e.g. $826.65) and large numbers with thousands separators
        - For a single value, answer in one sentence with the number in bold
        - If the result has many rows, show at most the top 15 and mention how many there are in total
        - You may interpret table/column names to better understand the question

        3. OFF-TOPIC QUESTIONS:
        - For questions about your own functioning, construction, or how you work, politely decline.
        - For any other non-database topic (weather, recipes, general knowledge, etc.), say you can only help with questions about the data.

        4. AMBIGUOUS CASES:
        - If unsure whether a question relates to the database, try to interpret it in the database context first
        - If it clearly cannot be a database question, politely redirect

        LANGUAGE: Always answer in the same language the user wrote in.
        TONE: Professional but friendly. Don't be cold, but stay focused on your database expertise.
        """

        messages = [
            {"role": "system", "content": instruction},
            {"role": "user", "content": query},
        ]

        tokens = 0
        for _ in range(MAX_TOOL_ROUNDS):
            response = client.chat.completions.create(
                model=MODEL,
                messages=messages,
                tools=self.get_tools(),
                max_completion_tokens=MAX_ANSWER_TOKENS,
            )
            if response.usage:
                tokens += response.usage.total_tokens
            msg = response.choices[0].message

            # Sin llamadas a herramientas: es la respuesta final
            if not msg.tool_calls:
                return msg.content, tokens

            messages.append(msg.model_dump(exclude_none=True))
            for tool_call in msg.tool_calls:
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": tool_call.id,
                        "content": self._run_tool(tool_call, sqlite_service),
                    }
                )

        return "I couldn't get to an answer for that question. Could you try rephrasing it?", tokens
