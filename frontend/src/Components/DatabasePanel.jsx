import { useRef, useState } from "react";
import {
  AlertIcon,
  CheckIcon,
  DatabaseIcon,
  ResetIcon,
  UploadIcon,
} from "./Icons";

const ALLOWED = ["db", "sqlite", "sqlite3"];

const formatSize = (bytes) =>
  bytes > 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${(bytes / 1024).toFixed(1)} KB`;

const DatabasePanel = ({ dbInfo, tableCount, onUpload, onReset, disabled }) => {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState({ type: "idle" });

  const selectFile = (selected) => {
    if (!selected) return;
    const ext = selected.name.split(".").pop().toLowerCase();
    if (!ALLOWED.includes(ext)) {
      setFile(null);
      setStatus({ type: "error", text: "Only .db, .sqlite or .sqlite3 files." });
      return;
    }
    setFile(selected);
    setStatus({ type: "idle" });
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (!disabled) selectFile(e.dataTransfer.files?.[0]);
  };

  const handleUpload = async () => {
    if (!file) return;
    setStatus({ type: "uploading" });
    try {
      await onUpload(file);
      setStatus({ type: "success", text: `${file.name} is ready. Ask away!` });
      setFile(null);
    } catch (error) {
      setStatus({ type: "error", text: error.message });
    }
  };

  const handleReset = async () => {
    try {
      await onReset();
      setStatus({ type: "idle" });
    } catch (error) {
      setStatus({ type: "error", text: error.message });
    }
  };

  return (
    <div className="db-panel">
      <div className="current-db">
        <span className="current-db__icon">
          <DatabaseIcon size={20} />
        </span>
        <div>
          <p className="current-db__label">
            {dbInfo.custom ? "Your database" : "Sample database"}
          </p>
          <p className="current-db__name" title={dbInfo.name}>
            {dbInfo.name}
          </p>
          <p className="current-db__meta">
            {tableCount != null ? `${tableCount} tables` : "Loading schema…"}
          </p>
        </div>
        {dbInfo.custom && (
          <button
            className="icon-btn"
            onClick={handleReset}
            title="Back to sample database"
            aria-label="Back to sample database"
          >
            <ResetIcon size={16} />
          </button>
        )}
      </div>

      <div
        className={`dropzone ${dragging ? "dropzone--active" : ""} ${
          disabled ? "dropzone--disabled" : ""
        }`}
        onClick={() => !disabled && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".db,.sqlite,.sqlite3"
          hidden
          onChange={(e) => {
            selectFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <span className="dropzone__icon">
          <UploadIcon size={22} />
        </span>
        {file ? (
          <>
            <p className="dropzone__title">{file.name}</p>
            <p className="dropzone__hint">{formatSize(file.size)}</p>
          </>
        ) : (
          <>
            <p className="dropzone__title">
              Drop your SQLite file or <span>browse</span>
            </p>
            <p className="dropzone__hint">.db · .sqlite · .sqlite3 — up to 50 MB</p>
          </>
        )}
      </div>

      {file && (
        <button
          className="btn btn--primary btn--block"
          onClick={handleUpload}
          disabled={status.type === "uploading" || disabled}
        >
          {status.type === "uploading" ? (
            <>
              <span className="spinner" /> Uploading…
            </>
          ) : (
            <>
              <UploadIcon size={16} /> Upload database
            </>
          )}
        </button>
      )}

      {status.type === "success" && (
        <p className="notice notice--success">
          <CheckIcon size={16} /> {status.text}
        </p>
      )}
      {status.type === "error" && (
        <p className="notice notice--error">
          <AlertIcon size={16} /> {status.text}
        </p>
      )}

      <p className="db-panel__note">
        Queries run in read-only mode. Uploaded files are linked to your
        session only.
      </p>
    </div>
  );
};

export default DatabasePanel;
