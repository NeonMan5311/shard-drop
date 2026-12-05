import { ChunkStore } from "./chunkStore.js";
import { PiecePicker } from "./piecePicker.js";
import { PeerConnectionManager } from "./peerConnection.js";
import {
  FRAME_SIZE,
  MAX_BUFFERED_AMOUNT,
  MSG_TYPE,
  encodeBitfield,
  encodeHave,
  encodeRequest,
  encodePiece,
  decodeMessage,
} from "./protocol.js";

/**
 * TransferManager coordinates P2P data flow, frame reassembly, hash verification,
 * rarest-first downloading, and upload rate limiting.
 */
export class TransferManager {
  constructor(metadata, options = {}) {
    this.metadata = metadata;
    this.infoHash = metadata.infoHash.toLowerCase();
    this.numChunks = metadata.numChunks;
    this.chunkSize = metadata.chunkSize;
    this.fileSize = metadata.fileSize;
    this.fileName = metadata.fileName;

    this.chunkStore = new ChunkStore(metadata, {
      sourceFile: options.sourceFile || null,
      initialBitfield: options.initialBitfield || null,
    });

    this.piecePicker = new PiecePicker(this.numChunks);

    this.peerBitfields = new Map(); // peerId -> Array<boolean>
    this.peerBadScores = new Map(); // peerId -> count of bad chunks
    this.peerStats = new Map(); // peerId -> { downBytes, upBytes }

    // Map: chunkIndex -> Map<frameIndex, Uint8Array>
    this.incomingFrames = new Map();

    // Speed tracking
    this.downloadedBytes = 0;
    this.uploadedBytes = 0;
    this.lastSpeedCheck = Date.now();
    this.lastDownBytes = 0;
    this.lastUpBytes = 0;
    this.downSpeed = 0; // Bytes/sec
    this.upSpeed = 0; // Bytes/sec

    this.listeners = new Map();
    this.schedulerInterval = null;
    this.speedInterval = null;
    this.isRunning = false;
    this.isPaused = false;

    this.connectionManager = new PeerConnectionManager({
      serverUrl: options.serverUrl,
      infoHash: this.infoHash,
      onPeerOpen: (peerId) => this.handlePeerOpen(peerId),
      onPeerMessage: (peerId, data) => this.handlePeerMessage(peerId, data),
      onPeerClose: (peerId) => this.handlePeerClose(peerId),
      onStatsUpdate: (stats) => this.handleSwarmStats(stats),
    });
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    return () => this.off(event, callback);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
    }
  }

  emit(event, payload) {
    if (this.listeners.has(event)) {
      for (const cb of this.listeners.get(event)) {
        try {
          cb(payload);
        } catch (e) {
          console.error(`Error in event listener '${event}':`, e);
        }
      }
    }
  }

  async start() {
    if (this.isRunning) return;
    this.isRunning = true;

    await this.chunkStore.init();
    const isComplete = this.chunkStore.isComplete();
    this.downloadedBytes = this.chunkStore.getCompletedCount() * this.chunkSize;
    if (this.downloadedBytes > this.fileSize) this.downloadedBytes = this.fileSize;

    this.connectionManager.connect(isComplete);

    // Periodically run rarest-first scheduler across open peers
    this.schedulerInterval = setInterval(() => {
      this.scheduleRequests();
    }, 400);

    // Speedometer ticker (every 1 second)
    this.speedInterval = setInterval(() => {
      const now = Date.now();
      const elapsed = (now - this.lastSpeedCheck) / 1000;
      if (elapsed > 0) {
        this.downSpeed = Math.round((this.downloadedBytes - this.lastDownBytes) / elapsed);
        this.upSpeed = Math.round((this.uploadedBytes - this.lastUpBytes) / elapsed);
        this.lastDownBytes = this.downloadedBytes;
        this.lastUpBytes = this.uploadedBytes;
        this.lastSpeedCheck = now;
      }
      this.emitProgress();
    }, 1000);

    this.emit("bitfield", this.chunkStore.getBitfield());
    this.emitProgress();
  }

  handlePeerOpen(peerId) {
    this.peerBitfields.set(peerId, new Array(this.numChunks).fill(false));
    this.peerBadScores.set(peerId, 0);
    this.peerStats.set(peerId, { downBytes: 0, upBytes: 0 });

    // Send our local bitfield to the remote peer
    const bitfieldBuf = this.chunkStore.toBitfieldBuffer();
    const bitfieldMsg = encodeBitfield(bitfieldBuf);
    this.connectionManager.send(peerId, bitfieldMsg);

    this.emitPeersUpdate();
    this.scheduleRequests();
  }

  handlePeerClose(peerId) {
    this.peerBitfields.delete(peerId);
    this.peerBadScores.delete(peerId);
    this.emitPeersUpdate();
  }

  handleSwarmStats(stats) {
    this.swarmStats = stats;
    this.emitProgress();
  }

  async handlePeerMessage(peerId, rawData) {
    try {
      let data = rawData;
      if (typeof Blob !== "undefined" && rawData instanceof Blob) {
        data = await rawData.arrayBuffer();
      }
      const msg = decodeMessage(data);

      switch (msg.type) {
        case MSG_TYPE.BITFIELD: {
          const parsed = ChunkStore.parseBitfieldBuffer(msg.bitfieldBuffer, this.numChunks);
          this.peerBitfields.set(peerId, parsed);
          this.emitPeersUpdate();
          this.scheduleRequests();
          break;
        }

        case MSG_TYPE.HAVE: {
          const bitfield = this.peerBitfields.get(peerId);
          if (bitfield && msg.chunkIndex < this.numChunks) {
            bitfield[msg.chunkIndex] = true;
          }
          this.emitPeersUpdate();
          this.scheduleRequests();
          break;
        }

        case MSG_TYPE.REQUEST: {
          await this.serveRequest(peerId, msg.chunkIndex, msg.frameIndex);
          break;
        }

        case MSG_TYPE.PIECE: {
          await this.processPiece(peerId, msg);
          break;
        }
      }
    } catch (err) {
      console.warn(`Error handling message from peer ${peerId}:`, err);
    }
  }

  /**
   * Serve requested frame to remote peer (Upload side)
   */
  async serveRequest(peerId, chunkIndex, frameIndex, attempt = 0) {
    if (!this.isRunning || !this.chunkStore.hasChunk(chunkIndex)) return;

    // Wait briefly for backpressure buffer to drain instead of dropping the frame
    if (this.connectionManager.getBufferedAmount(peerId) > MAX_BUFFERED_AMOUNT) {
      if (attempt < 25) {
        setTimeout(() => {
          this.serveRequest(peerId, chunkIndex, frameIndex, attempt + 1);
        }, 30);
      }
      return;
    }

    const chunkData = await this.chunkStore.getChunk(chunkIndex);
    if (!chunkData) return;

    const chunkBytes = new Uint8Array(chunkData);
    const totalFrames = Math.ceil(chunkBytes.byteLength / FRAME_SIZE);

    if (frameIndex >= totalFrames) return;

    const start = frameIndex * FRAME_SIZE;
    const end = Math.min(start + FRAME_SIZE, chunkBytes.byteLength);
    const framePayload = chunkBytes.slice(start, end);

    const pieceMsg = encodePiece(chunkIndex, frameIndex, totalFrames, framePayload);
    const sent = this.connectionManager.send(peerId, pieceMsg);
    if (sent) {
      this.uploadedBytes += framePayload.byteLength;
      const stats = this.peerStats.get(peerId);
      if (stats) stats.upBytes += framePayload.byteLength;
    }
  }

  /**
   * Process received frame (Download side)
   */
  async processPiece(peerId, { chunkIndex, frameIndex, totalFrames, payload }) {
    if (this.chunkStore.hasChunk(chunkIndex)) return;

    this.downloadedBytes += payload.byteLength;
    const stats = this.peerStats.get(peerId);
    if (stats) stats.downBytes += payload.byteLength;

    if (!this.incomingFrames.has(chunkIndex)) {
      this.incomingFrames.set(chunkIndex, new Map());
    }

    const frames = this.incomingFrames.get(chunkIndex);
    frames.set(frameIndex, payload);

    // If all frames have arrived, reassemble & verify SHA-256 hash
    if (frames.size === totalFrames) {
      let totalLength = 0;
      for (let f = 0; f < totalFrames; f++) {
        const frame = frames.get(f);
        if (!frame) return; // incomplete
        totalLength += frame.byteLength;
      }

      const combined = new Uint8Array(totalLength);
      let offset = 0;
      for (let f = 0; f < totalFrames; f++) {
        const frame = frames.get(f);
        combined.set(frame, offset);
        offset += frame.byteLength;
      }

      this.incomingFrames.delete(chunkIndex);

      // Verify SHA-256 hash against metadata
      const digest = await crypto.subtle.digest("SHA-256", combined.buffer);
      const computedHash = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      const expectedHash = this.metadata.chunkHashes[chunkIndex]?.toLowerCase();

      if (computedHash === expectedHash) {
        // Chunk verification passed!
        await this.chunkStore.putChunk(chunkIndex, combined.buffer);
        this.piecePicker.markCompleted(chunkIndex);

        // Broadcast HAVE to all connected peers
        const haveMsg = encodeHave(chunkIndex);
        this.connectionManager.broadcast(haveMsg);

        this.emit("bitfield", this.chunkStore.getBitfield());
        this.emitProgress();

        // Check if download is now completely finished
        if (this.chunkStore.isComplete()) {
          this.handleDownloadComplete();
        } else {
          this.scheduleRequests();
        }
      } else {
        // Hash mismatch! Bad peer detected
        console.warn(`Hash mismatch on chunk #${chunkIndex} from peer ${peerId}`);
        this.piecePicker.markFailed(chunkIndex);

        const currentBadScore = (this.peerBadScores.get(peerId) || 0) + 1;
        this.peerBadScores.set(peerId, currentBadScore);

        if (currentBadScore >= 3) {
          console.error(`Disconnecting toxic peer ${peerId} (3 bad chunks)`);
          this.connectionManager.closePeer(peerId);
        }

        this.scheduleRequests();
      }
    }
  }

  pause() {
    if (this.isPaused) return;
    this.isPaused = true;
    this.emitProgress();
  }

  resume() {
    if (!this.isPaused) return;
    this.isPaused = false;
    this.scheduleRequests();
    this.emitProgress();
  }

  scheduleRequests() {
    if (!this.isRunning || this.isPaused || this.chunkStore.isComplete()) return;

    const connectedPeerIds = this.connectionManager.getConnectedPeerIds();
    const localBitfield = this.chunkStore.getBitfield();

    for (const peerId of connectedPeerIds) {
      // Keep up to 3 requests in-flight per peer
      const chunkIdx = this.piecePicker.pickNextChunk(
        localBitfield,
        this.peerBitfields,
        peerId
      );

      if (chunkIdx !== null) {
        // Calculate total frames for this chunk
        const start = chunkIdx * this.chunkSize;
        const end = Math.min(start + this.chunkSize, this.fileSize);
        const thisChunkSize = end - start;
        const totalFrames = Math.ceil(thisChunkSize / FRAME_SIZE);

        const existingFrames = this.incomingFrames.get(chunkIdx);
        for (let f = 0; f < totalFrames; f++) {
          if (existingFrames?.has(f)) continue;
          const reqMsg = encodeRequest(chunkIdx, f);
          this.connectionManager.send(peerId, reqMsg);
        }
      }
    }
  }

  handleSwarmStats(stats) {
    this.swarmStats = stats;
    this.emit("swarm-stats", stats);
    this.emitProgress();
  }

  async handleDownloadComplete() {
    this.connectionManager.announceStatus(true);
    const blob = await this.chunkStore.assembleBlob();
    this.emit("complete", { blob, fileName: this.fileName });
    this.emitProgress();
  }

  emitProgress() {
    const completedChunks = this.chunkStore.getCompletedCount();
    const percent = Math.min(100, Math.round((completedChunks / this.numChunks) * 100));
    const isSeeder = this.chunkStore.isComplete();

    const statsSeeders = Math.max(this.swarmStats?.seeders || 0, isSeeder ? 1 : 0);
    const statsTotal = Math.max(
      this.swarmStats?.total || 0,
      this.connectionManager.getConnectedPeerIds().length + 1
    );

    this.emit("progress", {
      infoHash: this.infoHash,
      fileName: this.fileName,
      fileSize: this.fileSize,
      completedChunks,
      totalChunks: this.numChunks,
      percent,
      isComplete: completedChunks === this.numChunks,
      isSeeder,
      isPaused: this.isPaused,
      downloadedBytes: this.downloadedBytes,
      uploadedBytes: this.uploadedBytes,
      downSpeed: this.downSpeed,
      upSpeed: this.upSpeed,
      connectedPeers: this.connectionManager.getConnectedPeerIds().length,
      swarmStats: {
        seeders: statsSeeders,
        leechers: Math.max(0, statsTotal - statsSeeders),
        total: statsTotal,
      },
    });
  }

  emitPeersUpdate() {
    const list = [];
    for (const entry of this.connectionManager.getConnectedPeerEntries()) {
      const peerId = entry.peerId;
      const bitfield = this.peerBitfields.get(peerId) || [];
      const stats = this.peerStats.get(peerId) || { downBytes: 0, upBytes: 0 };
      const holds = bitfield.filter(Boolean).length;
      list.push({
        peerId,
        isDirect: entry.isDirect,
        holds,
        percent: Math.round((holds / this.numChunks) * 100),
        ...stats,
      });
    }
    this.emit("peers", list);
  }

  async downloadAsFile() {
    const blob = await this.chunkStore.assembleBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = this.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  destroy() {
    this.isRunning = false;
    this.isPaused = false;
    clearInterval(this.schedulerInterval);
    clearInterval(this.speedInterval);
    this.connectionManager.destroy();
    this.listeners.clear();
  }
}
