import React from "react";
import { Users, Wifi, ArrowDown, ArrowUp } from "lucide-react";

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export default function PeerList({ peers = [] }) {
  return (
    <div className="minimal-card" style={{ padding: "1.25rem 1.5rem" }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: "0.75rem",
      }}>
        <h4 style={{
          fontSize: "0.9rem",
          fontWeight: 500,
          color: "var(--text-main)",
          display: "flex",
          alignItems: "center",
          gap: "0.4rem",
        }}>
          <Users size={14} color="var(--text-muted)" />
          Connected Peers ({peers.length})
        </h4>

        <span style={{ fontSize: "0.72rem", color: "var(--text-dim)" }}>
          Direct WebRTC
        </span>
      </div>

      {peers.length === 0 ? (
        <div style={{
          padding: "1.75rem 1rem",
          textAlign: "center",
          color: "var(--text-muted)",
          fontSize: "0.8rem",
          background: "var(--bg-subtle)",
          borderRadius: "var(--radius-sm)",
          border: "1px solid var(--border-light)"
        }}>
          Waiting for peers to join this swarm...
        </div>
      ) : (
        <div style={{
          display: "flex",
          flexDirection: "column",
          gap: "0.35rem",
          maxHeight: "180px",
          overflowY: "auto",
        }}>
          {peers.map((peer) => {
            const isFullSeeder = peer.percent === 100;

            return (
              <div
                key={peer.peerId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0.45rem 0.65rem",
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border-light)",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "0.78rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Wifi size={12} color={isFullSeeder ? "var(--accent-green)" : "var(--text-muted)"} />
                  <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-main)" }}>
                    {peer.peerId.slice(0, 8)}...
                  </span>
                  <span
                    className={`badge ${isFullSeeder ? "badge-seeder" : "badge-leecher"}`}
                    style={{ fontSize: "0.68rem", padding: "1px 5px" }}
                  >
                    {isFullSeeder ? "Seeder" : `Leecher (${peer.percent}%)`}
                  </span>
                  <span
                    style={{
                      fontSize: "0.65rem",
                      padding: "1px 4px",
                      borderRadius: "3px",
                      background: peer.isDirect ? "var(--peer-direct-bg)" : "var(--peer-relay-bg)",
                      color: peer.isDirect ? "var(--peer-direct-color)" : "var(--peer-relay-color)",
                      border: "1px solid var(--border-light)",
                    }}
                  >
                    {peer.isDirect ? "P2P" : "Relay"}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", color: "var(--text-muted)" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: "0.15rem" }}>
                    <ArrowDown size={11} color="var(--text-dim)" />
                    {formatBytes(peer.downBytes)}
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "0.15rem" }}>
                    <ArrowUp size={11} color="var(--text-dim)" />
                    {formatBytes(peer.upBytes)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
