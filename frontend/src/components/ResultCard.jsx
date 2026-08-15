import React from "react";

function verdictKey(explanation) {
  const lower = (explanation || "").toLowerCase();
  if (lower.includes("strong fit")) return "strong";
  if (lower.includes("weak fit")) return "weak";
  return "partial";
}

export default function ResultCard({
  result,
  isSelected,
  onToggleSelect,
  onOpenModal,
  onUpdateStage
}) {
  const overallScore = result.overall_score !== undefined ? result.overall_score : result.similarity_score;
  const pct = Math.round(overallScore * 100);
  const verdict = verdictKey(result.explanation);
  const { matched_skills, missing_skills } = result.skill_gap || { matched_skills: [], missing_skills: [] };

  return (
    <div className={`card ${isSelected ? "card-selected" : ""}`} data-verdict={verdict}>
      <div className="card-top">
        <div className="card-header-left">
          <label className="compare-checkbox-label" onClick={(e) => e.stopPropagation()}>
            <input
              type="checkbox"
              checked={!!isSelected}
              onChange={onToggleSelect}
            />
            <span>Compare</span>
          </label>
          <div className="card-identity">
            <span className="card-rank">Candidate #{result.rank}</span>
            <h3 className="card-name">{result.filename}</h3>
          </div>
        </div>

        <div className="card-top-right">
          <div className="stage-badge">{result.stage || "Shortlisted"}</div>
          <div className="gauge">
            <div className="gauge-score">{pct}%</div>
            <div className="gauge-track">
              <div className="gauge-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="gauge-ticks">
              <span>0</span><span>50</span><span>100</span>
            </div>
          </div>
        </div>
      </div>

      {result.overall_score !== undefined && (
        <div className="score-sub-metrics">
          <span>Semantic Match: <strong>{Math.round(result.similarity_score * 100)}%</strong></span>
          <span>Skill Match: <strong>{Math.round(result.skill_score * 100)}%</strong></span>
        </div>
      )}

      <p className="explanation" dangerouslySetInnerHTML={{ __html: mdBoldToHtml(result.explanation) }} />

      <div className="skill-chips">
        <span className="skill-group-label">Matched:</span>
        {matched_skills.length === 0 && <span className="chip missing">none detected</span>}
        {matched_skills.map((s) => (
          <span className="chip matched" key={s}>{s}</span>
        ))}
      </div>
      {missing_skills.length > 0 && (
        <div className="skill-chips" style={{ marginTop: 8 }}>
          <span className="skill-group-label">Missing:</span>
          {missing_skills.map((s) => (
            <span className="chip missing" key={s}>{s}</span>
          ))}
        </div>
      )}

      <div className="card-bottom-actions">
        <button className="card-action-btn" onClick={onOpenModal}>
          📝 View Notes &amp; Detail Drawer
        </button>

        <div className="quick-stage-inline" onClick={(e) => e.stopPropagation()}>
          <select
            value={result.stage || "Shortlisted"}
            onChange={(e) => onUpdateStage(result.candidate_id, e.target.value, result.notes)}
          >
            <option value="Shortlisted">Stage: Shortlisted</option>
            <option value="Phone Screen">Stage: Phone Screen</option>
            <option value="Technical Interview">Stage: Tech Interview</option>
            <option value="Offer Extended">Stage: Offer Extended</option>
            <option value="Rejected">Stage: Rejected</option>
          </select>
        </div>
      </div>
    </div>
  );
}

function mdBoldToHtml(text) {
  return (text || "").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}
