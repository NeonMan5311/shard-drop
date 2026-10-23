import api from "./axios.js";

export async function fetchTorrents(search = "") {
  const query = search ? `?search=${encodeURIComponent(search)}` : "";
  const res = await api.get(`/torrents${query}`);
  return res.data;
}

export async function fetchTorrentByHash(infoHash) {
  const res = await api.get(`/torrents/${infoHash.toLowerCase()}`);
  return res.data;
}

export async function publishTorrent(torrentMetadata) {
  const res = await api.post("/torrents", torrentMetadata);
  return res.data;
}
