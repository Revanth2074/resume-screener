import React, { useState } from "react";

export default function AuthModal({ isOpen, onClose, onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("Recruiter");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
    const payload = isRegister
      ? { email, password, full_name: fullName, role }
      : { email, password };

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Authentication failed");
      }

      const data = await res.json();
      localStorage.setItem("screener_token", data.access_token);
      onLoginSuccess(data.user);
      onClose();
    } catch (err) {
      setError(err.message || "Failed to connect to authentication server.");
    } finally {
      setLoading(false);
    }
  }

  function handleQuickDemoLogin(demoRole) {
    const demoUser = {
      id: "demo-" + Date.now(),
      email: `${demoRole.toLowerCase()}@company.com`,
      full_name: `${demoRole} Demo User`,
      role: demoRole,
    };
    onLoginSuccess(demoUser);
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card auth-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose}>✕</button>

        <div className="auth-header">
          <h2>{isRegister ? "Create Portal Account" : "Sign In to Portal"}</h2>
          <p className="auth-subtitle">
            {isRegister
              ? "Register to save screening runs & candidate pipelines"
              : "Access candidate analytics & PostgreSQL screening records"}
          </p>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          {isRegister && (
            <>
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Alex Vance"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Portal Role</label>
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="Recruiter">Recruiter / Talent Partner</option>
                  <option value="Hiring Manager">Hiring Manager</option>
                  <option value="Admin">Portal Administrator</option>
                </select>
              </div>
            </>
          )}

          <div className="form-group">
            <label>Email Address</label>
            <input
              type="email"
              required
              placeholder="recruiter@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="primary-btn full-width" disabled={loading}>
            {loading ? "Processing..." : isRegister ? "Create Account" : "Sign In"}
          </button>
        </form>

        <div className="auth-divider">
          <span>OR QUICK DEMO LOGIN</span>
        </div>

        <div className="demo-login-group">
          <button
            type="button"
            className="demo-btn"
            onClick={() => handleQuickDemoLogin("Recruiter")}
          >
            👤 Recruiter Demo
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() => handleQuickDemoLogin("Hiring Manager")}
          >
            💼 Manager Demo
          </button>
        </div>

        <div className="auth-toggle-footer">
          {isRegister ? (
            <span>
              Already have an account?{" "}
              <button type="button" onClick={() => setIsRegister(false)}>
                Sign In
              </button>
            </span>
          ) : (
            <span>
              Don't have an account?{" "}
              <button type="button" onClick={() => setIsRegister(true)}>
                Register
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
