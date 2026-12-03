import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const headshotPath = new URL(
  "../../public/assets/images/colour-headshot-500x500.jpg",
  import.meta.url
);

function jpegSize(bytes: Buffer): { width: number; height: number } {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error("Not a JPEG");
  }
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      throw new Error(`Bad marker at ${offset}`);
    }
    const marker = bytes[offset + 1];
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    const length = bytes.readUInt16BE(offset + 2);
    const isSof =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isSof) {
      return {
        height: bytes.readUInt16BE(offset + 5),
        width: bytes.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + length;
  }
  throw new Error("No SOF marker");
}

describe("headshot", () => {
  it("is a 1254x1254 JPEG", () => {
    expect(jpegSize(readFileSync(headshotPath))).toEqual({
      width: 1254,
      height: 1254,
    });
  });
});
