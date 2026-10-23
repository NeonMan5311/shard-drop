import React from "react";
import { CheckCircle2, AlertTriangle, XCircle, Loader2 } from "lucide-react";

export default function VerifyProgress({ progress, result, error }) {
  if (error) {
    return (
      <div style={{
        marginTop: "0.75rem",
        padding: "0.75rem",
        borderRadius: "var(--radius-sm)",
        background: "#fef2f2",
        border: "1px solid #fecaca",
        color: "var(--accent-red)",
        fontSize: "0.8rem",
        display: "flex",
        alignItems: "flex-start",
        gap: "0.5rem",
      }}>
        <XCircle size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
        <div>{error}</div>
      </div>
    );
  }

  if (result) {
    const isFull = result.complete;

    return (
      <div style={{
        marginTop: "0.75rem",
        padding: "0.75rem",
        borderRadius: "var(--radius-sm)",
        background: isFull ? "#f0fdf4" : "#fffbeb",
        border: `1px solid ${isFull ? "#bbf7d0" : "#fde68a"}`,
        color: isFull ? "#15803d" : "#b45309",
        fontSize: "0.8rem",
        display: "flex",
        alignItems: "flex-start",
        gap: "0.5rem",
      }}>
        {isFull ? (
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
        ) : (
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
        )}
        <div>
          {isFull
            ? `Verified ${result.good}/${result.total} chunks (100%). Seeding to swarm!`
            : `Verified ${result.good}/${result.total} chunks. Seeding matching chunks.`}
        </div>
      </div>
    );
  }

  if (progress) {
    return (
      <div style={{
        marginTop: "0.75rem",
        padding: "0.75rem",
        borderRadius: "var(--radius-sm)",
        background: "var(--bg-subtle)",
        border: "1px solid var(--border-light)",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.4rem" }}>
          <span style={{
            fontSize: "0.8rem",
            color: "var(--text-main)",
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
          }}>
            <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
            Verifying local file...
          </span>
          <span style={{ fontSize: "0.8rem", fontFamily: "var(--font-mono)", fontWeight: 500 }}>
            {progress.percent}%
          </span>
        </div>

        <div style={{
          height: "4px",
          background: "#e4e4e7",
          borderRadius: "2px",
          overflow: "hidden",
        }}>
          <div style={{
            height: "100%",
            width: `${progress.percent}%`,
            background: "var(--text-main)",
            transition: "width 0.2s ease",
          }} />
        </div>
      </div>
    );
  }

  return null;
}
