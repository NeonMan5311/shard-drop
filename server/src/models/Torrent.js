import mongoose from "mongoose";

const torrentSchema = new mongoose.Schema({
  infoHash: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  },
  fileName: {
    type: String,
    required: true,
    trim: true,
  },
  fileSize: {
    type: Number,
    required: true,
  },
  chunkSize: {
    type: Number,
    required: true,
    default: 262144, // 256 KB
  },
  numChunks: {
    type: Number,
    required: true,
  },
  chunkHashes: {
    type: [String],
    required: true,
  },
  uploaderName: {
    type: String,
    default: "Anonymous",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const Torrent = mongoose.model("Torrent", torrentSchema);
