import { describe, expect, it } from "vitest";
import { deflateSync } from "node:zlib";
import {
  validateReceipt,
  validateReceiptSubmission,
  receiptByteLimit,
} from "@/lib/booking-receipts/validation";
// Captured from the installed Edge Canvas encoder via receiptFiles(): a real
// 3x2 WebP, including the standard shared RGB curves and inert sRGB ICC profile.
const browserWebp = Buffer.from(
  "UklGRhYCAABXRUJQVlA4WAoAAAAgAAAAAgAAAQAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggKAAAALABAJ0BKgMAAgABQCYlmAJ0ugAEMAAA/u/9w6kYYv4//cdgbrvEAAA=",
  "base64",
);
function webpProfile(change: (profile: Buffer) => Buffer | void) {
  const profile = Buffer.from(browserWebp.subarray(38, 494)),
    changed = change(profile) ?? profile;
  const size = Buffer.alloc(4);
  size.writeUInt32LE(changed.length);
  const body = Buffer.concat([
    browserWebp.subarray(0, 34),
    size,
    changed,
    ...(changed.length % 2 ? [Buffer.from([0])] : []),
    browserWebp.subarray(494),
  ]);
  body.writeUInt32LE(body.length - 8, 4);
  return body;
}
function crc(bytes: Buffer) {
  let c = 0xffffffff;
  for (const b of bytes) {
    c ^= b;
    for (let n = 0; n < 8; n++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, body: Buffer) {
  const length = Buffer.alloc(4),
    checksum = Buffer.alloc(4),
    data = Buffer.concat([Buffer.from(type), body]);
  length.writeUInt32BE(body.length);
  checksum.writeUInt32BE(crc(data));
  return Buffer.concat([length, data, checksum]);
}
function png(
  width = 1,
  height = 1,
  raw = Buffer.from([0, 20, 40, 60]),
  extra?: Buffer,
) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    ...(extra ? [extra] : []),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
function pdf(extra = "") {
  let value = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of [
    `<< /Type /Catalog /Pages 2 0 R ${extra} >>`,
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] >>",
  ]) {
    offsets.push(Buffer.byteLength(value));
    value += `${offsets.length - 1} 0 obj\n${object}\nendobj\n`;
  }
  const start = Buffer.byteLength(value);
  value += `xref\n0 4\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((o) => `${String(o).padStart(10, "0")} 00000 n \n`)
    .join("")}trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(value);
}
describe("private receipt structural validation", () => {
  it("requires matching declared MIME and bounded inert filenames", () => {
    expect(
      validateReceiptSubmission(png(), {
        mime: "image/png",
        name: "receipt.png",
      }).mime,
    ).toBe("image/png");
    for (const declared of [
      { mime: "image/svg+xml", name: "receipt.svg" },
      { mime: "", name: "receipt.png" },
      { mime: "image/png", name: "../receipt.png" },
      { mime: "image/png", name: "a".repeat(201) },
      { mime: "image/png", name: "bad\x00.png" },
    ])
      expect(() => validateReceiptSubmission(png(), declared)).toThrow();
  });
  it("derives format and immutable digest from actual PNG bytes", () => {
    const bytes = png(),
      result = validateReceipt(bytes);
    expect(result).toMatchObject({
      mime: "image/png",
      size: bytes.length,
      extension: "png",
    });
    expect(result.digest).toMatch(/^[a-f\d]{64}$/);
    expect(validateReceipt(bytes)).toEqual(result);
  });
  it("accepts real browser WebP with bounded sRGB ICC and identical shared curve ranges", () => {
    expect(
      validateReceiptSubmission(browserWebp, {
        mime: "image/webp",
        name: "fictional.webp",
      }),
    ).toMatchObject({ mime: "image/webp", size: 542 });
  });
  it.each([
    [
      "declared profile length",
      (profile: Buffer) => {
        profile.writeUInt32BE(profile.length + 4);
      },
    ],
    [
      "oversized profile",
      () => {
        const profile = Buffer.alloc(65540);
        profile.writeUInt32BE(profile.length);
        return profile;
      },
    ],
    [
      "profile signature",
      (profile: Buffer) => {
        profile.write("bad!", 36);
      },
    ],
    [
      "reserved header bytes",
      (profile: Buffer) => {
        profile[100] = 1;
      },
    ],
    [
      "excess tag count",
      (profile: Buffer) => {
        profile.writeUInt32BE(33, 128);
      },
    ],
    [
      "duplicate tag signature",
      (profile: Buffer) => {
        profile.write("rXYZ", 132);
      },
    ],
    [
      "tag range before table",
      (profile: Buffer) => {
        profile.writeUInt32BE(128, 136);
      },
    ],
    [
      "partial tag overlap",
      (profile: Buffer) => {
        profile.writeUInt32BE(280, 148);
      },
    ],
    [
      "unaligned tag range",
      (profile: Buffer) => {
        profile.writeUInt32BE(241, 136);
      },
    ],
    [
      "out of bounds tag",
      (profile: Buffer) => {
        profile.writeUInt32BE(99999, 140);
      },
    ],
    [
      "opaque executable tag type",
      (profile: Buffer) => {
        profile.write("data", 240);
      },
    ],
    [
      "invalid parametric function",
      (profile: Buffer) => {
        profile.writeUInt16BE(5, 364);
      },
    ],
    [
      "invalid curve gamma",
      (profile: Buffer) => {
        profile.writeInt32BE(0, 368);
      },
    ],
    [
      "multilingual string overlaps records",
      (profile: Buffer) => {
        profile.writeUInt32BE(16, 264);
      },
    ],
    [
      "multilingual string exceeds tag",
      (profile: Buffer) => {
        profile.writeUInt32BE(9999, 260);
      },
    ],
    [
      "active multilingual metadata",
      (profile: Buffer) => {
        Buffer.from("<html>", "utf16le").swap16().copy(profile, 424);
      },
    ],
  ] as const)("rejects malformed or unsafe ICC %s", (_label, change) => {
    expect(() => validateReceipt(webpProfile(change))).toThrow(
      "invalid_receipt",
    );
  });
  it("requires a matching WebP ICC flag and keeps unknown/active metadata denied", () => {
    const absentFlag = Buffer.from(browserWebp);
    absentFlag[20] = 0;
    expect(() => validateReceipt(absentFlag)).toThrow();
    const absentProfile = Buffer.concat([
      browserWebp.subarray(0, 30),
      browserWebp.subarray(494),
    ]);
    absentProfile.writeUInt32LE(absentProfile.length - 8, 4);
    expect(() => validateReceipt(absentProfile)).toThrow();
    const unknownChunk = Buffer.from(browserWebp);
    unknownChunk.write("XMP ", 30);
    expect(() => validateReceipt(unknownChunk)).toThrow();
  });
  it("rejects corrupt PNG CRC, truncated data and excess bytes", () => {
    const bytes = png();
    for (const bad of [
      Buffer.concat([bytes, Buffer.from("<svg/>")]),
      bytes.subarray(0, -1),
    ])
      expect(() => validateReceipt(bad)).toThrow();
    bytes[bytes.length - 1] ^= 1;
    expect(() => validateReceipt(bytes)).toThrow();
  });
  it("bounds decoded dimensions and raster length independently of upload size", () => {
    expect(() => validateReceipt(png(16001))).toThrow();
    expect(() => validateReceipt(png(1, 2))).toThrow();
    expect(() =>
      validateReceipt(png(1, 1, Buffer.from([5, 0, 0, 0]))),
    ).toThrow();
  });
  it("rejects compressed active PNG metadata", () => {
    expect(() =>
      validateReceipt(
        png(
          1,
          1,
          undefined,
          chunk("zTXt", deflateSync(Buffer.from("<script>"))),
        ),
      ),
    ).toThrow();
  });
  it("accepts a classic inert PDF with verified xref location", () => {
    expect(validateReceipt(pdf()).mime).toBe("application/pdf");
  });
  it.each([
    "/OpenAction 4 0 R",
    "/Java#53cript (evil)",
    "/Filter /FlateDecode",
    "/EmbeddedFiles 4 0 R",
    "/Encrypt 4 0 R",
    "/URI (https://example.test)",
  ])("rejects active or opaque PDF feature %s", (feature) => {
    expect(() => validateReceipt(pdf(feature))).toThrow();
  });
  it.each(["\x00", "\t", "\n", "\f", "\r", " "])(
    "rejects active PDF names with every PDF whitespace separator %j",
    (separator) => {
      expect(() =>
        validateReceipt(
          pdf(
            `/OpenAction${separator}<< /S /JavaScript${separator}/JS${separator}(app.alert(1)) >>`,
          ),
        ),
      ).toThrow();
      expect(() =>
        validateReceipt(pdf(`/Open#41ction${separator}4 0 R`)),
      ).toThrow();
    },
  );
  it("rejects claimed MIME disguised as document or raw HTML/SVG", () => {
    for (const value of [
      "<svg/>",
      "<html>receipt</html>",
      "%PDF-1.4\nnot a document\n%%EOF",
    ])
      expect(() => validateReceipt(Buffer.from(value))).toThrow();
  });
  it("enforces 1 byte through 5 MiB before parsing", () => {
    expect(() => validateReceipt(Buffer.alloc(0))).toThrow();
    expect(() => validateReceipt(Buffer.alloc(receiptByteLimit + 1))).toThrow();
  });
  it("rejects truncated JPEG and WebP even with valid signatures", () => {
    expect(() => validateReceipt(Buffer.from([255, 216, 255, 217]))).toThrow();
    expect(() => validateReceipt(Buffer.from("RIFF0000WEBPVP8 "))).toThrow();
  });
});
