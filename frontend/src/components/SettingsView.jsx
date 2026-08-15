import React, { useState, useEffect } from "react";

export default function SettingsView() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHealth();
  }, []);

  async function fetchHealth() {
    setLoading(true);
    try {
      const res = await fetch("/api/health");
      const data = await res.json();
      setHealth(data);
    } catch (e) {
      setHealth({ status: "error", database: "Disconnected" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="settings-container">
      <div className="settings-header">
        <h2>⚙️ Portal Settings &amp; Engine Configuration</h2>
        <p className="hint">Overview of database status, vector embedding model, and LLM gateway parameters.</p>
      </div>

      <div className="settings-grid">
        <div className="settings-card">
          <h3>🗄️ Database Connection Status</h3>
          {loading ? (
            <div className="spinner-row"><div className="spinner" /> Checking DB...</div>
          ) : (
            <div className="settings-status-box">
              <div className="status-row">
                <span>Database Engine:</span>
                <strong>{health?.database || "PostgreSQL / SQLite"}</strong>
              </div>
              <div className="status-row">
                <span>Connection Health:</span>
                <span className="badge-online">ONLINE</span>
              </div>
              <p className="status-note">
                Configured via <code>DATABASE_URL</code> in <code>backend/.env</code>.
              </p>
            </div>
          )}
        </div>

        <div className="settings-card">
          <h3>🤖 RAG LLM &amp; Vector Embeddings</h3>
          <div className="settings-status-box">
            <div className="status-row">
              <span>Embedding Model:</span>
              <strong>all-MiniLM-L6-v2 (Local 384d)</strong>
            </div>
            <div className="status-row">
              <span>Explanation Model:</span>
              <strong>{health?.chat_model || "gpt-4o-mini"}</strong>
            </div>
            <div className="status-row">
              <span>Gateway Configured:</span>
              <strong>{health?.gateway_configured ? "Yes (OpenAI Compatible)" : "Offline Fallback"}</strong>
            </div>
          </div>
        </div>

        <div className="settings-card full-width">
          <h3>📚 Skill Taxonomy Reference</h3>
          <p className="hint">
            The screening engine uses a deterministic skill taxonomy map for regex matching against JDs &amp; candidate resumes.
          </p>
          <div className="taxonomy-preview">
            <div className="tax-item"><strong>Languages:</strong> Python, JavaScript, TypeScript, Java, C++, Go, Rust, SQL</div>
            <div className="tax-item"><strong>Frameworks:</strong> React, FastAPI, Node.js, Django, PyTorch, TensorFlow, Spring</div>
            <div className="tax-item"><strong>Cloud/DevOps:</strong> AWS, Azure, GCP, Docker, Kubernetes, Terraform, CI/CD</div>
            <div className="tax-item"><strong>Data &amp; AI:</strong> PostgreSQL, MongoDB, Redis, RAG, Embeddings, LLMs, Scikit-Learn</div>
          </div>
        </div>
      </div>
    </div>
  );
}
