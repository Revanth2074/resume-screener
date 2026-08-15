import React from "react";

export default function Toast({ message, type = "info", onClose }) {
  if (!message) return null;
  return (
    <div className={`toast-notification toast-${type}`}>
      <div className="toast-icon">
        {type === "success" && "✓"}
        {type === "error" && "⚠️"}
        {type === "info" && "ℹ️"}
      </div>
      <div className="toast-message">{message}</div>
      <button className="toast-close" onClick={onClose}>✕</button>
    </div>
  );
}
