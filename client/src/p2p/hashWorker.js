/* Web Worker for Non-blocking SHA-256 Chunk Hashing & Verification */

self.onmessage = async (e) => {
  const { type, file, chunkSize, numChunks, targetHashes } = e.data;

  try {
    if (type === "HASH_FILE") {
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

        self.postMessage({
          type: "PROGRESS",
          index: i,
          total: numChunks,
          percent: Math.round(((i + 1) / numChunks) * 100),
        });
      }

      // Compute torrent infoHash from concatenated chunk hashes
      const encoder = new TextEncoder();
      const infoDigest = await crypto.subtle.digest(
        "SHA-256",
        encoder.encode(chunkHashes.join(""))
      );
      const infoHash = Array.from(new Uint8Array(infoDigest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      self.postMessage({
        type: "DONE",
        chunkHashes,
        infoHash,
      });
    } else if (type === "VERIFY_FILE") {
      const bitfield = new Array(numChunks).fill(false);
      let good = 0;

      for (let i = 0; i < numChunks; i++) {
        const start = i * chunkSize;
        const end = Math.min(start + chunkSize, file.size);
        const slice = file.slice(start, end);
        const buffer = await slice.arrayBuffer();
        const digest = await crypto.subtle.digest("SHA-256", buffer);
        const hashHex = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");

        if (hashHex.toLowerCase() === targetHashes[i]?.toLowerCase()) {
          bitfield[i] = true;
          good++;
        }

        self.postMessage({
          type: "VERIFY_PROGRESS",
          index: i,
          total: numChunks,
          good,
          percent: Math.round(((i + 1) / numChunks) * 100),
        });
      }

      self.postMessage({
        type: "VERIFY_DONE",
        bitfield,
        good,
        complete: good === numChunks,
      });
    }
  } catch (err) {
    self.postMessage({
      type: "ERROR",
      error: err.message || "Worker error",
    });
  }
};
