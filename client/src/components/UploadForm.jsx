import React, { useState, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { UploadCloud, File, AlertCircle, Loader2 } from "lucide-react";
import { useTransfers } from "../context/TransferContext.jsx";

function formatBytes(bytes) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export default function UploadForm() {
  const navigate = useNavigate();
  const { seed } = useTransfers();
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [hashProgress, setHashProgress] = useState(0);
  const [error, setError] = useState(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setSelectedFile(e.dataTransfer.files[0]);
      setError(null);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
      setError(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    setIsProcessing(true);
    setError(null);
    setHashProgress(0);

    try {
      const { metadata } = await seed(selectedFile, (percent) => {
        setHashProgress(percent);
      });

      // Navigate to the newly created torrent's swarm view
      navigate(`/torrent/${metadata.infoHash}`);
    } catch (err) {
      console.error("Upload & seed error:", err);
      setError(err.message || "Failed to process and seed file");
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="minimal-card" style={{ overflow: "hidden" }}>
      <input
        ref={fileInputRef}
        type="file"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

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
            Seed a File
          </h1>
          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "2px" }}>
            Share directly from your browser memory over WebRTC.
          </p>
        </div>
        <Link to="/download" className="btn" style={{ fontSize: "0.8rem" }}>
          Download Instead
        </Link>
      </div>

      {/* Hairline Divider */}
      <div style={{ borderBottom: "1px solid var(--border-light)" }} />

      <div style={{ padding: "1.5rem" }}>
        {/* Drag & Drop Zone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !isProcessing && fileInputRef.current?.click()}
          style={{
            border: `1px dashed ${isDragging ? "var(--text-main)" : "var(--border-light)"}`,
            borderRadius: "var(--radius-md)",
            padding: "2.5rem 1.25rem",
            textAlign: "center",
            background: isDragging ? "var(--bg-subtle)" : "transparent",
            cursor: isProcessing ? "not-allowed" : "pointer",
            transition: "all 120ms ease",
            marginBottom: "1.25rem",
          }}
        >
          <UploadCloud
            size={36}
            color={isDragging ? "var(--text-main)" : "var(--text-dim)"}
            style={{ margin: "0 auto 0.75rem auto", display: "block" }}
          />

          <h3 style={{ fontSize: "0.95rem", fontWeight: 500, marginBottom: "0.25rem" }}>
            {selectedFile ? selectedFile.name : "Choose a file or drop here"}
          </h3>

          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
            {selectedFile
              ? `${formatBytes(selectedFile.size)} • Ready to chunk and seed`
              : "Sliced into 256 KB SHA-256 chunks"}
          </p>
        </div>

        {/* Progress display during Web Worker hashing */}
        {isProcessing && (
          <div style={{ marginBottom: "1.25rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", marginBottom: "0.4rem" }}>
              <span style={{ color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
                Computing chunk hashes in worker...
              </span>
              <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>
                {hashProgress}%
              </span>
            </div>
            <div style={{
              height: "4px",
              background: "var(--bg-subtle)",
              borderRadius: "2px",
              overflow: "hidden",
            }}>
              <div style={{
                height: "100%",
                width: `${hashProgress}%`,
                background: "var(--text-main)",
                transition: "width 0.2s ease",
              }} />
            </div>
          </div>
        )}

        {error && (
          <div style={{
            padding: "0.75rem",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: "var(--radius-sm)",
            color: "var(--accent-red)",
            fontSize: "0.8rem",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            marginBottom: "1.25rem",
          }}>
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={!selectedFile || isProcessing}
          className="btn btn-primary"
          style={{
            width: "100%",
            padding: "0.6rem",
            fontSize: "0.85rem",
            opacity: !selectedFile || isProcessing ? 0.5 : 1,
            cursor: !selectedFile || isProcessing ? "not-allowed" : "pointer"
          }}
        >
          {isProcessing ? "Processing & Registering..." : "Start Seeding Swarm"}
        </button>
      </div>
    </form>
  );
}
