import { createHash } from "node:crypto";
import { inflateSync } from "node:zlib";

export const receiptByteLimit = 5 * 1024 * 1024;
export type ReceiptMime =
  "image/png" | "image/jpeg" | "image/webp" | "application/pdf";
export type ValidatedReceipt = {
  mime: ReceiptMime;
  size: number;
  digest: string;
  extension: string;
};
export function validateReceiptSubmission(
  bytes: Uint8Array,
  declared: { mime: string; name: string },
): ValidatedReceipt {
  if (
    [...declared.name].length < 1 ||
    [...declared.name].length > 200 ||
    Buffer.byteLength(declared.name, "utf8") > 512 ||
    /[\x00-\x1f\x7f-\x9f\\/]/u.test(declared.name)
  )
    fail();
  const result = validateReceipt(bytes);
  if (declared.mime !== result.mime) fail();
  return result;
}
const fail = (): never => {
  throw new Error("invalid_receipt");
};
const dimensions = (width: number, height: number) => {
  if (
    width < 1 ||
    height < 1 ||
    width > 16000 ||
    height > 16000 ||
    width * height > 32_000_000
  )
    fail();
};
function crc32(bytes: Uint8Array) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++)
      value = (value >>> 1) ^ (0xedb88320 & -(value & 1));
  }
  return (value ^ 0xffffffff) >>> 0;
}
function png(bytes: Buffer) {
  let offset = 8,
    width = 0,
    height = 0,
    channels = 0,
    depth = 0,
    ended = false;
  const compressed: Buffer[] = [];
  let seenData = false,
    dataEnded = false,
    palette = false;
  for (let count = 0; offset < bytes.length && count < 4096; count++) {
    if (offset + 12 > bytes.length) fail();
    const length = bytes.readUInt32BE(offset),
      kind = bytes.toString("ascii", offset + 4, offset + 8);
    if (length > receiptByteLimit || offset + length + 12 > bytes.length)
      fail();
    const body = bytes.subarray(offset + 8, offset + 8 + length);
    if (
      crc32(bytes.subarray(offset + 4, offset + 8 + length)) !==
      bytes.readUInt32BE(offset + 8 + length)
    )
      fail();
    if (count === 0 && kind !== "IHDR") fail();
    if (kind === "IHDR") {
      if (count !== 0 || length !== 13) fail();
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      dimensions(width, height);
      depth = body[8];
      channels =
        ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[body[9]] ??
        0;
      if (
        !channels ||
        ![1, 2, 4, 8, 16].includes(depth) ||
        (body[9] !== 0 && body[9] !== 3 && depth < 8) ||
        (body[9] === 3 && depth === 16) ||
        body[10] ||
        body[11] ||
        body[12]
      )
        fail();
    } else if (kind === "PLTE") {
      if (seenData || palette || length < 3 || length > 768 || length % 3)
        fail();
      palette = true;
    } else if (kind === "IDAT") {
      if (dataEnded) fail();
      compressed.push(body);
      seenData = true;
    } else if (kind === "IEND") {
      if (length || !seenData || offset + 12 !== bytes.length) fail();
      ended = true;
      offset += 12;
      break;
    } else {
      if (seenData) dataEnded = true;
      // A deliberately small inert subset: no textual metadata, animation or unknown chunks.
      if (!["tRNS", "sRGB", "gAMA", "cHRM", "pHYs"].includes(kind)) fail();
    }
    offset += length + 12;
  }
  if (!ended || offset !== bytes.length) fail();
  const stride = Math.ceil((width * channels * depth) / 8),
    expected = (stride + 1) * height;
  if (expected > 64 * 1024 * 1024) fail();
  let raw: Buffer;
  try {
    raw = inflateSync(Buffer.concat(compressed), { maxOutputLength: expected });
  } catch {
    return fail();
  }
  if (raw.length !== expected) fail();
  for (let row = 0; row < height; row++)
    if (raw[row * (stride + 1)] > 4) fail();
}
function jpeg(bytes: Buffer) {
  let offset = 2,
    frame = false,
    scan = false,
    end = false;
  for (let count = 0; offset < bytes.length && count < 100000; count++) {
    if (bytes[offset++] !== 0xff) fail();
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd9) {
      if (offset !== bytes.length || !frame || !scan) fail();
      end = true;
      break;
    }
    if (
      marker === undefined ||
      [0, 0xd8, 0x01].includes(marker) ||
      (marker >= 0xd0 && marker <= 0xd7) ||
      offset + 2 > bytes.length
    )
      fail();
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) fail();
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (frame || length < 11 || bytes[offset + 2] !== 8) fail();
      dimensions(
        bytes.readUInt16BE(offset + 5),
        bytes.readUInt16BE(offset + 3),
      );
      const components = bytes[offset + 7];
      if (![1, 3, 4].includes(components) || length !== 8 + 3 * components)
        fail();
      frame = true;
    } else if (marker === 0xda) {
      if (!frame || length < 8) fail();
      scan = true;
    } else if (
      ![0xc4, 0xdb, 0xdd, 0xe0, 0xe1, 0xe2, 0xee, 0xfe].includes(marker)
    )
      fail();
    // JPEG metadata cannot carry executable attachments or nested document formats.
    if (marker >= 0xe0 || marker === 0xfe) {
      const metadata = bytes.toString("latin1", offset + 2, offset + length);
      if (/<\s*(?:script|svg|html)|<\?xml|%PDF-|javascript:/i.test(metadata))
        fail();
    }
    offset += length;
    if (marker === 0xda) {
      let next = false;
      while (offset < bytes.length - 1) {
        if (bytes[offset] !== 0xff) {
          offset++;
          continue;
        }
        if (
          bytes[offset + 1] === 0 ||
          (bytes[offset + 1] >= 0xd0 && bytes[offset + 1] <= 0xd7)
        ) {
          offset += 2;
          continue;
        }
        next = true;
        break;
      }
      if (!next) fail();
    }
  }
  if (!end) fail();
}
function icc(bytes: Buffer) {
  // Inert RGB matrix/curve profiles only. ICC.1:2022 sections 7.3/7.4 permit
  // identical shared tag ranges, but prohibit partial overlaps and hidden gaps.
  // https://www.color.org/specification/ICC.1-2022-05.pdf
  if (
    bytes.length < 132 ||
    bytes.length > 65536 ||
    bytes.length % 4 ||
    bytes.readUInt32BE(0) !== bytes.length ||
    bytes[8] !== 4 ||
    bytes.readUInt16BE(10) !== 0 ||
    !["mntr", "scnr", "spac"].includes(bytes.toString("ascii", 12, 16)) ||
    bytes.toString("ascii", 16, 20) !== "RGB " ||
    bytes.toString("ascii", 20, 24) !== "XYZ " ||
    bytes.toString("ascii", 36, 40) !== "acsp" ||
    bytes.readUInt32BE(64) > 3 ||
    bytes.subarray(100, 128).some((value) => value !== 0)
  )
    fail();
  const count = bytes.readUInt32BE(128),
    tableEnd = 132 + count * 12;
  if (count < 9 || count > 32 || tableEnd > bytes.length) fail();
  const tags = new Set<string>(),
    ranges: { start: number; end: number }[] = [];
  const allowed: Record<string, readonly string[]> = {
    desc: ["mluc"],
    cprt: ["mluc"],
    rXYZ: ["XYZ "],
    gXYZ: ["XYZ "],
    bXYZ: ["XYZ "],
    wtpt: ["XYZ "],
    bkpt: ["XYZ "],
    lumi: ["XYZ "],
    rTRC: ["curv", "para"],
    gTRC: ["curv", "para"],
    bTRC: ["curv", "para"],
    chad: ["sf32"],
  };
  for (let index = 0; index < count; index++) {
    const entry = 132 + index * 12,
      tag = bytes.toString("ascii", entry, entry + 4),
      start = bytes.readUInt32BE(entry + 4),
      size = bytes.readUInt32BE(entry + 8),
      end = start + size;
    if (
      tags.has(tag) ||
      !allowed[tag] ||
      start % 4 ||
      start < tableEnd ||
      size < 8 ||
      end > bytes.length
    )
      fail();
    tags.add(tag);
    const body = bytes.subarray(start, end),
      kind = body.toString("ascii", 0, 4);
    if (!allowed[tag].includes(kind) || body.readUInt32BE(4) !== 0) fail();
    if (kind === "XYZ " && size !== 20) fail();
    if (kind === "sf32" && size !== 44) fail();
    if (kind === "curv") {
      if (size < 12) fail();
      const entries = body.readUInt32BE(8);
      if (
        entries > 4096 ||
        size !== 12 + entries * 2 ||
        (entries === 1 && body.readUInt16BE(12) === 0)
      )
        fail();
    } else if (kind === "para") {
      if (size < 16) fail();
      const fn = body.readUInt16BE(8),
        parameters = [1, 3, 4, 5, 7][fn];
      if (
        !parameters ||
        body.readUInt16BE(10) !== 0 ||
        size !== 12 + parameters * 4 ||
        body.readInt32BE(12) <= 0 ||
        (fn > 0 && body.readInt32BE(16) <= 0)
      )
        fail();
    } else if (kind === "mluc") {
      if (size < 16) fail();
      const records = body.readUInt32BE(8),
        textStart = 16 + records * 12;
      if (
        records < 1 ||
        records > 16 ||
        body.readUInt32BE(12) !== 12 ||
        textStart > size
      )
        fail();
      const textRanges: { start: number; end: number }[] = [];
      for (let record = 0; record < records; record++) {
        const at = 16 + record * 12,
          length = body.readUInt32BE(at + 4),
          offset = body.readUInt32BE(at + 8);
        if (
          length < 2 ||
          length > 2048 ||
          length % 2 ||
          offset % 2 ||
          offset < textStart ||
          offset + length > size
        )
          fail();
        const text = Buffer.from(body.subarray(offset, offset + length))
          .swap16()
          .toString("utf16le");
        if (
          /[\x00-\x1f\x7f-\x9f]/u.test(text) ||
          /<\s*(?:script|svg|html)|<\?xml|%PDF-|javascript:/i.test(text)
        )
          fail();
        textRanges.push({ start: offset, end: offset + length });
      }
      contiguous(textRanges, textStart, size, body, 1);
    }
    ranges.push({ start, end });
  }
  if (
    [
      "desc",
      "cprt",
      "rXYZ",
      "gXYZ",
      "bXYZ",
      "wtpt",
      "rTRC",
      "gTRC",
      "bTRC",
    ].some((tag) => !tags.has(tag))
  )
    fail();
  contiguous(ranges, tableEnd, bytes.length, bytes, 4);
}
function contiguous(
  ranges: { start: number; end: number }[],
  start: number,
  end: number,
  bytes: Buffer,
  alignment: number,
) {
  const unique = [
    ...new Map(
      ranges.map((range) => [`${range.start}:${range.end}`, range]),
    ).values(),
  ].sort((a, b) => a.start - b.start);
  let offset = start;
  for (const range of unique) {
    if (range.start !== offset) fail();
    offset = Math.ceil(range.end / alignment) * alignment;
    if (
      offset > end ||
      bytes.subarray(range.end, offset).some((value) => value !== 0)
    )
      fail();
  }
  if (offset !== end) fail();
}
function webp(bytes: Buffer) {
  if (bytes.length < 26 || bytes.readUInt32LE(4) !== bytes.length - 8) fail();
  let offset = 12,
    imageCount = 0,
    extendedFlags = 0,
    profile = false;
  while (offset < bytes.length) {
    if (offset + 8 > bytes.length) fail();
    const kind = bytes.toString("ascii", offset, offset + 4),
      size = bytes.readUInt32LE(offset + 4);
    const end = offset + 8 + size;
    if (
      end > bytes.length ||
      !["VP8 ", "VP8L", "VP8X", "ALPH", "ICCP"].includes(kind)
    )
      fail();
    if (kind === "VP8 ") {
      if (
        size < 10 ||
        bytes[offset + 8] & 1 ||
        bytes.toString("hex", offset + 11, offset + 14) !== "9d012a"
      )
        fail();
      dimensions(
        bytes.readUInt16LE(offset + 14) & 0x3fff,
        bytes.readUInt16LE(offset + 16) & 0x3fff,
      );
      imageCount++;
    } else if (kind === "VP8L") {
      if (size < 5 || bytes[offset + 8] !== 0x2f) fail();
      const bits = bytes.readUInt32LE(offset + 9);
      if (bits >>> 29) fail();
      dimensions((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
      imageCount++;
    } else if (kind === "VP8X") {
      if (
        offset !== 12 ||
        size !== 10 ||
        bytes[offset + 8] & ~0x30 ||
        bytes.readUIntLE(offset + 9, 3)
      )
        fail();
      extendedFlags = bytes[offset + 8];
      dimensions(
        bytes.readUIntLE(offset + 12, 3) + 1,
        bytes.readUIntLE(offset + 15, 3) + 1,
      );
    } else if (kind === "ICCP") {
      if (profile || imageCount || offset !== 30 || !(extendedFlags & 0x20))
        fail();
      icc(bytes.subarray(offset + 8, end));
      profile = true;
    } else if (size < 2 || bytes[offset + 8] & 0xc0) fail();
    if (size % 2 && bytes[end] !== 0) fail();
    offset = end + (size % 2);
  }
  if (
    offset !== bytes.length ||
    imageCount !== 1 ||
    profile !== Boolean(extendedFlags & 0x20)
  )
    fail();
}
function pdf(bytes: Buffer) {
  const text = bytes.toString("latin1");
  if (!/^%PDF-1\.[0-7][\r\n]/.test(text) || !/%%EOF\s*$/.test(text)) fail();
  // Conservative PDF subset: classic xref, no encryption, object streams, encoded
  // streams, interactive features or embedded assets. Names are decoded before
  // screening, including /Java#53cript. This is not a malware scanner.
  // PDF whitespace includes NUL, which JavaScript's \s does not include.
  const names = [...text.matchAll(/\/([^\x00\t\n\f\r <>{}()[\]\/%,]+)/g)].map(
    (m) =>
      m[1].replace(/#([a-f\d]{2})/gi, (_, hex: string) =>
        String.fromCharCode(parseInt(hex, 16)),
      ),
  );
  const denied = new Set([
    "Encrypt",
    "Filter",
    "ObjStm",
    "XRef",
    "JavaScript",
    "JS",
    "AA",
    "OpenAction",
    "Launch",
    "URI",
    "Action",
    "EmbeddedFile",
    "EmbeddedFiles",
    "Filespec",
    "RichMedia",
    "AcroForm",
    "XFA",
    "SubmitForm",
    "ImportData",
    "GoToR",
    "GoToE",
    "Sound",
    "Movie",
    "3D",
    "Rendition",
  ]);
  if (
    names.some((name) => denied.has(name)) ||
    !names.includes("Catalog") ||
    !names.includes("Pages") ||
    !names.includes("Page")
  )
    fail();
  const end = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(text);
  if (!end) return fail();
  const xref = Number(end[1]);
  if (
    !Number.isSafeInteger(xref) ||
    text.slice(xref, xref + 4) !== "xref" ||
    !/trailer\s*<<[\s\S]*\/Root\s+\d+\s+\d+\s+R/.test(text.slice(xref))
  )
    fail();
  const objects = [...text.matchAll(/(?:^|[\r\n])(\d+)\s+(\d+)\s+obj\b/g)];
  if (
    !objects.length ||
    objects.length > 10000 ||
    new Set(objects.map((o) => `${o[1]}:${o[2]}`)).size !== objects.length
  )
    fail();
  for (const object of objects) {
    const start = (object.index ?? 0) + object[0].length,
      finish = text.indexOf("endobj", start);
    if (
      finish < 0 ||
      finish >= xref ||
      /\bobj\b/.test(text.slice(start, finish))
    )
      fail();
    const body = text.slice(start, finish),
      stream = /\bstream\r?\n/.exec(body);
    if (stream) {
      const length = /\/Length\s+(\d+)\s*(?:\/|>>)/.exec(
        body.slice(0, stream.index),
      );
      if (!length) return fail();
      const dataStart = stream.index + stream[0].length,
        dataEnd = dataStart + Number(length[1]);
      if (!/^\r?\nendstream\s*$/.test(body.slice(dataEnd))) fail();
    }
  }
  if (/<\s*(?:script|svg|html)|javascript:/i.test(text)) fail();
}
export function validateReceipt(bytes: Uint8Array): ValidatedReceipt {
  if (bytes.byteLength < 1 || bytes.byteLength > receiptByteLimit) fail();
  const body = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let mime: ReceiptMime, extension: string;
  if (body.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") {
    png(body);
    mime = "image/png";
    extension = "png";
  } else if (body[0] === 0xff && body[1] === 0xd8) {
    jpeg(body);
    mime = "image/jpeg";
    extension = "jpg";
  } else if (
    body.toString("ascii", 0, 4) === "RIFF" &&
    body.toString("ascii", 8, 12) === "WEBP"
  ) {
    webp(body);
    mime = "image/webp";
    extension = "webp";
  } else if (body.toString("ascii", 0, 5) === "%PDF-") {
    pdf(body);
    mime = "application/pdf";
    extension = "pdf";
  } else return fail();
  return {
    mime,
    size: bytes.byteLength,
    digest: createHash("sha256").update(body).digest("hex"),
    extension,
  };
}
