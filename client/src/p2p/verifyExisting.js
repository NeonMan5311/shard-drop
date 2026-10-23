/**
 * Verifies a local file against known torrent metadata hashes.
 * Returns { bitfield, good, complete, total }
 */
export async function verifyLocalFile(file, metadata, onProgress) {
  const { fileSize, chunkSize, numChunks, chunkHashes } = metadata;

  if (!file) {
    throw new Error("No file selected for verification");
  }

  // 1. Cheap check on file size
  if (file.size !== fileSize) {
    throw new Error(
      `File size mismatch: Expected ${fileSize.toLocaleString()} bytes, but selected file is ${file.size.toLocaleString()} bytes.`
    );
  }

  if (window.Worker) {
    return new Promise((resolve, reject) => {
      let worker;
      try {
        worker = new Worker(new URL("./hashWorker.js", import.meta.url), {
          type: "module",
        });
      } catch (err) {
        return fallbackVerify(file, metadata, onProgress).then(resolve).catch(reject);
      }

      worker.onmessage = (e) => {
        const data = e.data;
        if (data.type === "VERIFY_PROGRESS") {
          onProgress?.({
            percent: data.percent,
            index: data.index,
            total: data.total,
            good: data.good,
          });
        } else if (data.type === "VERIFY_DONE") {
          worker.terminate();
          resolve({
            bitfield: data.bitfield,
            good: data.good,
            complete: data.complete,
            total: numChunks,
          });
        } else if (data.type === "ERROR") {
          worker.terminate();
          reject(new Error(data.error));
        }
      };

      worker.onerror = (err) => {
        worker.terminate();
        fallbackVerify(file, metadata, onProgress).then(resolve).catch(reject);
      };

      worker.postMessage({
        type: "VERIFY_FILE",
        file,
        chunkSize,
        numChunks,
        targetHashes: chunkHashes,
      });
    });
  }

  return fallbackVerify(file, metadata, onProgress);
}

async function fallbackVerify(file, metadata, onProgress) {
  const { chunkSize, numChunks, chunkHashes } = metadata;
  const bitfield = new Array(numChunks).fill(false);
  let good = 0;

  for (let i = 0; i < numChunks; i++) {
    const start = i * chunkSize;
    const end = Math.min(start + chunkSize, file.size);
    const slice = file.slice(start, end);
    const buffer = await slice.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    if (hex.toLowerCase() === chunkHashes[i]?.toLowerCase()) {
      bitfield[i] = true;
      good++;
    }

    onProgress?.({
      percent: Math.round(((i + 1) / numChunks) * 100),
      index: i,
      total: numChunks,
      good,
    });
  }

  return {
    bitfield,
    good,
    complete: good === numChunks,
    total: numChunks,
  };
}
