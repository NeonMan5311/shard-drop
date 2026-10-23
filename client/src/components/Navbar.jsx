import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useTransfers } from "../context/TransferContext.jsx";

export default function Navbar() {
  const { transfers } = useTransfers();
  const location = useLocation();

  const activeCount = Object.keys(transfers).length;
  const isActive = (path) => location.pathname === path;

  return (
    <header style={{
      position: "sticky",
      top: 0,
      zIndex: 50,
      backgroundColor: "rgba(255, 255, 255, 0.88)",
      backdropFilter: "blur(8px)",
      borderBottom: "1px solid var(--border-light)",
    }}>
      <div className="container" style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: "52px",
      }}>
        {/* Brand */}
        <Link to="/" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span style={{
            fontSize: "0.95rem",
            fontWeight: "600",
            letterSpacing: "-0.01em",
            color: "var(--text-main)",
          }}>
            Torrent Swarm
          </span>
          <span style={{
            fontSize: "0.7rem",
            color: "var(--text-muted)",
            border: "1px solid var(--border-light)",
            padding: "1px 5px",
            borderRadius: "4px",
            backgroundColor: "var(--bg-subtle)"
          }}>
            P2P
          </span>
        </Link>

        {/* Navigation Links */}
        <nav style={{ display: "flex", alignItems: "center", gap: "1.25rem" }}>
          <Link
            to="/"
            style={{
              fontSize: "0.85rem",
              fontWeight: isActive("/") ? 600 : 400,
              color: isActive("/") ? "var(--text-main)" : "var(--text-muted)",
              borderBottom: isActive("/") ? "1.5px solid var(--text-main)" : "1.5px solid transparent",
              paddingBottom: "2px",
              transition: "all 120ms ease"
            }}
          >
            Home
          </Link>

          <Link
            to="/upload"
            style={{
              fontSize: "0.85rem",
              fontWeight: isActive("/upload") ? 600 : 400,
              color: isActive("/upload") ? "var(--text-main)" : "var(--text-muted)",
              borderBottom: isActive("/upload") ? "1.5px solid var(--text-main)" : "1.5px solid transparent",
              paddingBottom: "2px",
              transition: "all 120ms ease"
            }}
          >
            Seed
          </Link>

          <Link
            to="/download"
            style={{
              fontSize: "0.85rem",
              fontWeight: isActive("/download") ? 600 : 400,
              color: isActive("/download") ? "var(--text-main)" : "var(--text-muted)",
              borderBottom: isActive("/download") ? "1.5px solid var(--text-main)" : "1.5px solid transparent",
              paddingBottom: "2px",
              transition: "all 120ms ease"
            }}
          >
            Download
          </Link>

          <Link
            to="/downloads"
            style={{
              fontSize: "0.85rem",
              fontWeight: isActive("/downloads") ? 600 : 400,
              color: isActive("/downloads") ? "var(--text-main)" : "var(--text-muted)",
              borderBottom: isActive("/downloads") ? "1.5px solid var(--text-main)" : "1.5px solid transparent",
              paddingBottom: "2px",
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
              transition: "all 120ms ease"
            }}
          >
            Active Swarms
            {activeCount > 0 && (
              <span style={{
                background: "var(--text-main)",
                color: "#ffffff",
                fontSize: "0.68rem",
                fontWeight: "600",
                padding: "0 5px",
                borderRadius: "10px",
                lineHeight: "1.4"
              }}>
                {activeCount}
              </span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  );
}
