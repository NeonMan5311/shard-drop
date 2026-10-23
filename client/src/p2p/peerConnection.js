import { io } from "socket.io-client";

// Clean STUN servers for NAT discovery
const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

/**
 * PeerConnectionManager coordinates WebRTC DataChannels with an automatic
 * Socket.io binary relay bridge fallback for environments where local ICE pairing
 * or symmetric NAT traversal fails.
 */
export class PeerConnectionManager {
  constructor({ serverUrl, infoHash, onPeerOpen, onPeerMessage, onPeerClose, onStatsUpdate }) {
    this.serverUrl = serverUrl || import.meta.env.VITE_API_URL || "http://localhost:5000";
    this.infoHash = infoHash.toLowerCase();
    this.onPeerOpen = onPeerOpen;
    this.onPeerMessage = onPeerMessage;
    this.onPeerClose = onPeerClose;
    this.onStatsUpdate = onStatsUpdate;

    this.socket = null;
    // Map: socketId -> { pc, dc, pendingCandidates: [], isDirect: boolean, lastSeen: number }
    this.peers = new Map();
    this.isSeeder = false;
  }

  connect(isSeeder = false) {
    this.isSeeder = Boolean(isSeeder);

    this.socket = io(this.serverUrl, {
      transports: ["websocket", "polling"],
      reconnectionAttempts: 10,
    });

    this.socket.on("connect", () => {
      console.log(`[Socket] Connected as ${this.socket.id}, joining swarm ${this.infoHash}`);
      this.socket.emit("join", {
        infoHash: this.infoHash,
        isSeeder: this.isSeeder,
      });
    });

    // 1. Received existing peers in swarm upon joining
    this.socket.on("peers", ({ peers }) => {
      console.log(`[Socket] Received existing swarm peers:`, peers);
      for (const peer of peers) {
        if (peer.socketId !== this.socket.id) {
          this.registerPeer(peer.socketId);
          // Initiate WebRTC offer to peer
          this.initiateConnection(peer.socketId);
        }
      }
    });

    // 2. A newcomer joined our swarm
    this.socket.on("peer-joined", ({ socketId }) => {
      console.log(`[Socket] New peer joined swarm:`, socketId);
      if (socketId !== this.socket.id) {
        this.registerPeer(socketId);
      }
    });

    // 3. Incoming WebRTC signaling data (offer, answer, or ice candidate)
    this.socket.on("signal", async ({ from, data }) => {
      await this.handleSignal(from, data);
    });

    // 4. Binary chunk relay fallback (when WebRTC ICE fails or is establishing)
    this.socket.on("p2p-relay", ({ from, data }) => {
      if (from && data) {
        this.onPeerMessage?.(from, data);
      }
    });

    // 5. Peer left
    this.socket.on("peer-left", ({ socketId }) => {
      console.log(`[Socket] Peer left swarm:`, socketId);
      this.closePeer(socketId);
    });

    // 6. Swarm statistics
    this.socket.on("swarm-stats", (stats) => {
      this.onStatsUpdate?.(stats);
    });
  }

  announceStatus(isSeeder) {
    this.isSeeder = Boolean(isSeeder);
    if (this.socket && this.socket.connected) {
      this.socket.emit("status", {
        infoHash: this.infoHash,
        isSeeder: this.isSeeder,
      });
    }
  }

  registerPeer(remoteSocketId) {
    const entry = this.getPeerEntry(remoteSocketId);
    // Announce to transfer manager so protocol exchange (BITFIELD) can begin immediately
    this.onPeerOpen?.(remoteSocketId);
    return entry;
  }

