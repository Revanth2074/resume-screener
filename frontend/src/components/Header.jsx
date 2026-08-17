import React from "react";

export default function Header({
  activeTab,
  setActiveTab,
  user,
  onOpenAuth,
  onLogout,
  theme,
  toggleTheme,
  dbStatus
}) {
  return (
    <header className="navbar-container">
      <div className="navbar-top">
        <div className="brand-group">
          <div className="team-brand" aria-label="Team 5 Star">
            <img src="/team-5-star.jpg" alt="Team 5 Star" />
            <span>Team 5 Star</span>
            <small>Eat 5 Star, Do Nothing</small>
          </div>
          <div>
            <div className="brand-subtitle">PostgreSQL Semantic Matching Pipeline</div>
            <h1 className="brand-title">Resume Screener &amp; Matcher</h1>
          </div>
        </div>

        <div className="header-actions">
          <span className="status-badge" title={`Database: ${dbStatus || 'Connected'}`}>
            <span className="pulse-dot"></span>
            {dbStatus ? `DB: ${dbStatus}` : 'DB Active'}
          </span>

          <button className="theme-toggle-btn" onClick={toggleTheme} title="Toggle Theme">
            {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
          </button>

          {user ? (
            <div className="user-profile-menu">
              <div className="avatar">{user.full_name?.charAt(0) || "U"}</div>
              <div className="user-details">
                <span className="user-name">{user.full_name}</span>
                <span className="user-role">{user.role}</span>
              </div>
              <button className="logout-btn" onClick={onLogout} title="Log out">
                Logout
              </button>
            </div>
          ) : (
            <button className="auth-trigger-btn" onClick={onOpenAuth}>
              🔑 Sign In / Register
            </button>
          )}
        </div>
      </div>

      <nav className="tab-navigation">
        <button
          className={`tab-item ${activeTab === "screener" ? "active" : ""}`}
          onClick={() => setActiveTab("screener")}
        >
          🎯 Screener &amp; Matcher
        </button>
        <button
          className={`tab-item ${activeTab === "pipeline" ? "active" : ""}`}
          onClick={() => setActiveTab("pipeline")}
        >
          📋 Pipeline (KanBan)
        </button>
        <button
          className={`tab-item ${activeTab === "analytics" ? "active" : ""}`}
          onClick={() => setActiveTab("analytics")}
        >
          📊 Analytics &amp; Insights
        </button>
        <button
          className={`tab-item ${activeTab === "allCandidates" ? "active" : ""}`}
          onClick={() => setActiveTab("allCandidates")}
        >
          All Candidates
        </button>
        <button
          className={`tab-item ${activeTab === "history" ? "active" : ""}`}
          onClick={() => setActiveTab("history")}
        >
          📁 Saved History
        </button>
        <button
          className={`tab-item ${activeTab === "settings" ? "active" : ""}`}
          onClick={() => setActiveTab("settings")}
        >
          ⚙️ Settings
        </button>
      </nav>
    </header>
  );
}
