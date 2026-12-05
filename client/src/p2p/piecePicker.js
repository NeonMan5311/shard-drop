/**
 * Rarest-First Piece Picker with Concurrency Management & Request Timeouts
 */
export class PiecePicker {
  constructor(numChunks) {
    this.numChunks = numChunks;
    // Map of chunkIndex -> timestamp when requested
    this.inFlightChunks = new Map();
    this.REQUEST_TIMEOUT_MS = 4000; // 4 seconds timeout before rescheduling
  }

  /**
   * Identifies the next best chunk to download from a specific peer
   * @param {Array<boolean>} localBitfield
   * @param {Map<string, Array<boolean>>} peerBitfields - Map of peerId -> bitfield
   * @param {string} targetPeerId
   * @returns {number|null} chunkIndex to request
   */
  pickNextChunk(localBitfield, peerBitfields, targetPeerId) {
    const peerBitfield = peerBitfields.get(targetPeerId);
    if (!peerBitfield) return null;

    const now = Date.now();
    // Prune expired in-flight requests
    for (const [chunkIdx, timestamp] of this.inFlightChunks.entries()) {
      if (now - timestamp > this.REQUEST_TIMEOUT_MS) {
        this.inFlightChunks.delete(chunkIdx);
      }
    }

    // 1. Calculate rarity (number of peers possessing each missing chunk)
    const candidates = [];
    const endgameCandidates = [];

    for (let i = 0; i < this.numChunks; i++) {
      // Skip if we already possess this chunk
      if (localBitfield[i]) continue;

      // Skip if target peer doesn't have it
      if (!peerBitfield[i]) continue;

      // If currently requested and not yet timed out, keep as endgame fallback
      if (this.inFlightChunks.has(i)) {
        const requestedAt = this.inFlightChunks.get(i);
        if (now - requestedAt > 1000) {
          endgameCandidates.push({ index: i, requestedAt });
        }
        continue;
      }

      // Count how many connected peers possess chunk i
      let holderCount = 0;
      for (const bitfield of peerBitfields.values()) {
        if (bitfield[i]) holderCount++;
      }

      if (holderCount > 0) {
        candidates.push({
          index: i,
          rarity: holderCount,
          randomTieBreaker: Math.random(),
        });
      }
    }

    if (candidates.length === 0) {
      // Endgame mode: re-request oldest stalled in-flight chunk from available peer
      if (endgameCandidates.length > 0) {
        endgameCandidates.sort((a, b) => a.requestedAt - b.requestedAt);
        const chosen = endgameCandidates[0].index;
        this.inFlightChunks.set(chosen, now);
        return chosen;
      }
      return null;
    }

    // 2. Sort rarest first (ascending rarity), randomized ties
    candidates.sort((a, b) => {
      if (a.rarity !== b.rarity) {
        return a.rarity - b.rarity;
      }
      return a.randomTieBreaker - b.randomTieBreaker;
    });

    const chosen = candidates[0].index;
    this.inFlightChunks.set(chosen, Date.now());
    return chosen;
  }

  markCompleted(chunkIndex) {
    this.inFlightChunks.delete(chunkIndex);
  }

  markFailed(chunkIndex) {
    this.inFlightChunks.delete(chunkIndex);
  }

  reset() {
    this.inFlightChunks.clear();
  }
}
