import { useCallback, useEffect, useRef, useState } from "react";
import background from "../assets/section6-background.png";
import { api, isSessionError } from "../api";
import ChatPanel from "./ChatPanel";
import DatabasePanel from "./DatabasePanel";
import SchemaPanel from "./SchemaPanel";
import { DatabaseIcon, TableIcon } from "./Icons";

const SAMPLE_DB = { name: "Chinook music store", custom: false };

const SAMPLE_SUGGESTIONS = [
  "Which music genres generate the most revenue?",
  "Who are the top 5 customers by total spent?",
  "How many tracks does each media type have?",
  "Which sales agent closed the most sales?",
];

const CUSTOM_SUGGESTIONS = [
  "What tables does this database have?",
  "Give me a quick summary of the data",
  "Which table has the most rows?",
];

const Playground = () => {
  const [sessionId, setSessionId] = useState(null);
  const [connection, setConnection] = useState("connecting");
  const [dbInfo, setDbInfo] = useState(SAMPLE_DB);
  const [schema, setSchema] = useState(null);
  const [messages, setMessages] = useState([]);
  const [thinking, setThinking] = useState(false);
  const [tab, setTab] = useState("database");
  const [usage, setUsage] = useState(null); // { remaining, limit }
  const started = useRef(false);

  const startSession = useCallback(async () => {
    setConnection("connecting");
    try {
      const id = await api.createSession();
      setSessionId(id);
      setConnection("ready");
      return id;
    } catch (error) {
      console.error("Could not create session:", error);
      setConnection("error");
      throw error;
    }
  }, []);

  // Crear la sesión al montar (una sola vez, incluso en StrictMode)
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startSession().catch(() => {});
    api
      .getUsage()
      .then(setUsage)
      .catch(() => {});
  }, [startSession]);

  // Recargar el esquema cuando cambia la sesión o la base activa
  useEffect(() => {
    if (!sessionId) return;
    setSchema(null);
    api
      .getSchema(sessionId)
      .then(setSchema)
      .catch((error) => console.error("Could not load schema:", error));
  }, [sessionId, dbInfo]);

  // Ejecuta una llamada con la sesión; si caducó, crea otra y reintenta
  const withSession = async (fn) => {
    try {
      return await fn(sessionId);
    } catch (error) {
      if (!isSessionError(error)) throw error;
      const newId = await startSession();
      setDbInfo(SAMPLE_DB); // la base subida pertenecía a la sesión anterior
      return fn(newId);
    }
  };

  const sendMessage = async (query) => {
    setMessages((prev) => [...prev, { role: "user", text: query }]);
    setThinking(true);
    try {
      const data = await withSession((id) => api.query(id, query));
      setMessages((prev) => [...prev, { role: "assistant", text: data.response }]);
      setUsage((u) => u && { ...u, remaining: data.remaining });
    } catch (error) {
      if (error.status === 429) setUsage((u) => u && { ...u, remaining: 0 });
      setMessages((prev) => [
        ...prev,
        {
          role: "error",
          text: error.message || "Something went wrong. Please try again.",
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const uploadDatabase = async (file) => {
    await withSession((id) => api.uploadDatabase(id, file));
    setDbInfo({ name: file.name, custom: true });
    setMessages([]);
    setTab("schema");
  };

  const resetDatabase = async () => {
    await withSession((id) => api.resetDatabase(id));
    setDbInfo(SAMPLE_DB);
    setMessages([]);
  };

  const tableCount = schema ? Object.keys(schema).length : null;

  return (
    <section className="playground" id="demo">
      <img className="playground__bg" src={background} alt="" />
      <div className="playground__overlay" />

      <div className="playground__inner">
        <div className="section-heading">
          <span className="eyebrow">Live demo</span>
          <h2>Ask your first question</h2>
          <p>
            Start with the sample music store database, or upload your own
            SQLite file.
          </p>
        </div>

        <div className="workspace">
          <aside className="sidebar">
            <div className="tabs" role="tablist">
              <button
                role="tab"
                aria-selected={tab === "database"}
                className={tab === "database" ? "active" : ""}
                onClick={() => setTab("database")}
              >
                <DatabaseIcon size={15} /> Database
              </button>
              <button
                role="tab"
                aria-selected={tab === "schema"}
                className={tab === "schema" ? "active" : ""}
                onClick={() => setTab("schema")}
              >
                <TableIcon size={15} /> Schema
                {tableCount != null && <span className="badge">{tableCount}</span>}
              </button>
            </div>
            <div className="sidebar__content">
              {tab === "database" ? (
                <DatabasePanel
                  dbInfo={dbInfo}
                  tableCount={tableCount}
                  onUpload={uploadDatabase}
                  onReset={resetDatabase}
                  disabled={connection !== "ready"}
                />
              ) : (
                <SchemaPanel schema={schema} />
              )}
            </div>
          </aside>

          <ChatPanel
            messages={messages}
            thinking={thinking}
            onSend={sendMessage}
            onClear={() => setMessages([])}
            suggestions={dbInfo.custom ? CUSTOM_SUGGESTIONS : SAMPLE_SUGGESTIONS}
            connection={connection}
            dbName={dbInfo.name}
            usage={usage}
          />
        </div>
      </div>
    </section>
  );
};

export default Playground;
