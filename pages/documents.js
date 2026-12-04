import React, { useEffect, useState } from "react";

const DocumentsPage = () => {
  const [documents, setDocuments] = useState([]);
  const [error, setError] = useState("");

  async function load() {
    const r = await fetch("/api/documents");
    if (r.status === 401) {
      window.location.href = "/login";
      return;
    }

    const j = await r.json();
    if (j.ok) setDocuments(j.data);
    else setError(j.error.message);
  }

  useEffect(() => {
    let active = true;

    fetch("/api/documents")
      .then(async (r) => {
        if (!active) return;
        if (r.status === 401) {
          window.location.href = "/login";
          return;
        }
        const j = await r.json();
        if (!active) return;
        if (j.ok) setDocuments(j.data);
        else setError(j.error.message);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });

    return () => {
      active = false;
    };
  }, []);

  async function remove(id) {
    if (!window.confirm("Remove this document and all of its chunks?")) return;

    setError("");
    try {
      const r = await fetch(`/api/documents?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const result = await r.json();

      if (!r.ok) {
        throw new Error(result.error?.message || "Could not remove document");
      }

      setDocuments((current) => current.filter((document) => document.id !== id));
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <main className="documents-page">
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <h1>Knowledge sources</h1>
        <button
          className="ghost-button"
          onClick={() => (window.location.href = "/")}
        >
          Back to chat
        </button>
      </header>
      {error && <div className="error-banner">{error}</div>}
      <div className="document-grid">
        {documents.map((d) => (
          <article className="document-card" key={d.id}>
            <h3>{d.name}</h3>
            <p className="document-status">
              {d.type.toUpperCase()} · {d.status} · {d.chunkCount || 0} chunks
            </p>
            {d.error && <p style={{ color: "#b42318" }}>{d.error}</p>}
            <button className="ghost-button" onClick={() => remove(d.id)}>
              Remove
            </button>
          </article>
        ))}
      </div>
      {documents.length === 0 && <p>No documents uploaded yet.</p>}
    </main>
  );
};

export default DocumentsPage;
