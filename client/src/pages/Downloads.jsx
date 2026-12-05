import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useTransfers } from "../context/TransferContext.jsx";
import { clearChunkCache } from "../p2p/chunkStore.js";
import { StopCircle, ArrowUpRight, Plus, Trash2 } from "lucide-react";

function formatSpeed(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec < 0) return "0 KB/s";
  if (bytesPerSec < 1024 * 1024) {
    return `${(bytesPerSec / 1024).toFixed(1)} KB/s`;
  }
  return `${(bytesPerSec / (1024 * 1024)).toFixed(2)} MB/s`;
}

export default function Downloads() {
  const { transfers, stopTransfer } = useTransfers();
  const transferList = Object.values(transfers);
  const [cacheCleared, setCacheCleared] = useState(false);

  const handleClearCache = async () => {
    try {
      await clearChunkCache();
      setCacheCleared(true);
      setTimeout(() => setCacheCleared(false), 2000);
    } catch (err) {
      console.error("Failed to clear chunk cache:", err);
    }
  };

  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      minHeight: "calc(100vh - 110px)",
      padding: "2rem 1rem",
    }}>
      <div className="primary-modal">
        {/* Header */}
        <div className="primary-modal-header">
          <div>
            <h1 style={{
              fontSize: "1.05rem",
              fontWeight: 600,
              letterSpacing: "-0.01em",
              color: "var(--text-main)",
            }}>
              Active Swarms
            </h1>
            <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "2px" }}>
              Transfers persist in this browser tab.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <button
              type="button"
              onClick={handleClearCache}
              className="btn"
              style={{ fontSize: "0.8rem", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
              title="Clear cached chunks in IndexedDB"
            >
              <Trash2 size={14} />
              {cacheCleared ? "Cleared!" : "Clear Cache"}
            </button>
            <Link to="/upload" className="btn btn-primary" style={{ fontSize: "0.8rem" }}>
              <Plus size={14} style={{ marginRight: "2px" }} />
              Seed
            </Link>
          </div>
        </div>

        {/* Content */}
        <div className="primary-modal-body">
          {transferList.length === 0 ? (
            <div style={{ padding: "3rem 1.5rem", textAlign: "center" }}>
              <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", marginBottom: "1rem" }}>
                No active swarms currently running.
              </p>
              <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem" }}>
                <Link to="/upload" className="btn btn-primary" style={{ fontSize: "0.82rem" }}>
                  Seed a file
                </Link>
                <Link to="/download" className="btn" style={{ fontSize: "0.82rem" }}>
                  Download by hash
                </Link>
              </div>
            </div>
          ) : (
            <div>
              {transferList.map((item) => {
                const { infoHash, metadata, progress } = item;
                const isSeeder = progress.isSeeder;

                return (
                  <div
                    key={infoHash}
                    style={{
                      padding: "1rem 1.5rem",
                      borderBottom: "1px solid var(--border-subtle)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "1rem",
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.25rem" }}>
                        <span className={`badge ${isSeeder ? "badge-seeder" : ""}`} style={{ fontSize: "0.68rem" }}>
                          {isSeeder ? "Seeding" : "Downloading"}
                        </span>
                        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                          {progress.swarmStats?.leechers ?? (isSeeder ? progress.connectedPeers : 1)} leechers
                        </span>
                      </div>

                      <Link
                        to={`/torrent/${infoHash}`}
                        style={{
                          fontSize: "0.88rem",
                          fontWeight: 500,
                          color: "var(--text-main)",
                          display: "block",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {metadata?.fileName || infoHash.slice(0, 16)}...
                      </Link>

                      {/* Small progress bar */}
                      <div style={{
                        height: "4px",
                        background: "var(--bg-subtle)",
                        borderRadius: "2px",
                        overflow: "hidden",
                        margin: "0.4rem 0",
                      }}>
                        <div style={{
                          height: "100%",
                          width: `${progress.percent}%`,
                          background: isSeeder ? "var(--accent-green)" : "var(--accent-primary)",
                          transition: "width 0.3s ease",
                        }} />
                      </div>

                      <div style={{ fontSize: "0.72rem", color: "var(--text-dim)", display: "flex", gap: "0.75rem" }}>
                        <span>{progress.percent}%</span>
                        <span>Down: {formatSpeed(progress.downSpeed)}</span>
                        <span>Up: {formatSpeed(progress.upSpeed)}</span>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                      <Link
                        to={`/torrent/${infoHash}`}
                        className="btn"
                        style={{ padding: "0.35rem 0.5rem" }}
                        title="Inspect Swarm"
                      >
                        <ArrowUpRight size={14} />
                      </Link>
                      <button
                        onClick={() => stopTransfer(infoHash)}
                        className="btn btn-danger"
                        style={{ padding: "0.35rem 0.5rem" }}
                        title="Leave Swarm"
                      >
                        <StopCircle size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
