import React from "react";
import { Link } from "react-router-dom";
import { FileCode, ArrowDown, ArrowUp, Users, HardDrive } from "lucide-react";
import { useTransfers } from "../context/TransferContext.jsx";

function formatBytes(bytes) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

export default function TorrentCard({ torrent }) {
  const { transfers } = useTransfers();
  const active = transfers[torrent.infoHash.toLowerCase()];

  return (
    <div className="glass-panel" style={{
      padding: "1.25rem",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      position: "relative",
      overflow: "hidden",
    }}>
      {active && (
        <div style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "3px",
          background: active.progress.isComplete
            ? "linear-gradient(90deg, #10b981, #059669)"
            : "linear-gradient(90deg, #00f2fe, #3b82f6)",
          boxShadow: active.progress.isComplete
            ? "0 0 10px #10b981"
            : "0 0 10px #00f2fe",
        }} />
      )}

      <div>
        {/* Top Badges */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.75rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span className="badge badge-seeder">
              <ArrowUp size={12} />
              {torrent.seeders || 0} {torrent.seeders === 1 ? "seeder" : "seeders"}
            </span>
            <span className="badge badge-leecher">
              <ArrowDown size={12} />
              {torrent.leechers || 0} {torrent.leechers === 1 ? "leecher" : "leechers"}
            </span>
          </div>

          <span style={{ fontSize: "0.75rem", color: "var(--text-dim)" }}>
            {torrent.numChunks} chunks
          </span>
        </div>

        {/* Title */}
        <Link to={`/torrent/${torrent.infoHash}`}>
          <h3 style={{
            fontSize: "1.05rem",
            fontWeight: "600",
            marginBottom: "0.4rem",
            wordBreak: "break-word",
            color: "var(--text-main)",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}>
            <FileCode size={18} color="var(--accent-cyan)" />
            {torrent.fileName}
          </h3>
        </Link>

        {/* File Details */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "1rem",
          fontSize: "0.8rem",
          color: "var(--text-muted)",
          marginBottom: "1rem",
        }}>
          <span style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
            <HardDrive size={13} color="var(--text-dim)" />
            {formatBytes(torrent.fileSize)}
          </span>
          <span>•</span>
          <span>By {torrent.uploaderName || "Anonymous"}</span>
        </div>
      </div>

      {/* Progress or Actions Footer */}
      <div>
        {active ? (
          <div style={{ marginBottom: "0.75rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", marginBottom: "4px" }}>
              <span style={{ color: "var(--text-muted)" }}>
                {active.progress.isComplete ? "Seeding" : "Transferring"}
              </span>
              <span style={{ fontWeight: 600, color: "var(--accent-cyan)" }}>
                {active.progress.percent}%
              </span>
            </div>
            <div style={{
              height: "6px",
              background: "rgba(255, 255, 255, 0.08)",
              borderRadius: "4px",
              overflow: "hidden",
            }}>
              <div style={{
                height: "100%",
                width: `${active.progress.percent}%`,
                background: active.progress.isComplete ? "var(--accent-green)" : "var(--accent-cyan)",
                transition: "width 0.3s ease",
              }} />
            </div>
          </div>
        ) : null}

        <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem" }}>
          <Link
            to={`/torrent/${torrent.infoHash}`}
            className="btn btn-primary"
            style={{ flex: 1, padding: "0.55rem 0.75rem", fontSize: "0.85rem" }}
          >
            {active ? "Manage Swarm" : "Download / Inspect"}
          </Link>
        </div>
      </div>
    </div>
  );
}
