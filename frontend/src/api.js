// URL del backend: configurable con REACT_APP_API_URL (ver .env.example)
export const API_BASE_URL = (
  process.env.REACT_APP_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

async function parse(response) {
  let data = null;
  try {
    data = await response.json();
  } catch {
    /* respuesta sin cuerpo JSON */
  }
  if (!response.ok) {
    const error = new Error(
      (data && data.detail) || `Request failed (${response.status})`
    );
    error.status = response.status;
    throw error;
  }
  return data;
}

export const isSessionError = (error) =>
  error.status === 400 && /sesi[oó]n/i.test(error.message);

export const api = {
  createSession: () =>
    fetch(`${API_BASE_URL}/session`, { method: "POST" })
      .then(parse)
      .then((data) => data.id),

  getSchema: (sessionId) =>
    fetch(`${API_BASE_URL}/schema`, { headers: { id: sessionId } }).then(parse),

  query: (sessionId, query) =>
    fetch(`${API_BASE_URL}/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json", id: sessionId },
      body: JSON.stringify({ query }),
    }).then(parse), // { response, remaining }

  getUsage: () => fetch(`${API_BASE_URL}/usage`).then(parse),

  uploadDatabase: (sessionId, file) => {
    const formData = new FormData();
    formData.append("file", file);
    return fetch(`${API_BASE_URL}/upload-db`, {
      method: "POST",
      headers: { id: sessionId },
      body: formData,
    }).then(parse);
  },

  resetDatabase: (sessionId) =>
    fetch(`${API_BASE_URL}/upload-db`, {
      method: "DELETE",
      headers: { id: sessionId },
    }).then(parse),
};
