// Original Rigby cookie-blues atlas. Pixel poses are drawn here, then packed
// lossless. Not a likeness of any Sesame Street or Popeye character.
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const S = 64;
const CELL = 384;
const COLS = 4;
const ORANGE = [
  [248, 196, 120],
  [232, 132, 48],
  [184, 84, 28],
  [120, 48, 16],
];
const BLUE = [
  [166, 198, 255],
  [72, 122, 240],
  [36, 78, 204],
  [16, 40, 128],
];
const CREAM = [
  [255, 236, 214],
  [244, 206, 168],
  [214, 164, 116],
];
const INK = [28, 16, 12, 255];
const WHITE = [255, 248, 240, 255];
const NOSE = [92, 42, 36, 255];
const SHADE = [16, 18, 24, 255];
const LENS = [36, 52, 78, 255];
const SHINE = [214, 226, 242, 255];
const COOKIE = [232, 184, 112, 255];
const CHIP = [92, 48, 24, 255];
const CRUMB = [214, 156, 84, 255];

const poses = [
  { name: 'eat', scale: 0.74, blue: 0, shades: 0, cookie: 1 },
  { name: 'bite', scale: 0.76, blue: 0, shades: 0, cookie: 0.55, bite: 1, crumbs: 1 },
  { name: 'swell', scale: 0.9, blue: 0.38, shades: 0, muscle: 0.45, cookie: 0.15 },
  { name: 'snap', scale: 1, blue: 0.72, shades: 0.45, muscle: 0.75 },
  { name: 'beast', scale: 1.05, blue: 1, shades: 1, muscle: 1 },
  { name: 'toprock-l', scale: 1.05, blue: 1, shades: 1, muscle: 1, lean: -1, cross: -1 },
  { name: 'footwork', scale: 1.02, blue: 1, shades: 1, muscle: 1, low: 1, kick: 1 },
  { name: 'turtle', scale: 1, blue: 1, shades: 1, muscle: 1, turtle: 1 },
  { name: 'freeze', scale: 1.05, blue: 1, shades: 1, muscle: 1, freeze: 1 },
  { name: 'flex', scale: 1.08, blue: 1, shades: 1, muscle: 1, flex: 1 },
  { name: 'spaz-a', scale: 1.05, blue: 1, shades: 1, muscle: 1, spaz: -1, crumbs: 2, mouth: 1 },
  { name: 'spaz-b', scale: 1.05, blue: 1, shades: 1, muscle: 1, spaz: 1, crumbs: 2, mouth: 1 },
  { name: 'cool', scale: 1.04, blue: 1, shades: 1, muscle: 0.85, cool: 1 },
  { name: 'toprock-r', scale: 1.05, blue: 1, shades: 1, muscle: 1, lean: 1, cross: 1 },
  { name: 'deflate', scale: 0.84, blue: 0.22, shades: 0.15, muscle: 0.1, falling: 1 },
  { name: 'orange', scale: 0.74, blue: 0, shades: 0 },
];

