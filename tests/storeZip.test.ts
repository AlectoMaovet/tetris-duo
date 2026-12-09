import test from "node:test";
import assert from "node:assert/strict";
import { createStoreZip, crc32 } from "../src/lib/storeZip";

test("store-only ZIP uses valid local headers and CRC-32", () => {
  const data = new TextEncoder().encode("hello");
  assert.equal(crc32(data), 0x3610a686);
  const zip = createStoreZip([{ name: "hello.txt", data }]);
  const view = new DataView(zip.buffer);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint16(8, true), 0);
  assert.equal(view.getUint32(14, true), 0x3610a686);
  assert.equal(view.getUint32(18, true), data.length);
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50);
});

test("Safari build scripts keep executable permissions", () => {
  const zip = createStoreZip([{ name: "build-safari-xcode.sh", data: new Uint8Array() }]);
  const view = new DataView(zip.buffer);
  const centralOffset = view.getUint32(zip.length - 6, true);
  const mode = view.getUint32(centralOffset + 38, true) >>> 16;
  assert.equal(mode & 0o111, 0o111);
});
