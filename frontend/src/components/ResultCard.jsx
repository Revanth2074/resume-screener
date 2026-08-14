import React from "react";

function verdictKey(explanation) {
  const lower = explanation.toLowerCase();
  if (lower.includes("strong fit")) return "strong";
  if (lower.includes("weak fit")) return "weak";
  return "partial";
}

export default function ResultCard({ result }) {
  const pct = Math.round(result.similarity_score * 100);
  const verdict = verdictKey(result.explanation);
  const { matched_skills, missing_skills } = result.skill_gap;

  return (
    <div className="card" data-verdict={verdict}>
      <div className="card-top">
        <div>
          <div className="card-rank">Candidate #{result.rank}</div>
          <h3 className="card-name">{result.filename}</h3>
        </div>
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

      <p className="explanation" dangerouslySetInnerHTML={{ __html: mdBoldToHtml(result.explanation) }} />

      <div className="skill-chips">
        <span className="skill-group-label">Matched</span>
        {matched_skills.length === 0 && <span className="chip missing">none detected</span>}
        {matched_skills.map((s) => (
          <span className="chip matched" key={s}>{s}</span>
        ))}
      </div>
      {missing_skills.length > 0 && (
        <div className="skill-chips" style={{ marginTop: 8 }}>
          <span className="skill-group-label">Missing</span>
          {missing_skills.map((s) => (
            <span className="chip missing" key={s}>{s}</span>
          ))}
        </div>
      )}
    </div>
  );
}

// The backend wraps the verdict in "**Strong Fit.**" markdown-style bold —
// render that lightly without pulling in a full markdown dependency.
function mdBoldToHtml(text) {
  return text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}