function hash(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function mix(a, b, t) {
  return a.map((channel, i) => Math.round(channel + (b[i] - channel) * t));
}
function rgba(rgb, alpha = 255) {
  return [rgb[0], rgb[1], rgb[2], alpha];
}
function empty() {
  return new Uint8Array(S * S * 4);
}
function put(buf, x, y, color) {
  const px = Math.round(x);
  const py = Math.round(y);
  if (px < 1 || py < 1 || px >= S - 1 || py >= S - 1 || color[3] === 0) return;
  const i = (py * S + px) * 4;
  buf[i] = color[0];
  buf[i + 1] = color[1];
  buf[i + 2] = color[2];
  buf[i + 3] = color[3];
}
function ellipse(buf, cx, cy, rx, ry, colorAt, rot = 0) {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const reach = Math.ceil(Math.max(rx, ry) + 2);
  for (let y = Math.floor(cy - reach); y <= cy + reach; y++) {
    for (let x = Math.floor(cx - reach); x <= cx + reach; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const lx = dx * cos + dy * sin;
      const ly = -dx * sin + dy * cos;
      const d = (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry);
      if (d <= 1) put(buf, x, y, colorAt(x, y, d, lx, ly));
    }
  }
}
function fur(pose, x, y, d) {
  const pal = pose.blue > hash(x, y) ? BLUE : ORANGE;
  const band = d > 0.72 ? 3 : d > 0.42 ? 2 : hash(x, y) > 0.62 ? 0 : 1;
  return rgba(pal[band]);
}
function cream(x, y, d) {
  const band = d > 0.7 ? 2 : d > 0.35 ? 1 : 0;
  return rgba(CREAM[band]);
}
function drawDog(pose) {
  const buf = empty();
  const s = pose.scale;
  if (pose.turtle) {
    drawTurtle(buf, pose, s);
    outline(buf);
    return buf;
  }
  const lean = (pose.lean ?? 0) * 3 + (pose.spaz ?? 0) * 2;
  const low = pose.low ? 5 : pose.freeze ? -8 : 0;
  const cx = 32 + lean;
  const bodyY = 40 + low + (pose.spaz ? -1 : 0);
  const headY = bodyY - 16 * s;
  const rot = pose.turtle ? -1.15 : pose.freeze ? -0.35 : (pose.lean ?? 0) * -0.08;
  const bodyRx = 15 * s;
  const bodyRy = (pose.turtle ? 11 : 12) * s;
  if (!pose.turtle) {
    ellipse(buf, cx - 16 * s, bodyY - 2, 7 * s, 5 * s, (x, y, d) => fur(pose, x, y, d), 0.8);
  }
  ellipse(buf, cx, bodyY, bodyRx, bodyRy, (x, y, d) => fur(pose, x, y, d), rot);
  if (pose.muscle) {
    ellipse(
      buf,
      cx - 8 * s,
      bodyY - 6 * s,
      6 * s * pose.muscle,
      5 * s * pose.muscle,
      () => rgba(pose.blue > 0.5 ? BLUE[0] : ORANGE[0]),
      rot,
    );
    ellipse(
      buf,
      cx + 7 * s,
      bodyY - 4 * s,
      5.5 * s * pose.muscle,
      4.5 * s * pose.muscle,
      () => rgba(pose.blue > 0.5 ? BLUE[1] : ORANGE[1]),
      rot,
    );
  }
  const kick = pose.kick ? 8 : pose.freeze ? -4 : 0;
  const hind = [
    [cx - 8 * s, bodyY + 6 * s, pose.turtle ? -8 : 0],
    [cx + 4 * s, bodyY + 7 * s, kick],
  ];
  for (const [x, y, extra] of hind) {
    ellipse(buf, x + extra, y, 4 * s, pose.turtle ? 7 * s : 5 * s, (px, py, d) => fur(pose, px, py, d), pose.turtle ? -0.6 : 0.2);
  }
  const front = pose.flex
    ? [
        [cx - 10 * s, bodyY - 14 * s],
        [cx + 8 * s, bodyY - 16 * s],
      ]
    : pose.freeze
      ? [
          [cx - 2 * s, bodyY + 12 * s],
          [cx + 10 * s, bodyY - 8 * s],
        ]
      : pose.cross
        ? [
            [cx + pose.cross * 2, bodyY + 8 * s],
            [cx + pose.cross * 7, bodyY + 5 * s],
          ]
        : [
            [cx - 9 * s, bodyY + 7 * s],
            [cx + 6 * s, bodyY + 8 * s],
          ];
  for (const [x, y] of front) {
    ellipse(buf, x, y, 3.4 * s, pose.flex ? 6 * s : 5 * s, (px, py, d) => fur(pose, px, py, d), pose.flex ? -0.9 : 0.15);
    if (pose.flex) ellipse(buf, x, y + 2 * s, 4.2 * s, 3.2 * s, () => rgba(BLUE[0]));
  }
  ellipse(buf, cx + 1, headY, 12 * s, 11 * s, (x, y, d) => fur(pose, x, y, d));
  ellipse(buf, cx - 12 * s, headY - 2 * s, 5 * s, 9 * s, (x, y, d) => fur(pose, x, y, d), 0.7);
  ellipse(buf, cx + 8 * s, headY - 6 * s, 4.5 * s, 8 * s, (x, y, d) => fur(pose, x, y, d), -0.5);
  const muzX = cx + 6 * s;
  const muzY = headY + 4 * s;
  ellipse(buf, muzX, muzY, 7 * s, 5.5 * s, (x, y, d) => cream(x, y, d));
  if (pose.mouth) {
    ellipse(buf, muzX + 1, muzY + 2 * s, 3 * s, 2.2 * s, () => INK);
    ellipse(buf, muzX + 1, muzY + 1.2 * s, 2 * s, 1 * s, () => rgba(CREAM[0]));
  }
  put(buf, muzX + 3 * s, muzY - 0.5 * s, NOSE);
  put(buf, muzX + 4 * s, muzY - 0.5 * s, NOSE);
  put(buf, muzX + 3.5 * s, muzY, NOSE);
  if (!pose.shades) {
    for (const ex of [cx - 2 * s, cx + 5 * s]) {
      ellipse(buf, ex, headY - 1, 2.1 * s, 2.4 * s, () => WHITE);
      ellipse(buf, ex + 0.4, headY - 0.6, 1.15 * s, 1.4 * s, () => INK);
      put(buf, ex - 0.4, headY - 1.4, WHITE);
    }
  }
  if (pose.cookie) {
    const ck = pose.cookie;
    ellipse(buf, muzX + 4, muzY + 3 * s, 5 * ck + 2, 4 * ck + 1.5, () => COOKIE);
    put(buf, muzX + 3, muzY + 2 * s, CHIP);
    put(buf, muzX + 6, muzY + 4 * s, CHIP);
    put(buf, muzX + 2, muzY + 4.5 * s, CHIP);
  }
  if (pose.crumbs) {
    const specks = [
      [cx + 16, headY + 8],
      [cx + 20, headY + 2],
      [cx - 14, headY + 4],
      [cx + 8, bodyY - 18],
      [cx - 18, bodyY - 8],
    ];
    for (let i = 0; i < specks.length; i++) put(buf, specks[i][0], specks[i][1], i % 2 ? CRUMB : CHIP);
  }
  if (pose.shades) {
    const drop = pose.falling ? 8 : pose.shades < 1 ? 2 : 0;
    const slide = pose.shades < 1 ? 4 : 0;
    const y = headY - 1 + drop;
    ellipse(buf, cx - 2 + slide, y, 6.5 * s, 3.3 * s, () => SHADE, -0.15);
    if (pose.shades > 0.4) ellipse(buf, cx + 7, y, 6.2 * s, 3.2 * s, () => SHADE, 0.12);
    for (let x = cx - 7; x < cx + 12; x++) put(buf, x + slide * 0.3, y - 2.4 * s, SHADE);
    put(buf, cx - 5 + slide, y - 3.1 * s, SHINE);
    put(buf, cx - 4 + slide, y - 3.1 * s, SHINE);
    put(buf, cx + 5, y - 3 * s, SHINE);
    ellipse(buf, cx - 3 + slide, y + 0.2, 3 * s, 1.5 * s, () => LENS);
    if (pose.shades > 0.4) ellipse(buf, cx + 6.5, y + 0.2, 2.8 * s, 1.4 * s, () => LENS);
  }
  outline(buf);
  return buf;
}
function drawTurtle(buf, pose, s) {
  const cx = 34;
  const cy = 36;
  ellipse(buf, cx, cy, 16 * s, 10 * s, (x, y, d) => fur(pose, x, y, d), -1.05);
  ellipse(buf, cx - 12 * s, cy + 8 * s, 10 * s, 9 * s, (x, y, d) => fur(pose, x, y, d), -0.4);
  ellipse(buf, cx - 18 * s, cy + 4, 4 * s, 8 * s, (x, y, d) => fur(pose, x, y, d), 0.8);
  ellipse(buf, cx - 8 * s, cy + 14 * s, 6 * s, 4 * s, (x, y, d) => cream(x, y, d));
  for (const [x, y, rot] of [
    [cx + 2, cy - 12 * s, -0.4],
    [cx + 12 * s, cy - 6 * s, 0.5],
    [cx + 8 * s, cy + 8 * s, 1.2],
    [cx - 2, cy + 12 * s, 2.2],
  ]) {
    ellipse(buf, x, y, 3.2 * s, 7 * s, (px, py, d) => fur(pose, px, py, d), rot);
  }
  ellipse(buf, cx - 14 * s, cy + 12 * s, 6 * s, 2.8 * s, () => SHADE, -0.2);
  put(buf, cx - 18 * s, cy + 10 * s, SHINE);
  put(buf, cx - 12 * s, cy + 11 * s, SHINE);
  put(buf, cx - 8 * s, cy + 16 * s, NOSE);
}
function outline(buf) {
  const copy = buf.slice();
  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const i = (y * S + x) * 4;
      if (copy[i + 3] !== 0) continue;
      let touch = false;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const j = ((y + dy) * S + (x + dx)) * 4;
        if (copy[j + 3]) touch = true;
      }
      if (touch) {
        buf[i] = 42;
        buf[i + 1] = 24;
        buf[i + 2] = 16;
        buf[i + 3] = 255;
      }
    }
  }
}
function isBlueFur(r, g, b, a) {
  if (!a) return false;
  return b > r + 20 && b > g && b > 90;
}

