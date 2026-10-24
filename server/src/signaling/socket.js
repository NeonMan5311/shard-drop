import { swarmStore } from "./swarmStore.js";

export function initSocketServer(io) {
  io.on("connection", (socket) => {
    console.log(`[Socket] Peer connected: ${socket.id}`);

    // 1. Join swarm
    socket.on("join", ({ infoHash, isSeeder = false }) => {
      if (!infoHash) return;
      const hash = infoHash.toLowerCase();

      // Get existing peers before adding the newcomer
      const existingPeers = swarmStore.getPeers(hash, socket.id);

      // Join socket room for this torrent
      socket.join(`swarm:${hash}`);

      // Register newcomer in the tracker
      swarmStore.addPeer(hash, socket.id, Boolean(isSeeder));
      console.log(
        `[Tracker] Peer ${socket.id} joined swarm ${hash.slice(0, 8)} (isSeeder: ${isSeeder}, existing peers: ${existingPeers.length})`
      );

      // Reply to newcomer with existing peers
      socket.emit("peers", {
        infoHash: hash,
        peers: existingPeers,
      });

      // Notify existing swarm peers that a new peer has joined
      socket.to(`swarm:${hash}`).emit("peer-joined", {
        infoHash: hash,
        socketId: socket.id,
        isSeeder: Boolean(isSeeder),
      });

      // Broadcast updated stats to all swarm members & globally to catalogue
      const stats = swarmStore.getSwarmStats(hash);
      io.to(`swarm:${hash}`).emit("swarm-stats", {
        infoHash: hash,
        ...stats,
      });
      io.emit("swarm-stats", {
        infoHash: hash,
        ...stats,
      });
    });

    // 2. WebRTC Signaling relay (offers, answers, ICE candidates)
    socket.on("signal", ({ to, data, infoHash }) => {
      if (!to || !data) return;
      const type = data.sdp?.type || (data.candidate ? "ice-candidate" : "unknown");
      console.log(`[Signaling] Relay signal [${type}] from ${socket.id} -> ${to}`);
      io.to(to).emit("signal", {
        from: socket.id,
        data,
        infoHash: infoHash?.toLowerCase(),
      });
    });

    // 3. Status change announcement (e.g., leecher finished download -> becomes seeder)
    socket.on("status", ({ infoHash, isSeeder }) => {
      if (!infoHash) return;
      const hash = infoHash.toLowerCase();

      let updated = swarmStore.updatePeerStatus(hash, socket.id, isSeeder);
      if (!updated) {
        swarmStore.addPeer(hash, socket.id, Boolean(isSeeder));
        socket.join(`swarm:${hash}`);
      }

      console.log(
        `[Tracker] Peer ${socket.id} status changed in ${hash.slice(0, 8)} (isSeeder: ${isSeeder})`
      );
      const stats = swarmStore.getSwarmStats(hash);
      io.to(`swarm:${hash}`).emit("peer-status", {
        infoHash: hash,
        socketId: socket.id,
        isSeeder: Boolean(isSeeder),
      });
      io.to(`swarm:${hash}`).emit("swarm-stats", {
        infoHash: hash,
        ...stats,
      });
      io.emit("swarm-stats", {
        infoHash: hash,
        ...stats,
      });
    });

    // 4. Leave specific swarm
    socket.on("leave", ({ infoHash }) => {
      if (!infoHash) return;
      const hash = infoHash.toLowerCase();

      socket.leave(`swarm:${hash}`);
      swarmStore.removePeerFromSwarm(hash, socket.id);
      console.log(`[Tracker] Peer ${socket.id} left swarm ${hash.slice(0, 8)}`);

      socket.to(`swarm:${hash}`).emit("peer-left", {
        infoHash: hash,
        socketId: socket.id,
      });

      const stats = swarmStore.getSwarmStats(hash);
      io.to(`swarm:${hash}`).emit("swarm-stats", {
        infoHash: hash,
        ...stats,
      });
      io.emit("swarm-stats", {
        infoHash: hash,
        ...stats,
      });
    });

    // 5. Binary chunk P2P fallback relay (when WebRTC ICE fails or is blocked)
    socket.on("p2p-relay", ({ to, data, infoHash }) => {
      if (!to || !data) return;
      io.to(to).emit("p2p-relay", {
        from: socket.id,
        data,
        infoHash: infoHash?.toLowerCase(),
      });
    });

    // 6. Disconnect
    socket.on("disconnect", () => {
      console.log(`[Socket] Peer disconnected: ${socket.id}`);
      const affectedHashes = swarmStore.removePeer(socket.id);
      for (const hash of affectedHashes) {
        socket.to(`swarm:${hash}`).emit("peer-left", {
          infoHash: hash,
          socketId: socket.id,
        });

        const stats = swarmStore.getSwarmStats(hash);
        io.to(`swarm:${hash}`).emit("swarm-stats", {
          infoHash: hash,
          ...stats,
        });
        io.emit("swarm-stats", {
          infoHash: hash,
          ...stats,
        });
      }
    });
  });
}
