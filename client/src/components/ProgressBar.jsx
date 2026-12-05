import React from "react";
import { ArrowDown, ArrowUp, Users, HardDrive, Download } from "lucide-react";

function formatSpeed(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec < 0) return "0 KB/s";
  if (bytesPerSec < 1024 * 1024) {
    return `${(bytesPerSec / 1024).toFixed(1)} KB/s`;
  }
  return `${(bytesPerSec / (1024 * 1024)).toFixed(2)} MB/s`;
}

export default function ProgressBar({ progress, onSaveFile }) {
  if (!progress) return null;

  const {
    percent = 0,
    completedChunks = 0,
    totalChunks = 0,
    isComplete = false,
    isSeeder = false,
    isPaused = false,
    downSpeed = 0,
    upSpeed = 0,
    connectedPeers = 0,
  } = progress;

  return (
    <div className="minimal-card" style={{ padding: "1.25rem 1.5rem" }}>
      {/* Top Header */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: "0.75rem",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span className={`status-dot ${isSeeder || isComplete ? "active" : ""}`} />
          <h3 style={{ fontSize: "0.95rem", fontWeight: 500 }}>
            {isSeeder ? "Seeding Swarm" : isComplete ? "Download Complete" : isPaused ? "Download Paused" : "Downloading Chunks"}
          </h3>
        </div>

        <div style={{
          fontSize: "1.1rem",
          fontWeight: 600,
          fontFamily: "var(--font-mono)",
          color: "var(--text-main)",
        }}>
          {percent}%
        </div>
      </div>

      {/* Progress Bar Track */}
      <div style={{
        height: "6px",
        background: "var(--bg-subtle)",
        borderRadius: "3px",
        overflow: "hidden",
        border: "1px solid var(--border-light)",
        marginBottom: "1rem",
      }}>
        <div style={{
          height: "100%",
          width: `${percent}%`,
          background: isComplete || isSeeder ? "var(--accent-green)" : "var(--accent-primary)",
          transition: "width 0.3s ease",
        }} />
      </div>

      {/* Metrics Row */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
        gap: "0.75rem",
        marginBottom: isComplete && onSaveFile ? "1rem" : "0",
      }}>
        <div style={{ background: "var(--bg-subtle)", padding: "0.6rem 0.75rem", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-light)" }}>
          <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.3rem" }}>
            <ArrowDown size={12} color="var(--text-dim)" />
            Down Speed
          </div>
          <div style={{ fontSize: "0.88rem", fontWeight: 600, fontFamily: "var(--font-mono)", marginTop: "2px" }}>
            {formatSpeed(downSpeed)}
          </div>
        </div>

        <div style={{ background: "var(--bg-subtle)", padding: "0.6rem 0.75rem", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-light)" }}>
          <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.3rem" }}>
            <ArrowUp size={12} color="var(--text-dim)" />
            Up Speed
          </div>
          <div style={{ fontSize: "0.88rem", fontWeight: 600, fontFamily: "var(--font-mono)", marginTop: "2px" }}>
            {formatSpeed(upSpeed)}
          </div>
        </div>

        <div style={{ background: "var(--bg-subtle)", padding: "0.6rem 0.75rem", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-light)" }}>
          <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.3rem" }}>
            <ArrowDown size={12} color="var(--text-dim)" />
            Leechers
          </div>
          <div style={{ fontSize: "0.88rem", fontWeight: 600, fontFamily: "var(--font-mono)", marginTop: "2px" }}>
            {progress.swarmStats?.leechers ?? (isSeeder ? connectedPeers : 1)} downloading
          </div>
        </div>

        <div style={{ background: "var(--bg-subtle)", padding: "0.6rem 0.75rem", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-light)" }}>
          <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.3rem" }}>
            <HardDrive size={12} color="var(--text-dim)" />
            Chunks
          </div>
          <div style={{ fontSize: "0.85rem", fontWeight: 500, fontFamily: "var(--font-mono)", marginTop: "2px" }}>
            {completedChunks} / {totalChunks}
          </div>
        </div>
      </div>

      {/* Save File Button when Complete */}
      {isComplete && onSaveFile && (
        <button
          onClick={onSaveFile}
          className="btn btn-primary"
          style={{ width: "100%", padding: "0.65rem", fontSize: "0.85rem" }}
        >
          <Download size={14} style={{ marginRight: "4px" }} />
          Save Assembled File to Disk
        </button>
      )}
    </div>
  );
}