  getPeerEntry(remoteSocketId) {
    if (!this.peers.has(remoteSocketId)) {
      const pc = new RTCPeerConnection({
        iceServers: ICE_SERVERS,
      });
      const entry = { pc, dc: null, pendingCandidates: [], isDirect: false, lastSeen: Date.now() };

      pc.onicecandidate = (event) => {
        if (event.candidate && event.candidate.candidate) {
          console.log(`[WebRTC] Local candidate generated for ${remoteSocketId}`);
          this.socket?.emit("signal", {
            to: remoteSocketId,
            infoHash: this.infoHash,
            data: {
              candidate: {
                candidate: event.candidate.candidate,
                sdpMid: event.candidate.sdpMid,
                sdpMLineIndex: event.candidate.sdpMLineIndex,
              },
            },
          });
        }
      };

      pc.oniceconnectionstatechange = () => {
        console.log(`[WebRTC] ICE state with ${remoteSocketId}:`, pc.iceConnectionState);
        if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") {
          console.log(`🎉 [WebRTC] Direct P2P ICE connected with ${remoteSocketId}!`);
        } else if (pc.iceConnectionState === "failed") {
          console.log(`ℹ️ [WebRTC] Direct ICE failed with ${remoteSocketId}; seamlessly using Swarm Relay bridge.`);
        }
      };

      pc.ondatachannel = (event) => {
        console.log(`[WebRTC] Received incoming DataChannel from ${remoteSocketId}`);
        this.setupDataChannel(remoteSocketId, event.channel);
      };

      pc.onconnectionstatechange = () => {
        console.log(`[WebRTC] Connection state with ${remoteSocketId}:`, pc.connectionState);
      };

      this.peers.set(remoteSocketId, entry);
    }
    return this.peers.get(remoteSocketId);
  }

  setupDataChannel(remoteSocketId, dc) {
    const entry = this.getPeerEntry(remoteSocketId);
    entry.dc = dc;
    dc.binaryType = "arraybuffer";

    dc.onopen = () => {
      console.log(`🟢 [WebRTC] DataChannel OPEN (Direct P2P) with peer: ${remoteSocketId}`);
      entry.isDirect = true;
      this.onPeerOpen?.(remoteSocketId);
    };

    dc.onmessage = (event) => {
      this.onPeerMessage?.(remoteSocketId, event.data);
    };

    dc.onclose = () => {
      console.log(`🔴 [WebRTC] DataChannel closed with peer: ${remoteSocketId}`);
      entry.isDirect = false;
    };

    dc.onerror = (err) => {
      console.warn(`[WebRTC] DataChannel error with ${remoteSocketId}:`, err);
      entry.isDirect = false;
    };
  }

  async initiateConnection(remoteSocketId) {
    console.log(`[WebRTC] Initiating offer to peer: ${remoteSocketId}`);
    const entry = this.getPeerEntry(remoteSocketId);

    const dc = entry.pc.createDataChannel("p2p-file-transfer", {
      ordered: true,
    });
    this.setupDataChannel(remoteSocketId, dc);

    try {
      const offer = await entry.pc.createOffer();
      await entry.pc.setLocalDescription(offer);

      this.socket.emit("signal", {
        to: remoteSocketId,
        infoHash: this.infoHash,
        data: {
          sdp: {
            type: entry.pc.localDescription.type,
            sdp: entry.pc.localDescription.sdp,
          },
        },
      });
    } catch (err) {
      console.error(`[WebRTC] Error initiating offer to ${remoteSocketId}:`, err);
    }
  }

  async handleSignal(from, data) {
    const entry = this.getPeerEntry(from);

    try {
      if (data.sdp) {
        const sdp = new RTCSessionDescription(data.sdp);
        await entry.pc.setRemoteDescription(sdp);

        // Flush any queued ICE candidates
        while (entry.pendingCandidates.length > 0) {
          const cand = entry.pendingCandidates.shift();
          try {
            await entry.pc.addIceCandidate(cand);
          } catch (e) {
            // Non-fatal
          }
        }

        if (sdp.type === "offer") {
          console.log(`[WebRTC] Answering offer from ${from}`);
          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);

          this.socket.emit("signal", {
            to: from,
            infoHash: this.infoHash,
            data: {
              sdp: {
                type: entry.pc.localDescription.type,
                sdp: entry.pc.localDescription.sdp,
              },
            },
          });
        }
      } else if (data.candidate && data.candidate.candidate) {
        const cand = new RTCIceCandidate(data.candidate);
        if (entry.pc.remoteDescription && entry.pc.remoteDescription.type) {
          try {
            await entry.pc.addIceCandidate(cand);
          } catch (e) {
            // Non-fatal
          }
        } else {
          entry.pendingCandidates.push(cand);
        }
      }
    } catch (err) {
      console.error(`[WebRTC] Error in handleSignal from ${from}:`, err);
    }
  }

  /**
   * Sends binary buffer directly over WebRTC DataChannel if open;
   * otherwise transparently routes through the Socket.io binary relay.
   */
  send(remoteSocketId, arrayBuffer) {
    const entry = this.peers.get(remoteSocketId);

    // 1. If WebRTC DataChannel is open, send direct P2P
    if (entry && entry.dc && entry.dc.readyState === "open") {
      try {
        entry.dc.send(arrayBuffer);
        return true;
      } catch (err) {
        console.warn(`[WebRTC] DataChannel send failed to ${remoteSocketId}, falling back to relay`);
      }
    }

    // 2. Fallback: send via Socket.io relay bridge
    if (this.socket && this.socket.connected) {
      this.socket.emit("p2p-relay", {
        to: remoteSocketId,
        data: arrayBuffer,
        infoHash: this.infoHash,
      });
      return true;
    }

    return false;
  }

  broadcast(arrayBuffer, excludePeerId = null) {
    for (const peerId of this.peers.keys()) {
      if (peerId !== excludePeerId) {
        this.send(peerId, arrayBuffer);
      }
    }
  }

  getBufferedAmount(remoteSocketId) {
    const entry = this.peers.get(remoteSocketId);
    return entry && entry.dc ? entry.dc.bufferedAmount : 0;
  }

  getConnectedPeerEntries() {
    const list = [];
    for (const [id, entry] of this.peers.entries()) {
      list.push({
        peerId: id,
        isDirect: Boolean(entry.dc && entry.dc.readyState === "open"),
      });
    }
    return list;
  }

  getConnectedPeerIds() {
    return Array.from(this.peers.keys());
  }

  closePeer(remoteSocketId) {
    const entry = this.peers.get(remoteSocketId);
    if (entry) {
      if (entry.dc) {
        entry.dc.onopen = null;
        entry.dc.onmessage = null;
        entry.dc.onclose = null;
        entry.dc.onerror = null;
        try { entry.dc.close(); } catch (e) {}
      }
      if (entry.pc) {
        try { entry.pc.close(); } catch (e) {}
      }
      this.peers.delete(remoteSocketId);
      this.onPeerClose?.(remoteSocketId);
    }
  }

  destroy() {
    for (const id of Array.from(this.peers.keys())) {
      this.closePeer(id);
    }
    if (this.socket) {
      this.socket.emit("leave", { infoHash: this.infoHash });
      this.socket.disconnect();
      this.socket = null;
    }
  }
}
