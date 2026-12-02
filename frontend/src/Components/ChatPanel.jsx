import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlertIcon, SendIcon, SparkIcon, TrashIcon } from "./Icons";

const MAX_QUERY_CHARS = 500;

const STATUS_LABEL = {
  connecting: "Waking up the server…",
  ready: "Online",
  error: "Server unavailable",
};

const ChatPanel = ({
  messages,
  thinking,
  onSend,
  onClear,
  suggestions,
  connection,
  dbName,
  usage,
}) => {
  const [draft, setDraft] = useState("");
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const outOfQuestions = usage?.remaining === 0;
  const ready = connection === "ready" && !outOfQuestions;

  // Scroll al último mensaje, solo dentro del contenedor
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  // Textarea que crece con el contenido
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  const submit = (text = draft) => {
    const query = text.trim();
    if (!query || thinking || !ready) return;
    onSend(query);
    setDraft("");
  };

  return (
    <div className="chat">
      <div className="chat__header">
        <div className="chat__identity">
          <span className="avatar">
            <SparkIcon size={16} />
          </span>
          <div>
            <p className="chat__title">IDQA assistant</p>
            <p className={`chat__status chat__status--${connection}`}>
              <span className="dot" /> {STATUS_LABEL[connection]}
              {ready && <> · querying <strong>{dbName}</strong></>}
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <button className="icon-btn" onClick={onClear} title="Clear chat" aria-label="Clear chat">
            <TrashIcon size={16} />
          </button>
        )}
      </div>

      <div className="chat__messages" ref={scrollRef}>
        {messages.length === 0 && (
          <div className="chat__empty">
            <span className="chat__empty-icon">
              <SparkIcon size={26} />
            </span>
            <h3>What do you want to know?</h3>
            <p>Ask anything about the data. Try one of these:</p>
            <div className="suggestions">
              {suggestions.map((s) => (
                <button
                  key={s}
                  className="suggestion"
                  onClick={() => submit(s)}
                  disabled={!ready}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`msg msg--${m.role}`}>
            {m.role === "assistant" && (
              <span className="avatar avatar--small">
                <SparkIcon size={13} />
              </span>
            )}
            {m.role === "error" && (
              <span className="avatar avatar--small avatar--error">
                <AlertIcon size={13} />
              </span>
            )}
            <div className="msg__bubble">
              {m.role === "assistant" ? (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    table: ({ node, ...props }) => (
                      <div className="table-wrap">
                        <table {...props} />
                      </div>
                    ),
                  }}
                >
                  {m.text}
                </ReactMarkdown>
              ) : (
                m.text
              )}
            </div>
          </div>
        ))}

        {thinking && (
          <div className="msg msg--assistant">
            <span className="avatar avatar--small">
              <SparkIcon size={13} />
            </span>
            <div className="msg__bubble typing" aria-label="Thinking">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}
      </div>

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <textarea
          ref={inputRef}
          rows={1}
          value={draft}
          maxLength={MAX_QUERY_CHARS}
          disabled={outOfQuestions}
          placeholder={
            outOfQuestions
              ? "You've used all your questions for today"
              : ready
              ? "Ask a question about your data…"
              : "Connecting…"
          }
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button
          type="submit"
          className="send-btn"
          disabled={!draft.trim() || thinking || !ready}
          aria-label="Send"
        >
          <SendIcon size={18} />
        </button>
      </form>
      <p className="composer__hint">
        {usage && (
          <span className={`quota ${usage.remaining <= 2 ? "quota--low" : ""}`}>
            {usage.remaining} of {usage.limit} free questions left today
          </span>
        )}
        {usage && " · "}
        Enter to send · Shift + Enter for a new line
      </p>
    </div>
  );
};

export default ChatPanel;
