import { Torrent } from "../models/Torrent.js";
import { swarmStore } from "../signaling/swarmStore.js";
import { isDBConnected } from "../config/db.js";

// In-memory fallback if MongoDB is not connected
const memoryTorrents = new Map();

export async function createTorrent(req, res) {
  try {
    const { infoHash, fileName, fileSize, chunkSize, numChunks, chunkHashes } = req.body;

    if (!infoHash || !fileName || !fileSize || !chunkSize || !numChunks || !Array.isArray(chunkHashes)) {
      return res.status(400).json({ error: "Missing required torrent metadata fields" });
    }

    if (chunkHashes.length !== numChunks) {
      return res.status(400).json({
        error: `chunkHashes count (${chunkHashes.length}) must match numChunks (${numChunks})`,
      });
    }

    const hash = infoHash.toLowerCase();
    const uploaderName = "Anonymous";

    if (isDBConnected()) {
      let torrent = await Torrent.findOne({ infoHash: hash });
      if (torrent) {
        return res.status(200).json({
          message: "Torrent already registered",
          torrent,
        });
      }

      torrent = new Torrent({
        infoHash: hash,
        fileName,
        fileSize,
        chunkSize,
        numChunks,
        chunkHashes: chunkHashes.map((h) => h.toLowerCase()),
        uploader,
        uploaderName,
      });
      await torrent.save();

      return res.status(201).json({
        message: "Torrent registered successfully",
        torrent,
      });
    } else {
      // In-memory fallback
      if (memoryTorrents.has(hash)) {
        return res.status(200).json({
          message: "Torrent already registered",
          torrent: memoryTorrents.get(hash),
        });
      }

      const torrent = {
        _id: "torrent_" + Date.now(),
        infoHash: hash,
        fileName,
        fileSize,
        chunkSize,
        numChunks,
        chunkHashes: chunkHashes.map((h) => h.toLowerCase()),
        uploader,
        uploaderName,
        createdAt: new Date(),
      };
      memoryTorrents.set(hash, torrent);

      return res.status(201).json({
        message: "Torrent registered successfully",
        torrent,
      });
    }
  } catch (err) {
    console.error("Create torrent error:", err);
    return res.status(500).json({ error: err.message || "Failed to create torrent" });
  }
}

export async function getTorrents(req, res) {
  try {
    const search = req.query.search ? String(req.query.search).toLowerCase() : "";

    let items = [];
    if (isDBConnected()) {
      const query = search ? { fileName: { $regex: search, $options: "i" } } : {};
      // Omit heavy chunkHashes from list view to keep payload light
      items = await Torrent.find(query, "-chunkHashes").sort({ createdAt: -1 }).lean();
    } else {
      items = Array.from(memoryTorrents.values())
        .filter((t) => (!search ? true : t.fileName.toLowerCase().includes(search)))
        .map(({ chunkHashes, ...rest }) => rest)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    // Augment with real-time swarm counts
    const enriched = items.map((t) => {
      const stats = swarmStore.getSwarmStats(t.infoHash);
      return {
        ...t,
        seeders: stats.seeders,
        leechers: stats.leechers,
        totalPeers: stats.total,
      };
    });

    return res.json(enriched);
  } catch (err) {
    console.error("Get torrents error:", err);
    return res.status(500).json({ error: err.message || "Failed to fetch torrents" });
  }
}

export async function getTorrentByHash(req, res) {
  try {
    const { infoHash } = req.params;
    if (!infoHash) {
      return res.status(400).json({ error: "infoHash is required" });
    }

    const hash = infoHash.toLowerCase();
    let torrent = null;

    if (isDBConnected()) {
      torrent = await Torrent.findOne({ infoHash: hash }).lean();
    } else {
      torrent = memoryTorrents.get(hash);
    }

    if (!torrent) {
      return res.status(404).json({ error: "Torrent not found" });
    }

    const stats = swarmStore.getSwarmStats(hash);
    return res.json({
      ...torrent,
      seeders: stats.seeders,
      leechers: stats.leechers,
      totalPeers: stats.total,
    });
  } catch (err) {
    console.error("Get torrent by hash error:", err);
    return res.status(500).json({ error: err.message || "Failed to fetch torrent" });
  }
}
