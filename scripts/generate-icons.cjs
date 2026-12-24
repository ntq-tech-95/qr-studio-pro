/**
 * Generates high-resolution PNG (256x256) and multi-size Windows ICO (16, 32, 48, 64, 128, 256)
 * for QR Studio Pro (NTQ TECH) using pure Node.js (zero external native dependencies).
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function signedDistRoundedRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  const out = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return out + inside - r;
}

function renderIconRGBA(size) {
  const buf = Buffer.alloc(size * size * 4);
  const s = size;

  const setBlend = (x, y, r, g, b, alpha) => {
    if (alpha <= 0) return;
    const idx = (y * s + x) * 4;
    const a = clamp(alpha, 0, 1);
    const dstA = buf[idx + 3] / 255;
    const outA = a + dstA * (1 - a);
    if (outA <= 0) return;
    buf[idx] = Math.round((r * a + buf[idx] * dstA * (1 - a)) / outA);
    buf[idx + 1] = Math.round((g * a + buf[idx + 1] * dstA * (1 - a)) / outA);
    buf[idx + 2] = Math.round((b * a + buf[idx + 2] * dstA * (1 - a)) / outA);
    buf[idx + 3] = Math.round(outA * 255);
  };

  // Helper in normalized [0..1] coordinates with 2x2 supersampling for crisp edges
  const samplePixel = (nx, ny) => {
    // Background rounded squircle
    const bgD = signedDistRoundedRect(nx, ny, 0.5, 0.5, 0.47, 0.47, 0.21);
    if (bgD > 0) return [0, 0, 0, 0];

    // Indigo (#4f46e5) -> Sky (#0ea5e9) diagonal gradient
    const t = clamp((nx + ny) * 0.5, 0, 1);
    let r = Math.round(79 + (14 - 79) * t);
    let g = Math.round(70 + (165 - 70) * t);
    let b = Math.round(229 + (233 - 229) * t);

    // Subtle inner highlight ring
    if (bgD > -0.025) {
      r = Math.min(255, r + 24);
      g = Math.min(255, g + 24);
      b = Math.min(255, b + 24);
    }

    // Check QR Finder Eyes (top-left, top-right, bottom-left)
    const eyes = [
      [0.31, 0.31],
      [0.69, 0.31],
      [0.31, 0.69],
    ];
    let isWhite = false;
    for (const [ex, ey] of eyes) {
      const outer = signedDistRoundedRect(nx, ny, ex, ey, 0.145, 0.145, 0.045);
      const hole = signedDistRoundedRect(nx, ny, ex, ey, 0.095, 0.095, 0.028);
      const core = signedDistRoundedRect(nx, ny, ex, ey, 0.052, 0.052, 0.018);
      if ((outer <= 0 && hole > 0) || core <= 0) {
        isWhite = true;
        break;
      }
    }

    // Bottom-right QR stylized dots + accent sparkle
    const dots = [
      [0.615, 0.615, 0.055],
      [0.765, 0.615, 0.055],
      [0.615, 0.765, 0.055],
      [0.765, 0.765, 0.055],
    ];
    for (const [dx, dy, rad] of dots) {
      if (signedDistRoundedRect(nx, ny, dx, dy, rad, rad, 0.024) <= 0) {
        isWhite = true;
        break;
      }
    }

    // Center diamond accent
    if (Math.abs(nx - 0.5) + Math.abs(ny - 0.5) <= 0.055) {
      return [255, 255, 255, 235];
    }

    if (isWhite) {
      return [255, 255, 255, 255];
    }
    return [r, g, b, 255];
  };

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      let rr = 0, gg = 0, bb = 0, aa = 0;
      const offsets = [0.25, 0.75];
      for (const oy of offsets) {
        for (const ox of offsets) {
          const [cr, cg, cb, ca] = samplePixel((x + ox) / s, (y + oy) / s);
          rr += cr * (ca / 255);
          gg += cg * (ca / 255);
          bb += cb * (ca / 255);
          aa += ca;
        }
      }
      const avgA = aa / 4;
      if (avgA > 0) {
        const norm = avgA / 255;
        setBlend(x, y, rr / (4 * norm), gg / (4 * norm), bb / (4 * norm), norm);
      }
    }
  }
  return buf;
}

function buildICO(pngEntries) {
  const count = pngEntries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;
  for (const { size, png } of pngEntries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngEntries.map((e) => e.png)]);
}

const outDir = path.join(__dirname, '..', 'build');
const publicIconsDir = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(publicIconsDir, { recursive: true });

const sizes = [16, 32, 48, 64, 128, 256];
const entries = sizes.map((size) => {
  const rgba = renderIconRGBA(size);
  return { size, png: encodePNG(size, size, rgba) };
});

// Save 256x256 PNG
const png256 = entries.find((e) => e.size === 256).png;
fs.writeFileSync(path.join(outDir, 'icon.png'), png256);

// Save multi-resolution Windows ICO
const ico = buildICO(entries);
fs.writeFileSync(path.join(outDir, 'icon.ico'), ico);

// Save PWA standalone icons (180 Apple Touch, 192 & 512 Android/Chrome/Edge WebAPK)
const pwaSpecs = [
  { size: 180, name: 'apple-touch-icon.png' },
  { size: 192, name: 'icon-192.png' },
  { size: 512, name: 'icon-512.png' },
];
for (const spec of pwaSpecs) {
  const png = encodePNG(spec.size, spec.size, renderIconRGBA(spec.size));
  fs.writeFileSync(path.join(publicIconsDir, spec.name), png);
}

console.log(
  `Generated build/icon.png (${png256.length}B), build/icon.ico (${ico.length}B), and public/icons/ (180, 192, 512)`
);
