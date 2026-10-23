import React from "react";
import UploadForm from "../components/UploadForm.jsx";

export default function Upload() {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      minHeight: "calc(100vh - 110px)",
      padding: "2rem 1rem",
    }}>
      <div style={{ width: "100%", maxWidth: "480px" }}>
        <UploadForm />
      </div>
    </div>
  );
}
