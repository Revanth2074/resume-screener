import React from "react";

export default function PipelineView({ results, onSelectCandidate, onUpdateStage }) {
  const STAGES = [
    { key: "Shortlisted", title: "🎯 Shortlisted", color: "var(--teal)" },
    { key: "Phone Screen", title: "📞 Phone Screen", color: "var(--amber)" },
    { key: "Technical Interview", title: "💻 Tech Interview", color: "#3b82f6" },
    { key: "Offer Extended", title: "🎉 Offer Extended", color: "#10b981" },
    { key: "Rejected", title: "🚫 Rejected", color: "var(--clay)" },
  ];

  if (!results || results.length === 0) {
    return (
      <div className="empty-state-box">
        <h3>No candidates in pipeline yet</h3>
        <p>Run candidate matching in the Screener tab to populate the KanBan pipeline board.</p>
      </div>
    );
  }

  return (
    <div className="pipeline-container">
      <div className="pipeline-header">
        <h2>📋 Recruitment Pipeline &amp; Lifecycle Board</h2>
        <p className="hint">Track candidates across interview stages. Click any candidate to view notes.</p>
      </div>

      <div className="kanban-board">
        {STAGES.map((stg) => {
          const colCandidates = results.filter(
            (c) => (c.stage || "Shortlisted") === stg.key
          );

          return (
            <div key={stg.key} className="kanban-column">
              <div className="column-header" style={{ borderTopColor: stg.color }}>
                <h3>{stg.title}</h3>
                <span className="column-count">{colCandidates.length}</span>
              </div>

              <div className="column-cards">
                {colCandidates.map((c) => (
                  <div
                    key={c.candidate_id}
                    className="kanban-card"
                    onClick={() => onSelectCandidate(c)}
                  >
                    <div className="card-top-row">
                      <span className="rank-badge">#{c.rank}</span>
                      <span className="score-badge">
                        {Math.round((c.overall_score || c.similarity_score) * 100)}%
                      </span>
                    </div>

                    <div className="kanban-filename">{c.filename}</div>

                    <div className="mini-skills">
                      {(c.skill_gap?.matched_skills || []).slice(0, 3).map((sk) => (
                        <span key={sk} className="mini-chip">{sk}</span>
                      ))}
                      {(c.skill_gap?.matched_skills || []).length > 3 && (
                        <span className="mini-chip overflow">
                          +{(c.skill_gap?.matched_skills || []).length - 3}
                        </span>
                      )}
                    </div>

                    {c.notes && <div className="notes-indicator">📝 Has Notes</div>}

                    <div className="quick-stage-changer" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={c.stage || "Shortlisted"}
                        onChange={(e) => onUpdateStage(c.candidate_id, e.target.value, c.notes)}
                      >
                        {STAGES.map((s) => (
                          <option key={s.key} value={s.key}>
                            Move to: {s.key}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}

                {colCandidates.length === 0 && (
                  <div className="empty-column-placeholder">Drag or move candidates here</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
