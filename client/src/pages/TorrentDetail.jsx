import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { io } from "socket.io-client";
import { fetchTorrentByHash } from "../api/torrents.js";
import { useTransfers } from "../context/TransferContext.jsx";
import ProgressBar from "../components/ProgressBar.jsx";
import ChunkMap from "../components/ChunkMap.jsx";
import PeerList from "../components/PeerList.jsx";
import JoinAsPeerButton from "../components/JoinAsPeerButton.jsx";
import { ChunkStore } from "../p2p/chunkStore.js";
import {
  FileCode,
  HardDrive,
  Hash,
  Download,
  StopCircle,
  Pause,
  Play,
  Copy,
  Check,
  ArrowLeft,
  Users,
} from "lucide-react";

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export default function TorrentDetail() {
  const { infoHash } = useParams();
  const normalizedHash = infoHash?.toLowerCase();

  const { transfers, download, stopTransfer, getTransferManager, togglePause } = useTransfers();
  const activeTransfer = transfers[normalizedHash];

  const [torrent, setTorrent] = useState(null);
  const [liveStats, setLiveStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [localBitfield, setLocalBitfield] = useState(null);

  useEffect(() => {
    if (!torrent || activeTransfer) return;
    let cancelled = false;
    const store = new ChunkStore(torrent);
    store.init().then(() => {
      if (!cancelled) {
        setLocalBitfield([...store.bitfield]);
      }
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [torrent, activeTransfer]);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const data = await fetchTorrentByHash(normalizedHash);
        setTorrent(data);
        setError(null);
      } catch (err) {
        console.error("Failed to load torrent metadata:", err);
        setError("Torrent not found or tracker service unavailable.");
      } finally {
        setLoading(false);
      }
    }
    loadData();

    // Listen to real-time swarm updates
    const serverUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
    const socket = io(serverUrl, { transports: ["websocket", "polling"] });

    socket.on("swarm-stats", (stats) => {
      if (stats.infoHash?.toLowerCase() === normalizedHash) {
        setLiveStats(stats);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [normalizedHash]);

  const handleStartDownload = async () => {
    if (!torrent || isConnecting) return;
    setIsConnecting(true);
    try {
      await download(torrent);
    } catch (err) {
      console.error("Start download error:", err);
      alert("Failed to join swarm: " + err.message);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSaveFile = async () => {
    const tm = getTransferManager(normalizedHash);
    if (tm) {
      await tm.downloadAsFile();
    }
  };

  const copyHash = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(normalizedHash);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: "4rem 1rem", textAlign: "center", color: "var(--text-muted)", fontSize: "0.85rem" }}>
        Loading torrent details...
      </div>
    );
  }

  if (error || !torrent) {
    return (
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "calc(100vh - 110px)",
        padding: "2rem 1rem",
      }}>
        <div className="minimal-card" style={{ maxWidth: "420px", padding: "2rem", textAlign: "center" }}>
          <h2 style={{ fontSize: "1rem", color: "var(--accent-red)", marginBottom: "0.5rem" }}>
            {error || "Torrent Not Found"}
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.82rem", marginBottom: "1.25rem" }}>
            The requested infoHash does not exist in the tracker catalogue.
          </p>
          <Link to="/" className="btn btn-primary" style={{ fontSize: "0.82rem" }}>
            <ArrowLeft size={13} style={{ marginRight: "4px" }} />
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: "2rem 1.5rem", maxWidth: "680px" }}>
      {/* Header Info Card */}
      <div className="minimal-card" style={{ padding: "1.5rem", marginBottom: "1.25rem" }}>
        <div style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "1rem",
        }}>
          <div style={{ flex: "1 1 300px" }}>
            {(() => {
              const isLocalSeeder = Boolean(activeTransfer?.progress?.isSeeder);
              const isLocalConnected = Boolean(activeTransfer);

              const seedersCount =
                liveStats?.seeders ??
                (activeTransfer?.progress?.swarmStats?.seeders ??
                  Math.max(torrent?.seeders || 0, isLocalSeeder ? 1 : 0));

              const leechersCount =
                liveStats?.leechers ??
                (activeTransfer?.progress?.swarmStats?.leechers ??
                  (torrent?.leechers || 0));

              const totalPeersCount =
                liveStats?.total ??
                (activeTransfer?.progress?.swarmStats?.total ??
                  Math.max(
                    torrent?.totalPeers || 0,
                    seedersCount + leechersCount,
                    isLocalConnected ? 1 : 0
                  ));

              return (
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.5rem" }}>
                  <span className="badge badge-seeder">
                    {seedersCount} {seedersCount === 1 ? "seeder" : "seeders"}
                  </span>
                  <span className={`badge ${leechersCount > 0 ? "badge-leecher" : ""}`}>
                    {leechersCount} {leechersCount === 1 ? "leecher" : "leechers"}
                  </span>
                </div>
              );
            })()}

            <h1 style={{
              fontSize: "1.25rem",
              fontWeight: 500,
              wordBreak: "break-word",
              marginBottom: "0.5rem",
              color: "var(--text-main)",
            }}>
              {torrent.fileName}
            </h1>

            {/* infoHash display */}
            <div style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              background: "var(--bg-subtle)",
              padding: "0.25rem 0.5rem",
              borderRadius: "var(--radius-sm)",
              fontSize: "0.75rem",
              fontFamily: "var(--font-mono)",
              color: "var(--text-muted)",
              marginBottom: "0.75rem",
              border: "1px solid var(--border-light)"
            }}>
              <Hash size={12} color="var(--text-dim)" />
              <span>{normalizedHash}</span>
              <button
                onClick={copyHash}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: copied ? "var(--accent-green)" : "var(--text-dim)",
                  display: "flex",
                  alignItems: "center",
                }}
                title="Copy infoHash"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
              </button>
            </div>

            {/* File specs */}
            <div style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "1rem",
              fontSize: "0.78rem",
              color: "var(--text-muted)",
            }}>
              <span>
                Size: <strong style={{ color: "var(--text-main)" }}>{formatBytes(torrent.fileSize)}</strong>
              </span>
              <span>
                Chunks: <strong style={{ color: "var(--text-main)" }}>{torrent.numChunks}</strong> ({formatBytes(torrent.chunkSize)})
              </span>
            </div>
          </div>

          {/* Action buttons */}
          {!activeTransfer ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", minWidth: "200px" }}>
              <button
                onClick={handleStartDownload}
                disabled={isConnecting}
                className="btn btn-primary"
                style={{ padding: "0.55rem 0.85rem", fontSize: "0.82rem", opacity: isConnecting ? 0.7 : 1 }}
              >
                <Download size={14} style={{ marginRight: "4px" }} />
                {isConnecting ? "Connecting..." : "Download via Swarm"}
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <button
                onClick={() => stopTransfer(normalizedHash)}
                className="btn btn-danger"
                style={{ fontSize: "0.8rem", padding: "0.45rem 0.75rem" }}
              >
                <StopCircle size={14} style={{ marginRight: "4px" }} />
                Leave Swarm
              </button>
              <button
                type="button"
                onClick={() => togglePause(normalizedHash)}
                disabled={activeTransfer.progress?.isComplete || activeTransfer.progress?.isSeeder}
                className="btn btn-secondary"
                style={{
                  padding: "0.45rem 0.55rem",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: activeTransfer.progress?.isComplete || activeTransfer.progress?.isSeeder ? 0.45 : 1,
                  cursor: activeTransfer.progress?.isComplete || activeTransfer.progress?.isSeeder ? "not-allowed" : "pointer",
                }}
                title={
                  activeTransfer.progress?.isSeeder
                    ? "Seeding (cannot pause download)"
                    : activeTransfer.progress?.isComplete
                    ? "Download complete"
                    : activeTransfer.progress?.isPaused
                    ? "Resume download"
                    : "Pause download"
                }
                aria-label={activeTransfer.progress?.isPaused ? "Resume download" : "Pause download"}
              >
                {activeTransfer.progress?.isPaused ? <Play size={14} /> : <Pause size={14} />}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Active Transfer Details Section */}
      {activeTransfer ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <ProgressBar
            progress={activeTransfer.progress}
            onSaveFile={handleSaveFile}
          />

          <ChunkMap
            bitfield={activeTransfer.bitfield}
            numChunks={torrent.numChunks}
          />

          <PeerList peers={activeTransfer.peers} />
        </div>
      ) : (
        /* If idle, preview chunk count and join option */
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <ChunkMap
            bitfield={localBitfield || new Array(torrent.numChunks).fill(false)}
            numChunks={torrent.numChunks}
          />

          <div className="minimal-card" style={{ padding: "1.25rem 1.5rem" }}>
            <h3 style={{ fontSize: "0.9rem", fontWeight: 500, marginBottom: "0.3rem" }}>
              Have this file already on your computer?
            </h3>
            <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.85rem", lineHeight: "1.5" }}>
              Select it to verify chunk hashes locally and start seeding immediately to other peers.
            </p>
            <JoinAsPeerButton
              infoHash={normalizedHash}
              torrent={torrent}
              onJoined={() => {}}
            />
          </div>
        </div>
      )}
    </div>
  );
}
