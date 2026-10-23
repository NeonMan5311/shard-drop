import { createTorrentMetadata } from "./metadata.js";
import { verifyLocalFile } from "./verifyExisting.js";
import { TransferManager } from "./transferManager.js";
import { publishTorrent, fetchTorrentByHash } from "../api/torrents.js";

/**
 * 1. Seed a new file: chunk + hash -> publish metadata -> start TransferManager
 */
export async function seedFile(file, onHashProgress) {
  if (!file) throw new Error("A file must be provided to seed");

  // Generate metadata and SHA-256 chunk hashes
  const metadata = await createTorrentMetadata(file, onHashProgress);

  // Register in catalogue tracker
  await publishTorrent(metadata);

  // Initialize transfer manager as a 100% full seeder
  const fullBitfield = new Array(metadata.numChunks).fill(true);
  const tm = new TransferManager(metadata, {
    sourceFile: file,
    initialBitfield: fullBitfield,
  });

  await tm.start();
  return { tm, metadata };
}

/**
 * 2. Download a torrent from metadata
 */
export async function downloadTorrent(metadata) {
  if (!metadata || !metadata.infoHash) {
    throw new Error("Valid torrent metadata is required to download");
  }

  const tm = new TransferManager(metadata);
  await tm.start();
  return tm;
}

/**
 * 3. Join as peer with an existing local file
 */
export async function joinAsPeer(file, infoHash, onVerifyProgress) {
  if (!file) throw new Error("Please select a file to verify");
  if (!infoHash) throw new Error("infoHash is required to join swarm");

  // Fetch full metadata including chunk hashes
  const metadata = await fetchTorrentByHash(infoHash);
  if (!metadata) throw new Error("Torrent not found in catalogue");

  // Verify local file slices against target chunk hashes
  const { bitfield, good, complete, total } = await verifyLocalFile(
    file,
    metadata,
    onVerifyProgress
  );

  if (good === 0) {
    throw new Error(
      "File validation failed: 0 chunks match the catalogue hashes. This is a different file."
    );
  }

  // Initialize manager as full seeder or partial peer
  const tm = new TransferManager(metadata, {
    sourceFile: file,
    initialBitfield: bitfield,
  });

  await tm.start();

  return {
    tm,
    metadata,
    good,
    total,
    complete,
  };
}

export { TransferManager, createTorrentMetadata, verifyLocalFile };
