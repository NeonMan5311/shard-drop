import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { TransferProvider } from "./context/TransferContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import Navbar from "./components/Navbar.jsx";
import Home from "./pages/Home.jsx";
import Upload from "./pages/Upload.jsx";
import DownloadPage from "./pages/DownloadPage.jsx";
import TorrentDetail from "./pages/TorrentDetail.jsx";
import Downloads from "./pages/Downloads.jsx";

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <TransferProvider>
          <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
            <Navbar />
            <main style={{ flex: 1 }}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/upload" element={<Upload />} />
                <Route path="/download" element={<DownloadPage />} />
                <Route path="/torrent/:infoHash" element={<TorrentDetail />} />
                <Route path="/downloads" element={<Downloads />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <footer style={{
              borderTop: "1px solid var(--border-light)",
              padding: "1.25rem 0",
              textAlign: "center",
              fontSize: "0.78rem",
              color: "var(--text-muted)",
              background: "var(--bg-surface)",
              transition: "background 200ms ease, border-color 200ms ease",
            }}>
              <div className="container" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Torrent Swarm • WebRTC P2P Data Mesh</span>
                <span style={{ color: "var(--text-dim)" }}>Zero Server Storage</span>
              </div>
            </footer>
          </div>
        </TransferProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
