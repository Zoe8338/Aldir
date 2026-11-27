// Generates the PWA icons: a rounded ALDI-blue square with a white "A"
// drawn as pixel rectangles (no font rendering needed). Idempotent — run via
// `npm run icons` when rebranding.
//   node scripts/gen-icons.mjs
import fs from "node:fs";
import zlib from "node:zlib";

function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size, painter) {
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = painter(x, y, size);
      const i = (y * size + x) * 4;
      px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a;
    }
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ALDI blue background, rounded corners; white "A" = two diagonal strokes + crossbar
const BG = [0x00, 0x45, 0x7c, 255];
const FG = [255, 255, 255, 255];

function icon(x, y, s) {
  const rad = s * 0.18;
  const dx = Math.min(x, s - 1 - x);
  const dy = Math.min(y, s - 1 - y);
  if (dx < rad && dy < rad) {
    const cx = rad - dx;
    const cy = rad - dy;
    if (cx * cx + cy * cy > rad * rad) return [0, 0, 0, 0];
  }
  const t = s * 0.14;
  const y0 = s * 0.2;
  const y1 = s * 0.8;
  const x0 = s * 0.28;
  const x1 = s * 0.72;
  const yc = s * 0.58;
  // diagonal strokes: left leg (x0..center) and right leg (center..x1)
  const halfSpan = (x1 - x0) / 2;
  const center = (x0 + x1) / 2;
  if (y >= y0 && y <= y1) {
    const progress = (y - y0) / (y1 - y0);
    const lx = x0 + progress * halfSpan;
    const rx = x1 - progress * halfSpan;
    if (x >= lx && x <= lx + t) return FG;
    if (x >= rx - t && x <= rx) return FG;
  }
  if (y >= yc && y <= yc + t * 0.8 && x >= x0 + t * 0.6 && x <= x1 - t * 0.6) return FG;
  return BG;
}

fs.mkdirSync("public", { recursive: true });
for (const size of [192, 512, 180]) {
  fs.writeFileSync(`public/icon-${size}.png`, png(size, icon));
  console.log(`public/icon-${size}.png written`);
}
