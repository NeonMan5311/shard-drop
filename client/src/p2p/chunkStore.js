/**
 * IndexedDB + File Hybrid Chunk Storage Manager
 */

const DB_NAME = "p2p_torrent_v2";
const STORE_NAME = "chunks";
const SESSION_KEY = "p2p_session_active";
let dbPromise = null;

function ensureSessionStorage() {
  if (typeof sessionStorage === "undefined") return Promise.resolve();
  if (sessionStorage.getItem(SESSION_KEY)) return Promise.resolve();

  sessionStorage.setItem(SESSION_KEY, "1");
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

function getDB() {
  if (!dbPromise) {
    dbPromise = ensureSessionStorage().then(
      () =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open(DB_NAME, 1);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
              db.createObjectStore(STORE_NAME);
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        })
    );
  }
  return dbPromise;
}

export async function clearChunkCache() {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const req = tx.objectStore(STORE_NAME).clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export class ChunkStore {
  constructor(metadata, options = {}) {
    this.infoHash = metadata.infoHash.toLowerCase();
    this.numChunks = metadata.numChunks;
    this.chunkSize = metadata.chunkSize;
    this.fileSize = metadata.fileSize;
    this.fileName = metadata.fileName;

    this.sourceFile = options.sourceFile || null; // browser File instance if provided
    this.bitfield = new Array(this.numChunks).fill(false);

    if (options.initialBitfield && Array.isArray(options.initialBitfield)) {
      for (let i = 0; i < this.numChunks; i++) {
        this.bitfield[i] = Boolean(options.initialBitfield[i]);
      }
    }
  }

  async init() {
    // Check IndexedDB for any chunks already saved in previous sessions
    const db = await getDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);

    const checks = [];
    for (let i = 0; i < this.numChunks; i++) {
      if (this.bitfield[i]) continue; // already have it from sourceFile
      const key = `${this.infoHash}:${i}`;
      checks.push(
        new Promise((resolve) => {
          const req = store.get(key);
          req.onsuccess = () => {
            if (req.result) {
              this.bitfield[i] = true;
            }
            resolve();
          };
          req.onerror = () => resolve();
        })
      );
    }

    await Promise.all(checks);
  }

  hasChunk(index) {
    return Boolean(this.bitfield[index]);
  }

  getCompletedCount() {
    return this.bitfield.reduce((acc, val) => acc + (val ? 1 : 0), 0);
  }

  isComplete() {
    return this.getCompletedCount() === this.numChunks;
  }

  getBitfield() {
    return [...this.bitfield];
  }

  /**
   * Compact Bitfield as Uint8Array (1 bit per chunk) for protocol exchange
   */
  toBitfieldBuffer() {
    const byteLength = Math.ceil(this.numChunks / 8);
    const buffer = new Uint8Array(byteLength);
    for (let i = 0; i < this.numChunks; i++) {
      if (this.bitfield[i]) {
        const byteIndex = Math.floor(i / 8);
        const bitOffset = 7 - (i % 8);
        buffer[byteIndex] |= 1 << bitOffset;
      }
    }
    return buffer;
  }

  /**
   * Parses received Uint8Array into a boolean array
   */
  static parseBitfieldBuffer(buffer, numChunks) {
    const bytes = new Uint8Array(buffer);
    const bitfield = new Array(numChunks).fill(false);
    for (let i = 0; i < numChunks; i++) {
      const byteIndex = Math.floor(i / 8);
      const bitOffset = 7 - (i % 8);
      if (byteIndex < bytes.length) {
        bitfield[i] = Boolean((bytes[byteIndex] >> bitOffset) & 1);
      }
    }
    return bitfield;
  }

  /**
   * Retrieves chunk data from File slice or IndexedDB
   */
  async getChunk(index) {
    if (!this.bitfield[index]) return null;

    // Check if we can slice directly from the local file
    if (this.sourceFile) {
      const start = index * this.chunkSize;
      const end = Math.min(start + this.chunkSize, this.fileSize);
      const slice = this.sourceFile.slice(start, end);
      return await slice.arrayBuffer();
    }

    // Retrieve from IndexedDB
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(`${this.infoHash}:${index}`);
      req.onsuccess = () => {
        if (!req.result) resolve(null);
        else resolve(req.result);
      };
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Saves downloaded chunk to IndexedDB
   */
  async putChunk(index, arrayBuffer) {
    const db = await getDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(arrayBuffer, `${this.infoHash}:${index}`);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });

    this.bitfield[index] = true;
  }

  /**
   * Assembles the full file into a downloadable Blob
   */
  async assembleBlob(mimeType = "application/octet-stream") {
    const parts = [];
    for (let i = 0; i < this.numChunks; i++) {
      const chunk = await this.getChunk(i);
      if (!chunk) throw new Error(`Missing chunk #${i} for file assembly`);
      parts.push(chunk);
    }
    return new Blob(parts, { type: mimeType });
  }
}
