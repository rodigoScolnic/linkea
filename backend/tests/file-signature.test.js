import test from "node:test";
import assert from "node:assert/strict";
import { hasValidFileSignature } from "../src/utils/file-signature.js";

const bytes = (values) => Buffer.from(values);

test("accepts supported image signatures", () => {
  assert.equal(hasValidFileSignature("image/jpeg", bytes([0xff, 0xd8, 0xff, 0x00])), true);
  assert.equal(hasValidFileSignature("image/png", bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), true);
  assert.equal(hasValidFileSignature("image/webp", Buffer.from("RIFF0000WEBP", "ascii")), true);
});

test("accepts supported video and audio signatures", () => {
  assert.equal(hasValidFileSignature("video/mp4", Buffer.from("0000ftypisom")), true);
  assert.equal(hasValidFileSignature("audio/mp4", Buffer.from("0000ftypM4A ")), true);
  assert.equal(hasValidFileSignature("video/webm", bytes([0x1a, 0x45, 0xdf, 0xa3, 0x00])), true);
  assert.equal(hasValidFileSignature("audio/mpeg", Buffer.from("ID3tag")), true);
  assert.equal(hasValidFileSignature("audio/wav", Buffer.from("RIFF0000WAVE")), true);
  assert.equal(hasValidFileSignature("audio/x-wav", Buffer.from("RIFF0000WAVE")), true);
  assert.equal(hasValidFileSignature("audio/ogg", Buffer.from("OggSdata")), true);
  assert.equal(hasValidFileSignature("audio/webm", bytes([0x1a, 0x45, 0xdf, 0xa3, 0x00])), true);
});

test("rejects spoofed, truncated, and unsupported file content", () => {
  const text = Buffer.from("<script>alert(1)</script>");
  assert.equal(hasValidFileSignature("image/jpeg", text), false);
  assert.equal(hasValidFileSignature("video/mp4", text), false);
  assert.equal(hasValidFileSignature("application/pdf", text), false);
  assert.equal(hasValidFileSignature("image/png", Buffer.from([0x89, 0x50, 0x4e])), false);
  assert.equal(hasValidFileSignature("image/png", null), false);
});
