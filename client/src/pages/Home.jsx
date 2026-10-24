import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { fetchTorrents } from "../api/torrents.js";
import SearchBar from "../components/SearchBar.jsx";
import {
  ArrowUpRight,
  ArrowDown,
  Plus,
  Download,
  Radio,
  Users,
  Calendar,
  ArrowUpDown,
  FileCode,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const ITEMS_PER_PAGE = 5;

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function formatDateTime(dateStr) {
  if (!dateStr) return "Unknown date";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "Unknown date";
  const datePart = d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timePart = d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart} • ${timePart}`;
}

export default function Home() {
  const [torrents, setTorrents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("date_desc");
  const [currentPage, setCurrentPage] = useState(1);
  const navigate = useNavigate();

  const loadTorrents = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const data = await fetchTorrents();
      setTorrents(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      console.error("Failed to load torrents:", err);
      setError("Unable to connect to swarm tracker.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadTorrents();

    // Live real-time swarm updates from signaling tracker
    const serverUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
    const socket = io(serverUrl, { transports: ["websocket", "polling"] });

    socket.on("swarm-stats", (stats) => {
      if (!stats || !stats.infoHash) return;
      setTorrents((prev) =>
        prev.map((t) =>
          t.infoHash?.toLowerCase() === stats.infoHash?.toLowerCase()
            ? {
                ...t,
                seeders: stats.seeders,
                leechers: stats.leechers,
                totalPeers: stats.total,
              }
            : t
        )
      );
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Filter & Sort
  const filteredAndSortedTorrents = useMemo(() => {
    let list = [...torrents];

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((t) => {
        const nameMatch = (t.fileName || "").toLowerCase().includes(q);
        const hashMatch = (t.infoHash || "").toLowerCase().includes(q);
        return nameMatch || hashMatch;
      });
    }

    // Sort
    list.sort((a, b) => {
      switch (sortBy) {
        case "date_asc":
          return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
        case "date_desc":
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        case "name_asc":
          return (a.fileName || "").localeCompare(b.fileName || "");
        case "name_desc":
          return (b.fileName || "").localeCompare(a.fileName || "");
        case "size_asc":
          return (a.fileSize || 0) - (b.fileSize || 0);
        case "size_desc":
          return (b.fileSize || 0) - (a.fileSize || 0);
        case "seeders_desc":
          return (b.seeders || 0) - (a.seeders || 0);
        case "leechers_desc":
          return (b.leechers || 0) - (a.leechers || 0);
        default:
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
    });

    return list;
  }, [torrents, searchQuery, sortBy]);

  // Reset pagination on search or sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sortBy]);

  // Pagination calculation
  const totalItems = filteredAndSortedTorrents.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedTorrents = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredAndSortedTorrents.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredAndSortedTorrents, safePage]);

  // Check if search query looks like a valid 40 or 64 char infoHash
  const isSearchValidHash = /^[a-fA-F0-9]{40}([a-fA-F0-9]{24})?$/.test(searchQuery.trim());

  const handleDownloadHash = (hash) => {
    const clean = hash.trim();
    if (!clean) return;
    navigate(`/torrent/${clean}`);
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "calc(100vh - 110px)",
        padding: "2rem 1rem",
      }}
    >
      {/* Primary Modal: strictly fixed size across pages and view states */}
      <div className="primary-modal">
        {/* Header Row */}
        <div className="primary-modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <h1
              style={{
                fontSize: "1.05rem",
                fontWeight: 600,
                letterSpacing: "-0.01em",
                color: "var(--text-main)",
              }}
            >
              Torrent Swarm
            </h1>
            <span
              style={{
                fontSize: "0.72rem",
                padding: "0.15rem 0.45rem",
                background: "var(--bg-subtle)",
                border: "1px solid var(--border-light)",
                borderRadius: "var(--radius-sm)",
                color: "var(--text-muted)",
                fontFamily: "var(--font-mono)",
              }}
            >
              {torrents.length} {torrents.length === 1 ? "swarm" : "swarms"}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
            <button
              type="button"
              className="btn"
              onClick={() => loadTorrents(true)}
              disabled={loading || refreshing}
              title="Refresh swarm tracker catalogue"
              style={{ padding: "0.35rem 0.55rem" }}
            >
              <RefreshCw
                size={13}
                style={{
                  animation: refreshing ? "spin 1s linear infinite" : "none",
                }}
              />
            </button>
            <Link
              to="/upload"
              className="btn btn-primary"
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

        {/* Search & Sort Controls Bar */}
        <div className="primary-modal-controls">
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <div style={{ flex: 1 }}>
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                onClear={() => setSearchQuery("")}
                placeholder="Search files by name or hash..."
              />
            </div>
            {isSearchValidHash && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleDownloadHash(searchQuery)}
                style={{
                  fontSize: "0.78rem",
                  padding: "0.45rem 0.75rem",
                  whiteSpace: "nowrap",
                }}
                title="Download this infoHash directly"
              >
                <Download size={13} style={{ marginRight: "3px" }} />
                Open Hash
              </button>
            )}
          </div>

          {/* Sort row & match count */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "0.78rem",
              color: "var(--text-muted)",
            }}
          >
            <span>
              {searchQuery.trim()
                ? `Showing ${filteredAndSortedTorrents.length} matching files`
                : `${totalItems} ${totalItems === 1 ? "file available" : "files available"}`}
            </span>

            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <ArrowUpDown size={12} color="var(--text-dim)" />
              <label htmlFor="sort-select" style={{ fontSize: "0.75rem", color: "var(--text-dim)" }}>
                Sort:
              </label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="input-select"
              >
                <option value="date_desc">Date: Newest First</option>
                <option value="date_asc">Date: Oldest First</option>
                <option value="size_desc">Size: Largest First</option>
                <option value="size_asc">Size: Smallest First</option>
                <option value="name_asc">Name: A → Z</option>
                <option value="name_desc">Name: Z → A</option>
                <option value="seeders_desc">Seeders: Most First</option>
                <option value="leechers_desc">Leechers: Most First</option>
              </select>
            </div>
          </div>
        </div>

        {/* Scrollable List Body (Fixed height flex area) */}
        <div className="primary-modal-body">
          {loading ? (
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "2.5rem 1.5rem",
                color: "var(--text-muted)",
                fontSize: "0.85rem",
                gap: "0.6rem",
              }}
            >
              <RefreshCw size={18} style={{ animation: "spin 1s linear infinite" }} />
              Loading active swarms...
            </div>
          ) : error ? (
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "2.5rem 1.5rem",
                textAlign: "center",
              }}
            >
              <p style={{ color: "var(--accent-red)", fontSize: "0.85rem", marginBottom: "0.75rem" }}>
                {error}
              </p>
              <button
                type="button"
                className="btn"
                onClick={() => loadTorrents()}
                style={{ fontSize: "0.8rem" }}
              >
                Retry
              </button>
            </div>
          ) : totalItems === 0 ? (
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "3rem 1.5rem",
                textAlign: "center",
              }}
            >
              {searchQuery.trim() ? (
                <>
                  <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", marginBottom: "0.75rem" }}>
                    No files found matching "{searchQuery}"
                  </p>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setSearchQuery("")}
                    style={{ fontSize: "0.8rem" }}
                  >
                    Clear search filter
                  </button>
                </>
              ) : (
                <>
                  <p style={{ fontSize: "0.88rem", color: "var(--text-muted)", marginBottom: "1rem" }}>
                    No active swarms found on the tracker.
                  </p>
                  <Link to="/upload" className="btn btn-primary" style={{ fontSize: "0.82rem" }}>
                    Seed the first file
                  </Link>
                </>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {paginatedTorrents.map((t) => {
                const seeders = t.seeders ?? 0;
                const leechers = t.leechers ?? 0;
                const peers = t.totalPeers ?? Math.max(seeders + leechers, seeders > 0 ? 1 : 0);

                return (
                  <Link
                    key={t.infoHash}
                    to={`/torrent/${t.infoHash}`}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      padding: "0.85rem 1.35rem",
                      transition: "background 120ms ease",
                      color: "inherit",
                      borderBottom: "1px solid var(--border-subtle)",
                      textDecoration: "none",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--bg-subtle)")}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                  >
                    {/* Line 1: File Icon + Name + Size + Arrow */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "0.75rem",
                        marginBottom: "0.35rem",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.5rem",
                          overflow: "hidden",
                          minWidth: 0,
                        }}
                      >
                        <FileCode size={15} color="var(--text-dim)" style={{ flexShrink: 0 }} />
                        <span
                          style={{
                            fontSize: "0.88rem",
                            fontWeight: 500,
                            color: "var(--text-main)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={t.fileName}
                        >
                          {t.fileName || "Unnamed file"}
                        </span>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.5rem",
                          flexShrink: 0,
                        }}
                      >
                        <span
                          style={{
                            fontFamily: "var(--font-mono)",
                            fontSize: "0.78rem",
                            fontWeight: 500,
                            color: "var(--text-main)",
                            background: "var(--bg-subtle)",
                            padding: "0.15rem 0.45rem",
                            borderRadius: "var(--radius-sm)",
                            border: "1px solid var(--border-light)",
                          }}
                        >
                          {formatBytes(t.fileSize)}
                        </span>
                        <ArrowUpRight size={14} color="var(--text-dim)" />
                      </div>
                    </div>

                    {/* Line 2: Date/Time Uploaded + Seeders + Peers */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "0.75rem",
                        color: "var(--text-muted)",
                        marginTop: "0.1rem",
                      }}
                    >
                      {/* Left: Upload Date & Time */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.35rem",
                          color: "var(--text-dim)",
                          fontSize: "0.74rem",
                        }}
                        title={`Uploaded on ${new Date(t.createdAt).toString()}`}
                      >
                        <Calendar size={12} />
                        <span>{formatDateTime(t.createdAt)}</span>
                      </div>

                      {/* Right: Seeders & Leechers Badges */}
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                        <span
                          className={`badge ${seeders > 0 ? "badge-seeder" : ""}`}
                          style={{ fontSize: "0.7rem", padding: "0.1rem 0.4rem" }}
                          title={`${seeders} active seeder${seeders === 1 ? "" : "s"}`}
                        >
                          <Radio size={10} style={{ marginRight: 2 }} />
                          {seeders} {seeders === 1 ? "seeder" : "seeders"}
                        </span>

                        <span
                          className={`badge ${leechers > 0 ? "badge-leecher" : ""}`}
                          style={{ fontSize: "0.7rem", padding: "0.1rem 0.4rem" }}
                          title={`${leechers} active leecher${leechers === 1 ? "" : "s"} actively downloading`}
                        >
                          <ArrowDown size={10} style={{ marginRight: 2 }} />
                          {leechers} {leechers === 1 ? "leecher" : "leechers"}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer / Pagination Row (Fixed at bottom) */}
        <div className="primary-modal-footer">
          <div>
            {totalItems > 0 ? (
              <span>
                Page {safePage} of {totalPages} • {totalItems} {totalItems === 1 ? "file" : "files"}
              </span>
            ) : (
              <span>0 files</span>
            )}
          </div>

          {totalPages > 1 && (
            <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
              <button
                type="button"
                className="pagination-btn"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                title="Previous page"
              >
                <ChevronLeft size={14} />
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pg) => {
                // For cleanly rendering page numbers if many pages
                if (
                  totalPages > 5 &&
                  Math.abs(pg - safePage) > 1 &&
                  pg !== 1 &&
                  pg !== totalPages
                ) {
                  if (pg === 2 || pg === totalPages - 1) {
                    return (
                      <span key={`ellipsis-${pg}`} style={{ fontSize: "0.75rem", padding: "0 2px" }}>
                        ...
                      </span>
                    );
                  }
                  return null;
                }

                return (
                  <button
                    key={pg}
                    type="button"
                    className={`pagination-btn ${pg === safePage ? "active" : ""}`}
                    onClick={() => setCurrentPage(pg)}
                  >
                    {pg}
                  </button>
                );
              })}

              <button
                type="button"
                className="pagination-btn"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
                title="Next page"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
