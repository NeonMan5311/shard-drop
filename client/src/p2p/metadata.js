export const DEFAULT_CHUNK_SIZE = 262144; // 256 KB

/**
 * Creates torrent metadata from a browser File object.
 * Uses Web Worker if supported, with non-blocking async fallback.
 */
export async function createTorrentMetadata(file, onProgress, chunkSize = DEFAULT_CHUNK_SIZE) {
  if (!file) throw new Error("A valid file is required to create metadata");

  const fileSize = file.size;
  const numChunks = Math.ceil(fileSize / chunkSize);

  if (window.Worker) {
    return new Promise((resolve, reject) => {
      let worker;
      try {
        worker = new Worker(new URL("./hashWorker.js", import.meta.url), {
          type: "module",
        });
      } catch (e) {
        // Fall back to inline worker or main thread
        return fallbackHash(file, chunkSize, numChunks, onProgress).then(resolve).catch(reject);
      }

      worker.onmessage = (e) => {
        const data = e.data;
        if (data.type === "PROGRESS") {
          onProgress?.(data.percent, data.index, data.total);
        } else if (data.type === "DONE") {
          worker.terminate();
          resolve({
            infoHash: data.infoHash,
            fileName: file.name,
            fileSize: file.size,
            chunkSize,
            numChunks,
            chunkHashes: data.chunkHashes,
          });
        } else if (data.type === "ERROR") {
          worker.terminate();
          reject(new Error(data.error));
        }
      };

      worker.onerror = (err) => {
        worker.terminate();
        // Try fallback if worker failed to load
        fallbackHash(file, chunkSize, numChunks, onProgress).then(resolve).catch(reject);
      };

      worker.postMessage({
        type: "HASH_FILE",
        file,
        chunkSize,
        numChunks,
      });
    });
  }

  return fallbackHash(file, chunkSize, numChunks, onProgress);
}

async function fallbackHash(file, chunkSize, numChunks, onProgress) {
  const chunkHashes = [];
  for (let i = 0; i < numChunks; i++) {
    const start = i * chunkSize;
    const end = Math.min(start + chunkSize, file.size);
    const slice = file.slice(start, end);
    const buffer = await slice.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const hashHex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    chunkHashes.push(hashHex);
    onProgress?.(Math.round(((i + 1) / numChunks) * 100), i, numChunks);
  }

  const encoder = new TextEncoder();
  const infoDigest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(chunkHashes.join(""))
  );
  const infoHash = Array.from(new Uint8Array(infoDigest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return {
    infoHash,
    fileName: file.name,
    fileSize: file.size,
    chunkSize,
    numChunks,
    chunkHashes,
  };
}
