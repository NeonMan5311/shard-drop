import React from "react";
import { Search, X } from "lucide-react";

export default function SearchBar({
  value,
  onChange,
  onClear,
  placeholder = "Search files by name or hash...",
  style = {},
}) {
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        display: "flex",
        alignItems: "center",
        ...style,
      }}
    >
      <Search
        size={15}
        color="var(--text-dim)"
        style={{
          position: "absolute",
          left: "10px",
          pointerEvents: "none",
        }}
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: "100%",
          padding: "0.45rem 2rem 0.45rem 2rem",
          background: "var(--bg-surface)",
          border: "1px solid var(--border-light)",
          borderRadius: "var(--radius-sm)",
          color: "var(--text-main)",
          fontSize: "0.82rem",
          outline: "none",
          transition: "border-color 150ms ease, box-shadow 150ms ease",
        }}
        onFocus={(e) => {
          e.target.style.borderColor = "var(--border-focus)";
        }}
        onBlur={(e) => {
          e.target.style.borderColor = "var(--border-light)";
        }}
      />
      {value && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          style={{
            position: "absolute",
            right: "8px",
            background: "transparent",
            border: "none",
            color: "var(--text-dim)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            padding: "2px",
            borderRadius: "50%",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-main)")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-dim)")}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
