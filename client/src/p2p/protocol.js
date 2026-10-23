/**
 * P2P WebRTC DataChannel Binary Wire Protocol
 * 16 KB frame chunks with zero-copy binary serialization
 */

export const FRAME_SIZE = 16 * 1024; // 16 KB frames
export const MAX_BUFFERED_AMOUNT = 64 * 1024; // 64 KB threshold for backpressure

export const MSG_TYPE = {
  BITFIELD: 0x01,
  HAVE: 0x02,
  REQUEST: 0x03,
  PIECE: 0x04,
};

// 1. Encode BITFIELD
export function encodeBitfield(bitfieldBuffer) {
  const msg = new Uint8Array(1 + bitfieldBuffer.byteLength);
  msg[0] = MSG_TYPE.BITFIELD;
  msg.set(bitfieldBuffer, 1);
  return msg.buffer;
}

// 2. Encode HAVE (chunkIndex: uint32)
export function encodeHave(chunkIndex) {
  const buffer = new ArrayBuffer(5);
  const view = new DataView(buffer);
  view.setUint8(0, MSG_TYPE.HAVE);
  view.setUint32(1, chunkIndex, false); // Big-endian
  return buffer;
}

// 3. Encode REQUEST (chunkIndex: uint32, frameIndex: uint16)
export function encodeRequest(chunkIndex, frameIndex) {
  const buffer = new ArrayBuffer(7);
  const view = new DataView(buffer);
  view.setUint8(0, MSG_TYPE.REQUEST);
  view.setUint32(1, chunkIndex, false);
  view.setUint16(5, frameIndex, false);
  return buffer;
}

// 4. Encode PIECE (chunkIndex: uint32, frameIndex: uint16, totalFrames: uint16, payload: Uint8Array)
export function encodePiece(chunkIndex, frameIndex, totalFrames, payloadUint8) {
  const headerLength = 9;
  const buffer = new Uint8Array(headerLength + payloadUint8.byteLength);
  const view = new DataView(buffer.buffer);
  view.setUint8(0, MSG_TYPE.PIECE);
  view.setUint32(1, chunkIndex, false);
  view.setUint16(5, frameIndex, false);
  view.setUint16(7, totalFrames, false);
  buffer.set(payloadUint8, headerLength);
  return buffer.buffer;
}

// Decode incoming binary message
export function decodeMessage(data) {
  let buffer = data;
  if (data instanceof Uint8Array) {
    buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  } else if (!(data instanceof ArrayBuffer)) {
    throw new Error("Expected ArrayBuffer data");
  }

  const view = new DataView(buffer);
  const type = view.getUint8(0);

  switch (type) {
    case MSG_TYPE.BITFIELD: {
      const bitfieldBuffer = new Uint8Array(data.slice(1));
      return { type: MSG_TYPE.BITFIELD, bitfieldBuffer };
    }

    case MSG_TYPE.HAVE: {
      const chunkIndex = view.getUint32(1, false);
      return { type: MSG_TYPE.HAVE, chunkIndex };
    }

    case MSG_TYPE.REQUEST: {
      const chunkIndex = view.getUint32(1, false);
      const frameIndex = view.getUint16(5, false);
      return { type: MSG_TYPE.REQUEST, chunkIndex, frameIndex };
    }

    case MSG_TYPE.PIECE: {
      const chunkIndex = view.getUint32(1, false);
      const frameIndex = view.getUint16(5, false);
      const totalFrames = view.getUint16(7, false);
      const payload = new Uint8Array(data.slice(9));
      return {
        type: MSG_TYPE.PIECE,
        chunkIndex,
        frameIndex,
        totalFrames,
        payload,
      };
    }

    default:
      return { type: 0, raw: data };
  }
}
