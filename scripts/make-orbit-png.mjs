import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "public", "assets", "orbit-field.png");
const width = 1200;
const height = 680;
const raw = Buffer.alloc((width * 4 + 1) * height);

const stars = [
  [94, 82, 2.4], [180, 138, 1.5], [318, 62, 1.8], [448, 176, 2.8],
  [556, 96, 1.2], [708, 142, 2.2], [820, 52, 1.4], [1010, 128, 2.5],
  [1112, 240, 1.7], [248, 344, 2.2], [626, 308, 1.8], [912, 398, 2.6],
  [1088, 522, 1.4], [132, 570, 2.0], [450, 548, 1.6], [744, 586, 2.3]
];

for (let y = 0; y < height; y += 1) {
  const row = y * (width * 4 + 1);
  raw[row] = 0;
  for (let x = 0; x < width; x += 1) {
    const nx = x / width;
    const ny = y / height;
    const orbital = Math.abs(Math.sin((nx * 2.8 + ny * 1.7) * Math.PI));
    const band = Math.max(0, 1 - Math.abs(y - height * (0.54 + Math.sin(nx * 4.6) * 0.05)) / 128);
    const glowA = radial(nx, ny, 0.28, 0.36, 0.42);
    const glowB = radial(nx, ny, 0.78, 0.22, 0.32);
    const glowC = radial(nx, ny, 0.62, 0.74, 0.48);
    let r = 10 + 34 * glowA + 52 * band + 18 * orbital * band;
    let g = 16 + 74 * glowB + 42 * band + 26 * glowC;
    let b = 22 + 70 * glowA + 28 * glowB + 14 * band;
    for (const [sx, sy, size] of stars) {
      const d = Math.hypot(x - sx, y - sy);
      const star = Math.max(0, 1 - d / (size * 2.5));
      r += star * 150;
      g += star * 148;
      b += star * 118;
    }
    const noise = ((x * 13 + y * 17 + (x ^ y)) % 23) - 11;
    const index = row + 1 + x * 4;
    raw[index] = clamp(r + noise);
    raw[index + 1] = clamp(g + noise);
    raw[index + 2] = clamp(b + noise);
    raw[index + 3] = 255;
  }
}

await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, encodePng(width, height, raw));
console.log(`Wrote ${output}`);

function radial(x, y, cx, cy, radius) {
  return Math.max(0, 1 - Math.hypot(x - cx, y - cy) / radius) ** 2;
}

function clamp(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function encodePng(w, h, data) {
  const chunks = [
    chunk("IHDR", Buffer.concat([
      u32(w), u32(h), Buffer.from([8, 6, 0, 0, 0])
    ])),
    chunk("IDAT", zlib.deflateSync(data)),
    chunk("IEND", Buffer.alloc(0))
  ];
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ...chunks]);
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const crc = crc32(Buffer.concat([name, data]));
  return Buffer.concat([u32(data.length), name, data, u32(crc)]);
}

function u32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(value >>> 0);
  return buffer;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

