import React from "react";

export default function AllCandidatesView({ response, onSelectCandidate }) {
  const candidates = response?.all_results || [];
  if (!candidates.length) {
    return <div className="empty-state-box"><h3>No candidates to review</h3><p>Run a screening first. Every uploaded resume will appear here.</p></div>;
  }

  const shortlisted = candidates.filter((candidate) => candidate.selection_status === "Shortlisted");
  const notSelected = candidates.filter((candidate) => candidate.selection_status !== "Shortlisted");
  return (
    <section className="analytics-container">
      <div className="analytics-header">
        <h2>All Candidates &amp; Recruiter Feedback</h2>
        <p className="hint">{shortlisted.length} shortlisted; {notSelected.length} not selected for this role. Non-selected candidates include suitable alternative roles.</p>
      </div>
      <div className="card-stack">
        {candidates.map((candidate) => (
          <article key={candidate.candidate_id} className="card">
            <div className="card-top">
              <div><span className="card-rank">Rank #{candidate.rank}</span><h3 className="card-name">{candidate.filename}</h3></div>
              <div className="stage-badge">{candidate.selection_status}</div>
            </div>
            {candidate.duplicate_candidate && <p className="hint">Possible duplicate: similar resume found in an earlier screening run.</p>}
            <p className="explanation"><strong>Match score:</strong> {Math.round(candidate.overall_score * 100)}%</p>
            {candidate.selection_status !== "Shortlisted" && (
              <>
                <p className="explanation">{candidate.recruiter_feedback}</p>
                <div className="skill-chips"><span className="skill-group-label">Suggested roles:</span>{candidate.suggested_roles.map((role) => <span className="chip matched" key={role}>{role}</span>)}</div>
              </>
            )}
            <button className="card-action-btn" onClick={() => onSelectCandidate(candidate)}>View full profile &amp; notes</button>
          </article>
        ))}
      </div>
    </section>
  );
}
