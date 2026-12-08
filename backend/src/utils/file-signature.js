const startsWith = (buffer, signature) => signature.every((byte, index) => buffer[index] === byte);

export function hasValidFileSignature(contentType, buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;

  switch (contentType) {
    case "image/jpeg":
      return startsWith(buffer, [0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp":
      return buffer.toString("ascii", 0, 4) === "RIFF"
        && buffer.toString("ascii", 8, 12) === "WEBP";
    case "video/mp4":
    case "audio/mp4":
      return buffer.length >= 12 && buffer.toString("ascii", 4, 8) === "ftyp";
    case "video/webm":
    case "audio/webm":
      return startsWith(buffer, [0x1a, 0x45, 0xdf, 0xa3]);
    case "audio/mpeg":
      return buffer.toString("ascii", 0, 3) === "ID3"
        || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);
    case "audio/wav":
    case "audio/x-wav":
      return buffer.toString("ascii", 0, 4) === "RIFF"
        && buffer.toString("ascii", 8, 12) === "WAVE";
    case "audio/ogg":
      return buffer.toString("ascii", 0, 4) === "OggS";
    default:
      return false;
  }
}
