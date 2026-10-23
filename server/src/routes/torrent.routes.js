import { Router } from "express";
import {
  createTorrent,
  getTorrents,
  getTorrentByHash,
} from "../controllers/torrent.controller.js";

const router = Router();

router.get("/", getTorrents);
router.post("/", createTorrent);
router.get("/:infoHash", getTorrentByHash);

export default router;
