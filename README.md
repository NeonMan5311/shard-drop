# TorrentV2 — Decentralized WebRTC P2P File Sharing

A modern browser-to-browser P2P file sharing platform built with **React**, **Express**, **Socket.io**, **WebRTC DataChannels**, **IndexedDB**, and **Web Workers**.

The server acts solely as a lightweight metadata catalogue and WebRTC signaling coordinator. **The server never sees or stores file payloads; all data moves directly between browsers.**

---

## 1. System Architecture

```
                 ┌──────────────── Render ────────────────┐
                 │  Express REST API   (auth, catalogue)  │
                 │  Socket.io          (tracker+signaling)│
                 └───────▲───────────────────▲────────────┘
                  REST   │                   │ WebSocket (1 per peer)
                         │                   │ join / signal / status
          ┌──────────────┴──┐             ┌──┴──────────────┐
          │ Browser A       │◄═══════════►│ Browser B       │
          │ (React, Vercel) │ WebRTC data │ (React, Vercel) │
          │ p2p engine      │  channel    │ p2p engine      │
          └─────────────────┘ chunks only └─────────────────┘
                                 MongoDB Atlas: users, torrents
```

### Communication Channels

| Channel | Endpoints | Payload |
|---|---|---|
| **HTTPS (REST)** | Browser ↔ Backend | User auth, metadata catalogue, search, torrent details |
| **WebSocket** | Browser ↔ Backend | Swarm presence (`join`), peer discovery (`peers`), WebRTC signaling relay (`signal`: SDP offer/answer/ICE), status announcements (`status`) |
| **WebRTC DataChannel** | Browser ↔ Browser | Binary framed chunks: `BITFIELD`, `HAVE`, `REQUEST`, `PIECE` (file bytes) |

---

## 2. Key Features

- **Zero-Server Storage:** File data is stored locally in IndexedDB or sliced on-the-fly from the user's `File` handle.
- **Web Worker Non-Blocking Hashing:** Files are sliced into 256 KB chunks and hashed using SHA-256 in a background Web Worker so the UI never stutters, even on multi-hundred megabyte files.
- **Join as Peer ("I already have this file"):** Users who already possess the file can select it locally. Their browser verifies chunk hashes against catalogue hashes; matching chunks immediately turn them into a seeder for those chunks (or a 100% full seeder if all chunks match).
- **Rarest-First Piece Scheduler:** Downloaders prioritize chunks with the lowest availability across connected peers, ensuring swarm health.
- **Cryptographic Trust & Bad Peer Dropping:** Every downloaded chunk is verified against the catalogue SHA-256 hash before saving. Malicious or corrupting peers are flagged and disconnected after 3 bad chunks.
- **Persistent Swarm State Across Navigation:** The React `TransferContext` maintains active WebRTC mesh connections across page transitions.

---

## 3. Directory Layout

```
Torrent_V2/
├── server/                          # Express + Socket.io + MongoDB backend
│   ├── src/
│   │   ├── config/db.js             # MongoDB connection with offline fallback
│   │   ├── models/
│   │   │   ├── User.js              # User auth schema
│   │   │   └── Torrent.js           # Torrent metadata schema
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   └── torrent.controller.js
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   └── torrent.routes.js
│   │   ├── middleware/auth.js       # JWT middleware
│   │   ├── signaling/
│   │   │   ├── swarmStore.js        # In-memory real-time tracker
│   │   │   └── socket.js            # Socket.io signaling & swarm events
│   │   ├── app.js
│   │   └── server.js
│   ├── .env                         # Server environment variables
│   └── package.json
│
├── client/                          # React + Vite frontend
│   ├── src/
│   │   ├── api/                     # Axios client & API services
│   │   ├── p2p/
│   │   │   ├── hashWorker.js        # Web Worker for SHA-256 chunk hashing
│   │   │   ├── metadata.js          # File chunking & infoHash computation
│   │   │   ├── verifyExisting.js    # Local file verification against hashes
│   │   │   ├── chunkStore.js        # IndexedDB + File slice hybrid storage
│   │   │   ├── protocol.js          # Binary framing (16 KB frames)
│   │   │   ├── piecePicker.js       # Rarest-first selection algorithm
│   │   │   ├── peerConnection.js    # WebRTC DataChannel & STUN management
│   │   │   ├── transferManager.js   # Swarm engine & verification coordinator
│   │   │   └── index.js             # Public API: seedFile, downloadTorrent, joinAsPeer
│   │   ├── components/              # ChunkMap, ProgressBar, PeerList, JoinAsPeerButton, etc.
│   │   ├── pages/                   # Home, Upload, TorrentDetail, Downloads, Auth
│   │   ├── context/                 # AuthContext & TransferContext
│   │   ├── App.jsx, main.jsx, index.css
│   ├── vercel.json                  # SPA routing configuration
│   ├── .env                         # VITE_API_URL
│   └── package.json
└── README.md
```

---

## 4. Getting Started Locally

### Prerequisites
- Node.js (v18+)
- MongoDB (Optional: the server automatically falls back to in-memory persistence if MongoDB is not running locally)

### Step 1: Start the Backend Server
```bash
cd server
npm install
npm run dev
```
The server will start on `http://localhost:5000`.

### Step 2: Start the Frontend Client
In a separate terminal:
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 5. End-to-End Verification Demo

1. **Tab A (Seeder):**
   - Navigate to `http://localhost:5173/upload`.
   - Select or drag-and-drop a file (e.g. a sample PDF or video).
   - Click **Publish to Catalogue & Start Seeding**.
   - Tab A computes chunk hashes, publishes metadata, and enters seeder mode (Seeders: 1).
2. **Tab B (Leecher):**
   - Open an Incognito window or another browser tab at `http://localhost:5173`.
   - In the catalogue, click **Download / Inspect** on the torrent.
   - Click **Connect & Download via WebRTC**.
   - Watch the `ChunkMap` fill with emerald green blocks as 16 KB frames are reassembled, verified, and saved to IndexedDB.
   - Once 100% complete, click **Save Assembled File to Disk**.
3. **Tab C ("I already have this file"):**
   - In a third tab, navigate to the torrent's detail page.
   - Click **"I already have this file (Join Swarm & Seed)"**.
   - Select the identical local file from your disk.
   - The Web Worker verifies the hashes locally, and Tab C joins the swarm as a verified seeder without needing to download anything!

---

## 6. Deployment Guide

### Deploying the Backend on Render
1. Create a new **Web Service** on [Render](https://render.com).
2. Connect your repository.
3. Configure settings:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `node src/server.js`
4. Environment Variables:
   - `PORT`: `5000` (or Render's assigned port)
   - `MONGO_URI`: Your MongoDB Atlas connection URI
   - `JWT_SECRET`: A secure random secret string
   - `CLIENT_URL`: Your Vercel frontend URL (e.g. `https://your-p2p-app.vercel.app`)

### Deploying the Frontend on Vercel
1. Import your repository into [Vercel](https://vercel.com).
2. Configure settings:
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Environment Variables:
   - `VITE_API_URL`: Your Render backend URL (e.g. `https://your-p2p-server.onrender.com`)
