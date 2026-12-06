/* Generates PWA icons as PNGs with zero dependencies (node zlib only). */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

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
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size, pixelFn) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  let o = 0;
  for (let y = 0; y < size; y++) {
    raw[o++] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelFn(x, y, size);
      raw[o++] = r; raw[o++] = g; raw[o++] = b; raw[o++] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function bg(x, y, s, inset) {
  // dark navy -> indigo diagonal gradient, rounded corners
  const t = (x + y) / (2 * s);
  const pad = inset * s;
  const r = s - pad;
  const dx = Math.max(pad + r - x, x - (s - pad - r), 0);
  const dy = Math.max(pad + r - y, y - (s - pad - r), 0);
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > r) return null;
  return [Math.round(11 + 40 * t), Math.round(18 + 30 * t), Math.round(32 + 70 * t), 255];
}

function icon(s, maskable) {
  const inset = maskable ? 0.12 : 0.06;
  return png(s, (x, y) => {
    const b = bg(x, y, s, inset);
    if (!b) return [0, 0, 0, 0];
    // draw a white "spark" (four-point star) centered
    const cx = s / 2, cy = s / 2, R = s * (maskable ? 0.24 : 0.32);
    const ax = Math.abs(x - cx), ay = Math.abs(y - cy);
    const m = ax + ay;
    const inside = m < R && (ax < R * 0.18 || ay < R * 0.18 || m < R * 0.45);
    if (inside) return [255, 255, 255, 255];
    return b;
  });
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', icon(192, false));
writeFileSync('public/icons/icon-512.png', icon(512, false));
writeFileSync('public/icons/icon-maskable-512.png', icon(512, true));
console.log('icons generated');
