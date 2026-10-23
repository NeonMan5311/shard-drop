import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { fetchTorrents } from "../api/torrents.js";
import { ArrowUpRight, Download } from "lucide-react";

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export default function DownloadPage() {
  const [hash, setHash] = useState("");
  const [recentTorrents, setRecentTorrents] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchTorrents()
      .then((data) => setRecentTorrents(data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const handleDownload = (e) => {
    e.preventDefault();
    const clean = hash.trim();
    if (!clean) return;
    navigate(`/torrent/${clean}`);
  };

  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      minHeight: "calc(100vh - 110px)",
      padding: "2rem 1rem",
    }}>
      <div
        className="minimal-card"
        style={{
          width: "100%",
          maxWidth: "480px",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div style={{
          padding: "1.25rem 1.5rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <div>
            <h1 style={{
              fontSize: "1.05rem",
              fontWeight: 500,
              letterSpacing: "-0.01em",
              color: "var(--text-main)",
            }}>
              Download File
            </h1>
            <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "2px" }}>
              Join the swarm and stream chunks directly from peers.
            </p>
          </div>
          <Link to="/upload" className="btn" style={{ fontSize: "0.8rem" }}>
            Seed Instead
          </Link>
        </div>

        {/* Hairline Divider */}
        <div style={{ borderBottom: "1px solid var(--border-light)" }} />

        {/* Input Form */}
        <form onSubmit={handleDownload} style={{ padding: "1.5rem" }}>
          <div style={{ marginBottom: "1rem" }}>
            <label style={{
              display: "block",
              fontSize: "0.78rem",
              fontWeight: 500,
              color: "var(--text-muted)",
              marginBottom: "0.4rem"
            }}>
              SWARM INFOHASH
            </label>
            <input
              type="text"
              autoFocus
              required
              placeholder="e.g. 8b626a3cb1c69ee93285a0cb..."
              value={hash}
              onChange={(e) => setHash(e.target.value)}
              style={{
                width: "100%",
                padding: "0.55rem 0.75rem",
                fontSize: "0.85rem",
                fontFamily: "var(--font-mono)"
              }}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%", padding: "0.55rem", fontSize: "0.85rem" }}
          >
            <Download size={14} style={{ marginRight: "4px" }} />
            Connect to Swarm
          </button>
        </form>

        {/* Available Swarms Quick Select */}
        {recentTorrents.length > 0 && (
          <>
            <div style={{
              borderTop: "1px solid var(--border-light)",
              padding: "0.75rem 1.5rem 0.5rem 1.5rem",
              backgroundColor: "var(--bg-subtle)"
            }}>
              <span style={{ fontSize: "0.75rem", fontWeight: 500, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Or select an active file
              </span>
            </div>
            <div>
              {recentTorrents.slice(0, 5).map((t) => (
                <Link
                  key={t.infoHash}
                  to={`/torrent/${t.infoHash}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0.65rem 1.5rem",
                    transition: "background 100ms ease",
                    color: "inherit",
                    borderBottom: "1px solid var(--border-subtle)",
                    fontSize: "0.82rem"
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--bg-subtle)")}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                >
                  <span style={{
                    fontWeight: 500,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    marginRight: "0.5rem"
                  }}>
                    {t.fileName}
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--text-muted)", flexShrink: 0 }}>
                    <span>{formatBytes(t.fileSize)}</span>
                    <ArrowUpRight size={13} color="var(--text-dim)" />
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
