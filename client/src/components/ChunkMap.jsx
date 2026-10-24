import React, { useState } from "react";

export default function ChunkMap({ bitfield = [], numChunks = 0 }) {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const total = numChunks || bitfield.length || 0;
  const completed = bitfield.filter(Boolean).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="minimal-card" style={{ padding: "1.25rem 1.5rem" }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: "0.75rem",
      }}>
        <div>
          <h4 style={{ fontSize: "0.9rem", fontWeight: 500, color: "var(--text-main)" }}>
            Chunk Map
          </h4>
          <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
            {completed} of {total} chunks verified ({percent}%)
          </span>
        </div>

        {/* Legend */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", fontSize: "0.72rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
            <span style={{
              width: "8px",
              height: "8px",
              borderRadius: "2px",
              background: "var(--chunk-verified)",
            }} />
            <span style={{ color: "var(--text-muted)" }}>Verified</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
            <span style={{
              width: "8px",
              height: "8px",
              borderRadius: "2px",
              background: "var(--chunk-pending-bg)",
              border: "1px solid var(--chunk-pending-border)",
            }} />
            <span style={{ color: "var(--text-dim)" }}>Pending</span>
          </div>
        </div>
      </div>

      {/* Grid of chunks */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(10px, 1fr))",
          gap: "2px",
          maxHeight: "160px",
          overflowY: "auto",
          padding: "6px",
          background: "var(--bg-subtle)",
          borderRadius: "var(--radius-sm)",
          border: "1px solid var(--border-light)",
        }}
        onMouseLeave={() => setHoveredIndex(null)}
      >
        {Array.from({ length: total }).map((_, i) => {
          const isHave = Boolean(bitfield[i]);
          return (
            <div
              key={i}
              onMouseEnter={() => setHoveredIndex(i)}
              title={`Chunk #${i}: ${isHave ? "Verified" : "Pending"}`}
              style={{
                aspectRatio: "1",
                borderRadius: "1.5px",
                backgroundColor: isHave ? "var(--chunk-verified)" : "var(--chunk-pending-bg)",
                border: isHave ? "1px solid var(--chunk-verified)" : "1px solid var(--chunk-pending-border)",
                cursor: "pointer",
                transition: "transform 80ms ease",
                transform: hoveredIndex === i ? "scale(1.3)" : "scale(1)",
                zIndex: hoveredIndex === i ? 5 : 1,
              }}
            />
          );
        })}
      </div>

      {hoveredIndex !== null && (
        <div style={{
          marginTop: "0.4rem",
          fontSize: "0.72rem",
          color: "var(--text-muted)",
          fontFamily: "var(--font-mono)",
        }}>
          Chunk #{hoveredIndex}: {bitfield[hoveredIndex] ? "STORED & VERIFIED" : "PENDING"}
        </div>
      )}
    </div>
  );
}
