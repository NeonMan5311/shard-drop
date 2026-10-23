import React, { useRef, useState } from "react";
import { FolderCheck } from "lucide-react";
import { useTransfers } from "../context/TransferContext.jsx";
import VerifyProgress from "./VerifyProgress.jsx";

export default function JoinAsPeerButton({ infoHash, torrent, onJoined }) {
  const fileInputRef = useRef(null);
  const { joinExisting } = useTransfers();

  const [verifying, setVerifying] = useState(false);
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleFilePicked = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setResult(null);
    setProgress({ percent: 0, index: 0, total: torrent?.numChunks || 1 });
    setVerifying(true);

    try {
      const res = await joinExisting(file, infoHash, (p) => {
        setProgress(p);
      });

      setResult({
        good: res.good,
        total: res.total,
        complete: res.complete,
      });

      onJoined?.(res.tm);
    } catch (err) {
      console.error("Join as peer error:", err);
      setError(err.message || "Failed to verify file against this torrent");
    } finally {
      setVerifying(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div style={{ width: "100%" }}>
      <input
        ref={fileInputRef}
        type="file"
        style={{ display: "none" }}
        onChange={handleFilePicked}
      />

      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={verifying}
        className="btn"
        style={{
          width: "100%",
          padding: "0.6rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.5rem",
          fontSize: "0.82rem"
        }}
      >
        <FolderCheck size={15} color="var(--text-muted)" />
        <span>
          {verifying ? "Verifying Local File..." : "I have this file (Verify & Seed)"}
        </span>
      </button>

      <VerifyProgress progress={progress} result={result} error={error} />
    </div>
  );
}
