import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

// Actual encoder output, not signature-only pseudo-images. The owned browser
// process is closed before these in-memory fictional byte fixtures are returned.
export async function receiptFiles() {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage();
    const encoded = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 3;
      canvas.height = 2;
      const context = canvas.getContext("2d");
      if (!context) throw Error("Canvas unavailable");
      context.fillStyle = "#356b79";
      context.fillRect(0, 0, 3, 2);
      return ["image/png", "image/jpeg", "image/webp"].map((mime) => ({
        mime,
        url: canvas.toDataURL(mime, 0.8),
      }));
    });
    return [
      ...encoded.map(({ mime, url }) => {
        assert(
          url.startsWith(`data:${mime};base64,`),
          "installed browser supports requested receipt encoder",
        );
        return {
          mime,
          name: `fictional-receipt.${mime === "image/jpeg" ? "jpg" : mime.split("/")[1]}`,
          bytes: Buffer.from(url.split(",")[1], "base64"),
        };
      }),
      {
        mime: "application/pdf",
        name: "fictional-receipt.pdf",
        bytes: receiptPdf(),
      },
    ];
  } finally {
    await browser.close();
  }
}
export function receiptPdf(padding = 0) {
  assert(
    Number.isSafeInteger(padding) && padding >= 0 && padding <= 6 * 1024 * 1024,
  );
  const stream =
    "BT /F1 12 Tf 20 20 Td (Fictional local receipt only) Tj ET" +
    " ".repeat(padding);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 80] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let text = "%PDF-1.4\n",
    offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(text));
    text += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const start = Buffer.byteLength(text);
  text +=
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
    offsets
      .slice(1)
      .map((n) => `${String(n).padStart(10, "0")} 00000 n \n`)
      .join("") +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(text, "ascii");
}
export function receiptPdfAtSize(size) {
  let padding = size - receiptPdf().length;
  for (let i = 0; i < 8; i++) {
    const bytes = receiptPdf(padding);
    if (bytes.length === size) return bytes;
    padding += size - bytes.length;
  }
  throw Error("Fictional PDF exact-size construction failed");
}
