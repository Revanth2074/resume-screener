import React, { useState, useEffect } from "react";

export default function HistoryView({ onLoadRun }) {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchRuns();
  }, []);

  async function fetchRuns() {
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("screener_token");
      const res = await fetch("/api/runs", { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!res.ok) throw new Error("Failed to fetch historical runs.");
      const data = await res.json();
      setRuns(data);
    } catch (e) {
      setError("Could not connect to database history.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectRun(runId) {
    try {
      const token = localStorage.getItem("screener_token");
      const res = await fetch(`/api/runs/${runId}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!res.ok) throw new Error("Failed to load run details.");
      const data = await res.json();
      onLoadRun(data);
    } catch (e) {
      alert("Error loading run from database.");
    }
  }

  const filteredRuns = runs.filter((r) =>
    r.job_title?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="history-container">
      <div className="history-header">
        <h2>📁 PostgreSQL Screening History &amp; Saved Runs</h2>
        <p className="hint">View, search, and reload previous candidate shortlists stored in PostgreSQL database.</p>

        <div className="history-search-bar">
          <input
            type="text"
            placeholder="Search saved screening runs by job title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="secondary-btn" onClick={fetchRuns}>
            🔄 Refresh DB
          </button>
        </div>
      </div>

      {loading && (
        <div className="spinner-row">
          <div className="spinner" /> Loading saved screening runs from database…
        </div>
      )}

      {error && <div className="error-banner">{error}</div>}

      {!loading && filteredRuns.length === 0 && (
        <div className="empty-state-box">
          <p>No saved screening runs found matching "{search}".</p>
        </div>
      )}

      <div className="history-grid">
        {filteredRuns.map((r) => {
          const dateStr = new Date(r.created_at).toLocaleString();
          return (
            <div key={r.id} className="history-card" onClick={() => handleSelectRun(r.id)}>
              <div className="history-card-top">
                <span className="db-pill">DB Recorded</span>
                <span className="date-tag">{dateStr}</span>
              </div>
              <h3 className="history-title">{r.job_title}</h3>
              <div className="history-stats">
                <div>Candidates Analyzed: <strong>{r.total_candidates}</strong></div>
                <div>Shortlisted: <strong>{r.top_n}</strong></div>
              </div>
              <button className="primary-btn full-width" style={{ marginTop: 12 }}>
                Load Shortlist &amp; Pipeline ➔
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
