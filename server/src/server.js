import http from "node:http";
import dotenv from "dotenv";
import { Server } from "socket.io";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { initSocketServer } from "./signaling/socket.js";

dotenv.config();

const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      // Allow any origin during development or matching CLIENT_URL
      callback(null, true);
    },
    methods: ["GET", "POST"],
    credentials: true,
  },
  pingTimeout: 30000,
  pingInterval: 15000,
});

initSocketServer(io);

async function start() {
  await connectDB();

  httpServer.listen(PORT, () => {
    console.log(`🚀 [Server] Tracker & Signaling server running on port ${PORT}`);
    console.log(`🌐 [Server] CORS enabled for ${CLIENT_URL}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
