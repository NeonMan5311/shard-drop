import React, { useState, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { UploadCloud, AlertCircle, Loader2, X } from "lucide-react";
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

  const generateTestPayload = (name, size) => {
    // Generate real in-memory file for fast zero-file testing
    const buffer = new Uint8Array(size);
    // Add distinct non-zero content for sha256 variation
    for (let i = 0; i < Math.min(size, 512); i++) {
      buffer[i] = (i % 251) + 1;
    }
    const file = new File([buffer], name, { type: "application/octet-stream" });
    setSelectedFile(file);
    setError(null);
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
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

      // Save to localStorage so download page can instantly offer the hash for testing
      localStorage.setItem("torrent_last_test_hash", metadata.infoHash);

      // Navigate to the newly created torrent's swarm view
      navigate(`/torrent/${metadata.infoHash}`);
    } catch (err) {
      console.error("Upload & seed error:", err);
      setError(err.message || "Failed to process and seed file");
      setIsProcessing(false);
    }
  };

  const chunkCount = selectedFile ? Math.ceil(selectedFile.size / (256 * 1024)) : 0;

  return (
    <form onSubmit={handleSubmit} className="primary-modal">
      <input
        ref={fileInputRef}
        type="file"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      {/* Header */}
      <div className="primary-modal-header">
        <div>
          <h1 style={{
            fontSize: "1.05rem",
            fontWeight: 600,
            letterSpacing: "-0.01em",
            color: "var(--text-main)",
          }}>
            Seed a File
          </h1>
          <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "2px" }}>
            Share directly from browser memory over WebRTC mesh.
          </p>
        </div>
        <Link to="/download" className="btn" style={{ fontSize: "0.8rem" }}>
          Download Instead
        </Link>
      </div>

      <div className="primary-modal-body" style={{ padding: "1.25rem 1.4rem", gap: "1rem" }}>
        
        {/* 1-Click Test Payloads */}
        <div style={{
          background: "var(--bg-subtle)",
          border: "1px solid var(--border-light)",
          borderRadius: "var(--radius-sm)",
          padding: "0.65rem 0.85rem",
        }}>
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "0.72rem",
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            color: "var(--text-muted)",
            marginBottom: "0.45rem",
          }}>
            <span>1-Click Test Payloads</span>
            <span>Zero local files needed</span>
          </div>
          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn"
              disabled={isProcessing}
              style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", fontFamily: "var(--font-mono)" }}
              onClick={() => generateTestPayload("test_document.txt", 256 * 1024)}
            >
              256 KB (1 piece)
            </button>
            <button
              type="button"
              className="btn"
              disabled={isProcessing}
              style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", fontFamily: "var(--font-mono)" }}
              onClick={() => generateTestPayload("sample_image.png", 1024 * 1024)}
            >
              1.0 MB (4 pieces)
            </button>
            <button
              type="button"
              className="btn"
              disabled={isProcessing}
              style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", fontFamily: "var(--font-mono)" }}
              onClick={() => generateTestPayload("dataset_video.mp4", 5 * 1024 * 1024)}
            >
              5.0 MB (20 pieces)
            </button>
          </div>
        </div>

        {/* Selected File Card or Drag & Drop Zone */}
        {selectedFile ? (
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "0.85rem 1rem",
            border: "1px solid var(--border-light)",
            borderRadius: "var(--radius-sm)",
            background: "var(--bg-surface)",
          }}>
            <div>
              <div style={{ fontWeight: 500, fontSize: "0.88rem", wordBreak: "break-all" }}>
                {selectedFile.name}
              </div>
              <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", fontFamily: "var(--font-mono)", marginTop: "2px" }}>
                {formatBytes(selectedFile.size)} • {chunkCount} {chunkCount === 1 ? "chunk" : "chunks"} (256 KB each)
              </div>
            </div>
            {!isProcessing && (
              <button
                type="button"
                className="btn"
                style={{ padding: "0.3rem 0.55rem", fontSize: "0.75rem" }}
                onClick={clearSelectedFile}
                title="Remove file"
              >
                <X size={13} style={{ marginRight: "2px" }} />
                Clear
              </button>
            )}
          </div>
        ) : (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => !isProcessing && fileInputRef.current?.click()}
            style={{
              border: `1px dashed ${isDragging ? "var(--text-main)" : "var(--border-light)"}`,
              borderRadius: "var(--radius-md)",
              padding: "2.25rem 1.25rem",
              textAlign: "center",
              background: isDragging ? "var(--bg-subtle)" : "transparent",
              cursor: isProcessing ? "not-allowed" : "pointer",
              transition: "all 120ms ease",
            }}
          >
            <UploadCloud
              size={32}
              color={isDragging ? "var(--text-main)" : "var(--text-dim)"}
              style={{ margin: "0 auto 0.65rem auto", display: "block" }}
            />

            <h3 style={{ fontSize: "0.92rem", fontWeight: 500, marginBottom: "0.25rem" }}>
              Choose a file or drop here
            </h3>

            <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
              Browser slices file into 256 KB SHA-256 chunks
            </p>
          </div>
        )}

        {/* Progress display during Web Worker hashing */}
        {isProcessing && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", marginBottom: "0.4rem" }}>
              <span style={{ color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} />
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
            background: "var(--error-bg)",
            border: "1px solid var(--error-border)",
            borderRadius: "var(--radius-sm)",
            color: "var(--accent-red)",
            fontSize: "0.8rem",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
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
