import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { fetchTorrents } from "../api/torrents.js";
import { ArrowUpRight, Download, Clipboard, Check } from "lucide-react";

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
  const [lastSeededHash, setLastSeededHash] = useState(null);
  const [pasted, setPasted] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Check for active seeded hash from /upload test
    const saved = localStorage.getItem("torrent_last_test_hash");
    if (saved) {
      setLastSeededHash(saved);
    }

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

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setHash(text.trim());
        setPasted(true);
        setTimeout(() => setPasted(false), 1500);
      }
    } catch (err) {
      // Fallback if permission denied
      console.warn("Clipboard access denied or unsupported");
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
              Download File
            </h1>
            <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "2px" }}>
              Join the swarm and stream chunks directly from peers.
            </p>
          </div>
          <Link to="/upload" className="btn" style={{ fontSize: "0.8rem" }}>
            Seed Instead
          </Link>
        </div>

        <div className="primary-modal-body">

        {/* Detected Seed Banner (From local testing) */}
        {lastSeededHash && (
          <div style={{
            padding: "0.75rem 1.5rem",
            background: "var(--bg-subtle)",
            borderBottom: "1px solid var(--border-light)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "0.78rem"
          }}>
            <div>
              <div style={{ color: "var(--text-muted)", fontSize: "0.72rem" }}>Recent seed detected:</div>
              <div style={{ fontFamily: "var(--font-mono)", fontWeight: 500, color: "var(--text-main)" }}>
                {lastSeededHash.slice(0, 16)}...
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: "0.25rem 0.6rem", fontSize: "0.75rem" }}
              onClick={() => {
                setHash(lastSeededHash);
                navigate(`/torrent/${lastSeededHash}`);
              }}
            >
              Connect
            </button>
          </div>
        )}

        {/* Input Form */}
        <form onSubmit={handleDownload} style={{ padding: "1.5rem" }}>
          <div style={{ marginBottom: "1rem" }}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "0.4rem"
            }}>
              <label style={{
                fontSize: "0.75rem",
                fontWeight: 500,
                color: "var(--text-muted)",
                letterSpacing: "0.04em",
                textTransform: "uppercase"
              }}>
                SWARM INFOHASH
              </label>

              <button
                type="button"
                className="btn"
                onClick={handlePasteClipboard}
                style={{ padding: "0.2rem 0.5rem", fontSize: "0.72rem" }}
                title="Paste InfoHash from clipboard"
              >
                {pasted ? <Check size={12} /> : <Clipboard size={12} />}
                {pasted ? "Pasted" : "Paste"}
              </button>
            </div>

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
            disabled={!hash.trim()}
            className="btn btn-primary"
            style={{
              width: "100%",
              padding: "0.55rem",
              fontSize: "0.85rem",
              opacity: !hash.trim() ? 0.5 : 1,
              cursor: !hash.trim() ? "not-allowed" : "pointer"
            }}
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
    </div>
  );
}
