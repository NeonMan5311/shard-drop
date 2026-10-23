/**
 * In-memory Swarm Tracker Store
 * Structure: Map<infoHash, Map<socketId, { isSeeder: boolean, joinedAt: number }>>
 */
class SwarmStore {
  constructor() {
    this.swarms = new Map();
    // Reverse lookup map: socketId -> Set<infoHash>
    this.socketToSwarms = new Map();
  }

  addPeer(infoHash, socketId, isSeeder = false) {
    const hash = infoHash.toLowerCase();
    if (!this.swarms.has(hash)) {
      this.swarms.set(hash, new Map());
    }

    const swarm = this.swarms.get(hash);
    swarm.set(socketId, {
      isSeeder: Boolean(isSeeder),
      joinedAt: Date.now(),
    });

    if (!this.socketToSwarms.has(socketId)) {
      this.socketToSwarms.set(socketId, new Set());
    }
    this.socketToSwarms.get(socketId).add(hash);
  }

  updatePeerStatus(infoHash, socketId, isSeeder) {
    const hash = infoHash.toLowerCase();
    const swarm = this.swarms.get(hash);
    if (swarm && swarm.has(socketId)) {
      const peer = swarm.get(socketId);
      peer.isSeeder = Boolean(isSeeder);
      return true;
    }
    return false;
  }

  removePeerFromSwarm(infoHash, socketId) {
    const hash = infoHash.toLowerCase();
    const swarm = this.swarms.get(hash);
    if (!swarm) return;

    swarm.delete(socketId);
    if (swarm.size === 0) {
      this.swarms.delete(hash);
    }

    const socketSwarms = this.socketToSwarms.get(socketId);
    if (socketSwarms) {
      socketSwarms.delete(hash);
      if (socketSwarms.size === 0) {
        this.socketToSwarms.delete(socketId);
      }
    }
  }

  removePeer(socketId) {
    const affectedHashes = [];
    const hashes = this.socketToSwarms.get(socketId);
    if (!hashes) return affectedHashes;

    for (const hash of Array.from(hashes)) {
      const swarm = this.swarms.get(hash);
      if (swarm) {
        swarm.delete(socketId);
        if (swarm.size === 0) {
          this.swarms.delete(hash);
        }
        affectedHashes.push(hash);
      }
    }

    this.socketToSwarms.delete(socketId);
    return affectedHashes;
  }

  getPeers(infoHash, excludeSocketId = null) {
    const hash = infoHash.toLowerCase();
    const swarm = this.swarms.get(hash);
    if (!swarm) return [];

    const peers = [];
    for (const [id, data] of swarm.entries()) {
      if (id !== excludeSocketId) {
        peers.push({ socketId: id, isSeeder: data.isSeeder });
      }
    }
    return peers;
  }

  getSwarmStats(infoHash) {
    const hash = infoHash.toLowerCase();
    const swarm = this.swarms.get(hash);
    if (!swarm) {
      return { seeders: 0, leechers: 0, total: 0 };
    }

    let seeders = 0;
    let leechers = 0;
    for (const peer of swarm.values()) {
      if (peer.isSeeder) seeders++;
      else leechers++;
    }
    return { seeders, leechers, total: swarm.size };
  }
}

export const swarmStore = new SwarmStore();
