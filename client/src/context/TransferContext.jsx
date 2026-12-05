import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { seedFile, downloadTorrent, joinAsPeer, TransferManager } from "../p2p/index.js";

const TransferContext = createContext(null);

export function TransferProvider({ children }) {
  // Store transfer managers by infoHash
  const managersRef = useRef(new Map());
  // Reactive state map: infoHash -> { metadata, progress, bitfield, peers }
  const [transfers, setTransfers] = useState({});

  const registerTransferManager = (tm, metadata) => {
    const hash = metadata.infoHash.toLowerCase();

    // If already active, return existing
    if (managersRef.current.has(hash)) {
      return managersRef.current.get(hash);
    }

    managersRef.current.set(hash, tm);

    // Initial state
    const initialBitfield = tm.chunkStore?.getBitfield?.() || new Array(metadata.numChunks).fill(false);
    const completedChunks = tm.chunkStore?.getCompletedCount?.() || 0;
    const isComplete = tm.chunkStore?.isComplete?.() || false;
    const percent = metadata.numChunks > 0 ? Math.round((completedChunks / metadata.numChunks) * 100) : 0;

    setTransfers((prev) => ({
      ...prev,
      [hash]: {
        infoHash: hash,
        metadata,
        progress: {
          percent,
          completedChunks,
          totalChunks: metadata.numChunks,
          isComplete,
          isSeeder: isComplete,
          downSpeed: 0,
          upSpeed: 0,
          connectedPeers: 0,
        },
        bitfield: initialBitfield,
        peers: [],
      },
    }));

    tm.on("progress", (p) => {
      setTransfers((prev) => {
        const current = prev[hash] || { metadata };
        return {
          ...prev,
          [hash]: {
            ...current,
            progress: p,
          },
        };
      });
    });

    tm.on("bitfield", (bf) => {
      setTransfers((prev) => {
        const current = prev[hash] || { metadata };
        return {
          ...prev,
          [hash]: {
            ...current,
            bitfield: bf,
          },
        };
      });
    });

    tm.on("peers", (peersList) => {
      setTransfers((prev) => {
        const current = prev[hash] || { metadata };
        return {
          ...prev,
          [hash]: {
            ...current,
            peers: peersList,
          },
        };
      });
    });

    return tm;
  };

  const seed = async (file, onHashProgress) => {
    const { tm, metadata } = await seedFile(file, onHashProgress);
    registerTransferManager(tm, metadata);
    return { tm, metadata };
  };

  const download = async (metadata) => {
    const hash = metadata.infoHash.toLowerCase();
    if (managersRef.current.has(hash)) {
      return managersRef.current.get(hash);
    }
    const tm = new TransferManager(metadata);
    registerTransferManager(tm, metadata);
    await tm.start();
    return tm;
  };

  const joinExisting = async (file, infoHash, onVerifyProgress) => {
    const hash = infoHash.toLowerCase();
    const result = await joinAsPeer(file, hash, onVerifyProgress);
    registerTransferManager(result.tm, result.metadata);
    return result;
  };

  const stopTransfer = (infoHash) => {
    const hash = infoHash.toLowerCase();
    const tm = managersRef.current.get(hash);
    if (tm) {
      tm.destroy();
      managersRef.current.delete(hash);
      setTransfers((prev) => {
        const copy = { ...prev };
        delete copy[hash];
        return copy;
      });
    }
  };

  const getTransferManager = (infoHash) => {
    return managersRef.current.get(infoHash.toLowerCase()) || null;
  };

  const togglePause = (infoHash) => {
    const tm = getTransferManager(infoHash);
    if (!tm) return;
    if (tm.isPaused) {
      tm.resume();
    } else {
      tm.pause();
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      for (const tm of managersRef.current.values()) {
        tm.destroy();
      }
      managersRef.current.clear();
    };
  }, []);

  return (
    <TransferContext.Provider
      value={{
        transfers,
        seed,
        download,
        joinExisting,
        stopTransfer,
        getTransferManager,
        togglePause,
      }}
    >
      {children}
    </TransferContext.Provider>
  );
}

export function useTransfers() {
  const ctx = useContext(TransferContext);
  if (!ctx) throw new Error("useTransfers must be used within a TransferProvider");
  return ctx;
}