const frames = poses.map((pose) => drawDog(pose));
const atlas = Buffer.alloc(COLS * CELL * COLS * CELL * 4);
const mask = Buffer.alloc(atlas.length);
for (let index = 0; index < frames.length; index++) {
  const scaled = await sharp(Buffer.from(frames[index]), {
    raw: { width: S, height: S, channels: 4 },
  })
    .resize(CELL, CELL, { kernel: 'nearest' })
    .raw()
    .toBuffer();
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const src = (y * CELL + x) * 4;
      const dx = col * CELL + x;
      const dy = row * CELL + y;
      const dest = (dy * COLS * CELL + dx) * 4;
      atlas[dest] = scaled[src];
      atlas[dest + 1] = scaled[src + 1];
      atlas[dest + 2] = scaled[src + 2];
      atlas[dest + 3] = scaled[src + 3];
      if (isBlueFur(scaled[src], scaled[src + 1], scaled[src + 2], scaled[src + 3])) {
        mask[dest] = 255;
        mask[dest + 1] = 255;
        mask[dest + 2] = 255;
        mask[dest + 3] = 255;
      }
    }
  }
}
const side = COLS * CELL;
const outDir = path.resolve('public/assets/rigby');
const atlasPath = path.join(outDir, 'cookie-blues-v1.webp');
const maskPath = path.join(outDir, 'cookie-blues-mask-v1.webp');
await sharp(atlas, { raw: { width: side, height: side, channels: 4 } })
  .webp({ lossless: true, effort: 6 })
  .toFile(atlasPath);
await sharp(mask, { raw: { width: side, height: side, channels: 4 } })
  .webp({ lossless: true, effort: 6, alphaQuality: 100 })
  .toFile(maskPath);
const previewDir = '/opt/cursor/artifacts';
await mkdir(previewDir, { recursive: true });
await sharp(atlasPath).resize(768, 768, { kernel: 'nearest' }).png().toFile(path.join(previewDir, 'rigby-cookie-blues-atlas.png'));
await sharp(maskPath).resize(768, 768, { kernel: 'nearest' }).png().toFile(path.join(previewDir, 'rigby-cookie-blues-mask.png'));
const atlasBytes = await readFile(atlasPath);
const maskBytes = await readFile(maskPath);
console.log(
  JSON.stringify(
    {
      frames: poses.map((pose) => pose.name),
      cell: CELL,
      atlas: { bytes: atlasBytes.length, sha256: createHash('sha256').update(atlasBytes).digest('hex') },
      mask: { bytes: maskBytes.length, sha256: createHash('sha256').update(maskBytes).digest('hex') },
      total: atlasBytes.length + maskBytes.length,
    },
    null,
    2,
  ),
);
