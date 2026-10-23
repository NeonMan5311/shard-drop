import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchTorrents } from "../api/torrents.js";
import { ArrowUpRight, Plus, Download, Radio } from "lucide-react";

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export default function Home() {
  const [torrents, setTorrents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hashInput, setHashInput] = useState("");
  const navigate = useNavigate();

  const loadTorrents = async () => {
    try {
      setLoading(true);
      const data = await fetchTorrents();
      setTorrents(data);
      setError(null);
    } catch (err) {
      console.error("Failed to load torrents:", err);
      setError("Unable to connect to swarm tracker.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTorrents();
  }, []);

  const handleDownloadSubmit = (e) => {
    e.preventDefault();
    const cleanHash = hashInput.trim();
    if (!cleanHash) return;
    navigate(`/torrent/${cleanHash}`);
  };

  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      minHeight: "calc(100vh - 110px)",
      padding: "2rem 1rem",
    }}>
      {/* Centered Floating Minimal Card (matching the uploaded photo) */}
      <div
        className="minimal-card"
        style={{
          width: "100%",
          maxWidth: "480px",
          overflow: "hidden",
        }}
      >
        {/* Header Row */}
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "1.25rem 1.5rem",
        }}>
          <h1 style={{
            fontSize: "1.05rem",
            fontWeight: 500,
            letterSpacing: "-0.01em",
            color: "var(--text-main)",
          }}>
            Torrent Swarm
          </h1>

          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Link
              to="/upload"
              className="btn"
              style={{
                fontSize: "0.8rem",
                padding: "0.35rem 0.75rem",
                fontWeight: 500,
              }}
            >
              <Plus size={14} style={{ marginRight: "2px" }} />
              Seed
            </Link>
          </div>
        </div>

        {/* Hairline Divider */}
        <div style={{ borderBottom: "1px solid var(--border-light)" }} />

        {/* Download by Hash Quick Action */}
        <div style={{ padding: "1.25rem 1.5rem" }}>
          <form onSubmit={handleDownloadSubmit} style={{ display: "flex", gap: "0.5rem" }}>
            <input
              type="text"
              placeholder="Paste infoHash to download..."
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              style={{
                flex: 1,
                fontSize: "0.85rem",
                padding: "0.45rem 0.75rem",
              }}
            />
            <button
              type="submit"
              className="btn btn-primary"
              style={{
                fontSize: "0.82rem",
                padding: "0.45rem 0.85rem",
                whiteSpace: "nowrap",
              }}
            >
              <Download size={13} style={{ marginRight: "4px" }} />
              Download
            </button>
          </form>
        </div>

        {/* Hairline Divider */}
        <div style={{ borderBottom: "1px solid var(--border-light)" }} />

        {/* Swarms List (Matching the photo's row layout: Title - Description/Meta ↗) */}
        <div style={{ padding: "0.5rem 0", minHeight: "180px" }}>
          {loading ? (
            <div style={{
              padding: "2.5rem 1.5rem",
              textAlign: "center",
              fontSize: "0.85rem",
              color: "var(--text-muted)",
            }}>
              Loading active swarms...
            </div>
          ) : error ? (
            <div style={{
              padding: "2.5rem 1.5rem",
              textAlign: "center",
              fontSize: "0.85rem",
              color: "var(--accent-red)",
            }}>
              {error}
            </div>
          ) : torrents.length === 0 ? (
            <div style={{
              padding: "3rem 1.5rem",
              textAlign: "center",
            }}>
              <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", marginBottom: "1rem" }}>
                No active swarms found.
              </p>
              <Link to="/upload" className="btn btn-primary" style={{ fontSize: "0.82rem" }}>
                Seed the first file
              </Link>
            </div>
          ) : (
            <div>
              {torrents.map((t) => (
                <Link
                  key={t.infoHash}
                  to={`/torrent/${t.infoHash}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0.75rem 1.5rem",
                    transition: "background 100ms ease",
                    color: "inherit",
                    borderBottom: "1px solid var(--border-subtle)",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--bg-subtle)")}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                >
                  {/* Left: Name - Size */}
                  <div style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: "0.5rem",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    marginRight: "1rem",
                  }}>
                    <span style={{
                      fontSize: "0.88rem",
                      fontWeight: 500,
                      color: "var(--text-main)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}>
                      {t.fileName || "Unnamed file"}
                    </span>
                    <span style={{ color: "var(--text-dim)", fontSize: "0.8rem" }}>
                      -
                    </span>
                    <span style={{
                      fontSize: "0.8rem",
                      color: "var(--text-muted)",
                      whiteSpace: "nowrap",
                    }}>
                      {formatBytes(t.fileSize)}
                    </span>
                  </div>

                  {/* Right: Peers count & arrow link */}
                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.4rem",
                    fontSize: "0.8rem",
                    color: "var(--text-muted)",
                    flexShrink: 0,
                  }}>
                    <span>{t.seedersCount ?? 1} {(t.seedersCount === 1) ? "peer" : "peers"}</span>
                    <ArrowUpRight size={14} color="var(--text-dim)" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
