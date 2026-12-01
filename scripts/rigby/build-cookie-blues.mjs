// Rigby cookie-blues atlas: 32 poses, 8 columns x 4 rows of 384px cells.
// Every pose is built from Rigby's own painted 64px sprite (tricks-v1.webp):
// recolored blue, swelled into a V-taper, given arms and shades, and posed by
// rotating body and legs at source size. Nearest-neighbor keeps it pixel art.
// Run from the repo root: node scripts/rigby/build-cookie-blues.mjs
import sharp from 'sharp';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const SRC = 64;
const W = 128; // working canvas; leaves room to rotate without clipping
const O = 32; // where the 64px sprite sits on the working canvas
const CELL = 384;
const COLS = 8;
const ROWS = 4;
const dir = path.resolve('public/assets/rigby');

// Reference points on the source frames (64px space).
const BASE = {
  U: { cell: 4, eye: [38, 14], mouth: [45, 21], hip: [33, 40], front: 42, back: 26, shoulderY: 28 },
  S: { cell: 0, eye: [47, 27], mouth: [53, 34], hip: [36, 50], front: 50, back: 32, shoulderY: 40 },
};

const NAVY = [16, 22, 58, 255];
const BLUES = [
  [28, 62, 160, 255],
  [44, 104, 222, 255],
  [110, 168, 252, 255],
];
const SHADE = [12, 14, 20, 255];
const GLOSS = [150, 190, 235, 255];
const COOKIE = [214, 150, 70, 255];
const COOKIE_DARK = [150, 92, 36, 255];
const CHIP = [70, 36, 16, 255];
const WHITE = [255, 252, 246, 255];

const sheet = await sharp(path.join(dir, 'tricks-v1.webp')).ensureAlpha().raw().toBuffer();

function layer() {
  return { px: new Uint8ClampedArray(W * W * 4), fur: new Uint8Array(W * W) };
}
function at(x, y) {
  return x >= 0 && y >= 0 && x < W && y < W ? y * W + x : -1;
}
function put(l, x, y, c, fur = false) {
  const i = at(Math.round(x), Math.round(y));
  if (i < 0) return;
  l.px.set(c, i * 4);
  l.fur[i] = fur ? 1 : 0;
}
function alpha(l, i) {
  return i < 0 ? 0 : l.px[i * 4 + 3];
}
function over(dst, src) {
  for (let i = 0; i < W * W; i++) {
    if (src.px[i * 4 + 3] < 128) continue;
    dst.px.set(src.px.subarray(i * 4, i * 4 + 4), i * 4);
    dst.fur[i] = src.fur[i];
  }
  return dst;
}

// Load a source frame and recolor its orange fur toward blue by `blue` (0..1).
// The cream muzzle and pink tongue stay as painted. Mid-transformation frames
// turn blue in bursting patches instead of a muddy blend.
function base(key, blue) {
  const l = layer();
  const { cell } = BASE[key];
  const cx = (cell % 4) * SRC;
  const cy = Math.floor(cell / 4) * SRC;
  for (let y = 0; y < SRC; y++) {
    for (let x = 0; x < SRC; x++) {
      const s = ((cy + y) * 256 + cx + x) * 4;
      const [r, g, b, a] = sheet.subarray(s, s + 4);
      if (a < 128) continue;
      const cream = r - b < 110 && r + g + b > 480;
      const pink = r > 200 && b > 110 && g < 150;
      const muzzle = cream && y < BASE[key].shoulderY - 4;
      const keep = muzzle || pink || hash(x >> 3, y >> 3, 9) * 0.7 + hash(x, y, 9) * 0.3 >= blue;
      const c = keep ? [r, g, b] : [b * 0.85, g * 0.95 + 10, Math.min(255, r * 1.08)];
      put(l, O + x, O + y, [...c, 255], !keep && r + g + b >= 150);
    }
  }
  return l;
}

// Hulk swell: widen shoulders and chest most, waist least, thighs a little.
const TAPER = [
  [-99, 1],
  [-14, 1],
  [-10, 1.45],
  [-5, 1.55],
  [2, 1.12],
  [8, 1.22],
  [99, 1.25],
];
function taper(dy) {
  for (let k = 1; k < TAPER.length; k++) {
    const [y0, f0] = TAPER[k - 1];
    const [y1, f1] = TAPER[k];
    if (dy <= y1) return f0 + ((f1 - f0) * (dy - y0)) / (y1 - y0);
  }
  return 1;
}
function widen(l, key, amount) {
  if (!amount) return l;
  const b = BASE[key];
  const cx = O + (b.front + b.back) / 2;
  const out = layer();
  for (let y = 0; y < W; y++) {
    const f = 1 + (taper(y - O - b.hip[1]) - 1) * amount;
    for (let x = 0; x < W; x++) {
      const i = at(Math.round(cx + (x - cx) / f), y);
      if (alpha(l, i) < 128) continue;
      out.px.set(l.px.subarray(i * 4, i * 4 + 4), (y * W + x) * 4);
      out.fur[y * W + x] = l.fur[i];
    }
  }
  return out;
}

// Shaggy silhouette: tufts on exposed fur edges, then a navy outline.
function hash(x, y, seed) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}
function shag(l, seed) {
  const add = [];
  for (let y = 1; y < W - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (!l.fur[i]) continue;
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0]]) {
        if (alpha(l, at(x + dx, y + dy)) < 128 && hash(x, y, seed) < 0.3) add.push([x + dx, y + dy]);
      }
    }
  }
  for (const [x, y] of add) put(l, x, y, BLUES[1], true);
  return l;
}
function outline(l) {
  const edge = [];
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      if (alpha(l, at(x, y)) >= 128) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => alpha(l, at(x + dx, y + dy)) >= 128)) edge.push([x, y]);
    }
  }
  for (const [x, y] of edge) put(l, x, y, NAVY);
  return l;
}

// A shaded muscle limb from a to b to c, thick at the bicep.
function limb(l, pts, r0, r1, blue) {
  const tone = (k) => [0, 1, 2].map((c) => BLUES[k][c] * blue + [118, 64, 26][c] * (1 - blue)).concat(255);
  const segs = [[pts[0], pts[1], r0, r1], [pts[1], pts[2], r1 * 0.85, r1 * 0.8]];
  for (const [[ax, ay], [bx, by], ra, rb] of segs) {
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    for (let y = Math.floor(Math.min(ay, by) - 9); y <= Math.max(ay, by) + 9; y++) {
      for (let x = Math.floor(Math.min(ax, bx) - 9); x <= Math.max(ax, bx) + 9; x++) {
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (len * len)));
        const bulge = Math.sin(t * Math.PI) * (ra === r0 ? 1.8 : 0.6);
        const r = ra + (rb - ra) * t + bulge;
        const px = ax + (bx - ax) * t;
        const py = ay + (by - ay) * t;
        const d = Math.hypot(x - px, y - py);
        if (d > r) continue;
        const side = ((x - px) * nx + (y - py) * ny) / r;
        const lit = (x - px) * -0.6 + (y - py) * -0.8;
        let k = lit > r * 0.35 ? 2 : side > 0.55 || lit < -r * 0.5 ? 0 : 1;
        const n = hash(x, y, 7);
        if (n < 0.22) k = Math.max(0, k - 1);
        else if (n > 0.86) k = Math.min(2, k + 1);
        put(l, x, y, tone(k), blue > 0.5);
      }
    }
  }
  // fist
  const [fx, fy] = pts[2];
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 10) put(l, fx + x, fy + y, tone(x + y < -1 ? 2 : 1), blue > 0.5);
  put(l, fx + 1, fy - 1, tone(0));
  put(l, fx + 1, fy + 1, tone(0));
  return outline(blue > 0.5 ? shag(l, 11) : l);
}

const ARMS = {
  flex: (b, f) => [[b, [b[0] - 12, b[1] - 1], [b[0] - 13, b[1] - 15]], [f, [f[0] + 12, f[1] - 1], [f[0] + 13, f[1] - 15]]],
  flex2: (b, f) => [[b, [b[0] - 11, b[1] - 4], [b[0] - 8, b[1] - 17]], [f, [f[0] + 11, f[1] - 4], [f[0] + 8, f[1] - 17]]],
  out: (b, f) => [[b, [b[0] - 13, b[1] - 2], [b[0] - 24, b[1] - 5]], [f, [f[0] + 13, f[1] - 2], [f[0] + 24, f[1] - 5]]],
  up: (b, f) => [[b, [b[0] - 6, b[1] - 12], [b[0] - 8, b[1] - 24]], [f, [f[0] + 6, f[1] - 12], [f[0] + 8, f[1] - 24]]],
  hips: (b, f) => [[b, [b[0] - 10, b[1] + 6], [b[0] - 3, b[1] + 13]], [f, [f[0] + 10, f[1] + 6], [f[0] + 3, f[1] + 13]]],
  cross: (b, f) => [[b, [b[0] + 3, b[1] + 9], [f[0] + 4, f[1] + 6]], [f, [f[0] + 4, f[1] + 10], [b[0] + 1, b[1] + 8]]],
  point: (b, f) => [[b, [b[0] - 10, b[1] + 6], [b[0] - 3, b[1] + 13]], [f, [f[0] + 13, f[1] - 7], [f[0] + 25, f[1] - 15]]],
};

function wayfarers(l, [ex, ey]) {
  const x = O + ex;
  const y = O + ey;
  for (let dx = -4; dx <= 7; dx++) put(l, x + dx, y - 2, SHADE);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -3 + Math.max(0, dy); dx <= 6 - Math.max(0, dy); dx++) put(l, x + dx, y + dy, SHADE);
  for (let dx = -8; dx <= -5; dx++) put(l, x + dx, y - 1, SHADE);
  for (let dx = -7; dx <= -5; dx++) put(l, x + dx, y, SHADE);
  for (let dx = -12; dx <= -9; dx++) put(l, x + dx, y - 2, SHADE);
  put(l, x - 1, y - 1, GLOSS);
  put(l, x, y - 1, GLOSS);
  put(l, x + 4, y, GLOSS);
}
function googly(l, [ex, ey]) {
  for (const [cx, cy, r] of [[O + ex, O + ey - 1, 3.2], [O + ex - 6, O + ey - 2, 2.6]]) {
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, y) <= r) put(l, cx + x, cy + y, WHITE);
    put(l, cx + 1, cy + 1, SHADE);
    put(l, cx + 2, cy + 1, SHADE);
    put(l, cx + 1, cy + 2, SHADE);
  }
}
function cookie(l, [mx, my], bite) {
  const cx = O + mx + 3;
  const cy = O + my + 1;
  for (let y = -4; y <= 4; y++) {
    for (let x = -4; x <= 4; x++) {
      const d = Math.hypot(x, y);
      if (d > 4.3 || (bite && Math.hypot(x + 4, y + 3) < 2.6)) continue;
      put(l, cx + x, cy + y, d > 3.4 ? COOKIE_DARK : COOKIE);
    }
  }
  for (const [x, y] of [[-1, -2], [2, 0], [-2, 2], [1, 2]]) put(l, cx + x, cy + y, CHIP);
}
function crumbs(l, [mx, my], seed) {
  for (let k = 0; k < 9; k++) {
    const a = hash(k, seed, 3) * Math.PI * 2;
    const r = 6 + hash(seed, k, 5) * 9;
    put(l, O + mx + Math.cos(a) * r, O + my + Math.sin(a) * r, k % 3 ? COOKIE : CHIP);
  }
}

function rotate(l, deg, cx, cy) {
  if (!deg) return l;
  const out = layer();
  const a = (-deg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const sx = Math.round(cx + (x - cx) * cos - (y - cy) * sin);
      const sy = Math.round(cy + (x - cx) * sin + (y - cy) * cos);
      const i = at(sx, sy);
      if (alpha(l, i) < 128) continue;
      out.px.set(l.px.subarray(i * 4, i * 4 + 4), (y * W + x) * 4);
      out.fur[y * W + x] = l.fur[i];
    }
  }
  return out;
}

function pose(p, seed) {
  const key = p.base ?? 'U';
  const b = BASE[key];
  const blue = p.blue ?? 1;
  const muscle = p.muscle ?? blue;
  let body = widen(base(key, blue), key, muscle);
  if (blue > 0.3) body = shag(body, seed);
  // Eyes and shades ride on the head, which is above the hip split.
  if (p.eyes === 'googly') googly(body, b.eye);
  if (p.shades === 'snap') wayfarers(body, [b.eye[0], b.eye[1] - 7]);
  else if (p.shades === 'raised') wayfarers(body, [b.eye[0] - 1, b.eye[1] - 5]);
  else if (p.shades !== false && blue > 0.5) wayfarers(body, b.eye);

  // Split at the hip so legs can kick independently of the torso.
  const hipX = O + b.hip[0];
  const hipY = O + b.hip[1];
  const upper = layer();
  const lower = layer();
  for (let i = 0; i < W * W; i++) {
    const target = Math.floor(i / W) <= hipY ? upper : lower;
    target.px.set(body.px.subarray(i * 4, i * 4 + 4), i * 4);
    target.fur[i] = body.fur[i];
  }

  const f = 1 + 0.5 * muscle;
  const mid = O + (b.front + b.back) / 2;
  const sy = O + b.shoulderY;
  const back = [mid - (mid - O - b.back) * f * 0.7, sy];
  const front = [mid + (O + b.front - mid) * f * 0.7, sy];
  const r0 = 2.5 + 2.2 * muscle;
  const r1 = 2 + 1.6 * muscle;
  const arms = p.arms ? ARMS[p.arms](back, front) : null;

  let out = layer();
  if (arms) over(out, limb(layer(), arms[0], r0, r1, blue));
  over(out, outline(rotate(lower, p.legs ?? 0, hipX, hipY)));
  over(out, upper);
  if (arms) over(out, limb(layer(), arms[1], r0, r1, blue));
  if (p.cookie) cookie(out, b.mouth, p.cookie === 'bite');
  if (p.crumbs) crumbs(out, b.mouth, seed);
  if (p.groundShades) wayfarers(out, [b.front + 14, 57]);
  return rotate(out, p.rot ?? 0, hipX, hipY - 8);
}

// Fit a posed layer into a cell. `size` is the share of the cell (0..1) its
// longest side fills, so small orange frames swell into full-cell blue ones.
function place(l, size, floor) {
  let x0 = W;
  let y0 = W;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      if (alpha(l, at(x, y)) < 128) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const k = (CELL * size) / Math.max(bw, bh);
  const dw = Math.round(bw * k);
  const dh = Math.round(bh * k);
  const ox = Math.round((CELL - dw) / 2);
  const oy = floor ? Math.round((CELL - dh) / 2) : CELL - 12 - dh;
  const color = new Uint8ClampedArray(CELL * CELL * 4);
  const fur = new Uint8Array(CELL * CELL);
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const i = at(x0 + Math.floor(x / k), y0 + Math.floor(y / k));
      if (alpha(l, i) < 128) continue;
      const d = (oy + y) * CELL + ox + x;
      color.set(l.px.subarray(i * 4, i * 4 + 4), d * 4);
      fur[d] = l.fur[i];
    }
  }
  return { color, fur };
}

// Frame order is the player's contract (rigby-dances.ts): 6 is the
// reduced-motion still, 0/1/22-24 carry "nom", 6/25/27 carry "COOKIE!!!".
const poses = [
  { id: 'eat', base: 'S', blue: 0, cookie: true, size: 0.5 },
  { id: 'bite', base: 'S', blue: 0, cookie: 'bite', crumbs: true, size: 0.5 },
  { id: 'swell', base: 'S', blue: 0.4, muscle: 0.35, crumbs: true, size: 0.6 },
  { id: 'swell-2', blue: 0.75, muscle: 0.6, arms: 'hips', shades: false, size: 0.72 },
  { id: 'shades-snap', muscle: 0.85, arms: 'up', shades: 'snap', size: 0.84 },
  { id: 'hulk', arms: 'hips', size: 0.94 },
  { id: 'flex', arms: 'flex', size: 0.94 },
  { id: 'flex-2', arms: 'flex2', size: 0.94 },
  { id: 'toprock-l', arms: 'out', legs: -22, rot: -5, size: 0.94 },
  { id: 'toprock-r', arms: 'point', legs: 20, rot: 5, size: 0.94 },
  { id: 'toprock-out', arms: 'up', legs: -8, size: 0.94 },
  { id: 'drop', base: 'S', shades: true, size: 0.84 },
  { id: 'six-a', arms: 'out', legs: -55, rot: 75, floor: true, size: 0.94 },
  { id: 'six-b', arms: 'out', legs: 45, rot: 85, floor: true, size: 0.94 },
  { id: 'six-c', arms: 'up', legs: -15, rot: 70, floor: true, size: 0.94 },
  { id: 'windmill', arms: 'out', legs: 60, rot: 95, floor: true, size: 0.94 },
  { id: 'windmill-2', arms: 'out', legs: -60, rot: 265, floor: true, size: 0.94 },
  { id: 'backspin', arms: 'up', legs: 35, rot: 250, floor: true, size: 0.94 },
  { id: 'headspin', arms: 'hips', rot: 180, floor: true, size: 0.94 },
  { id: 'baby-freeze', arms: 'flex', legs: -40, rot: 130, floor: true, size: 0.94 },
  { id: 'airchair', arms: 'out', legs: 50, rot: 225, floor: true, size: 0.94 },
  { id: 'freeze', arms: 'up', legs: 70, rot: 150, floor: true, size: 0.94 },
  { id: 'spaz', arms: 'up', eyes: 'googly', shades: 'raised', cookie: true, crumbs: true, rot: -9, size: 0.94 },
  { id: 'spaz-2', arms: 'out', eyes: 'googly', shades: 'raised', cookie: 'bite', crumbs: true, rot: 9, legs: 15, size: 0.94 },
  { id: 'spaz-3', arms: 'flex2', eyes: 'googly', shades: false, crumbs: true, rot: -4, legs: -15, size: 0.94 },
  { id: 'cool-cross', arms: 'cross', size: 0.94 },
  { id: 'cool-point', arms: 'point', size: 0.94 },
  { id: 'fists-hips', arms: 'hips', legs: 12, size: 0.94 },
  { id: 'deflate', blue: 0.6, muscle: 0.4, arms: 'hips', size: 0.72 },
  { id: 'shades-ground', base: 'S', blue: 0, groundShades: true, size: 0.56 },
  { id: 'orange', base: 'S', blue: 0, size: 0.5 },
  { id: 'pant', blue: 0, size: 0.52 },
];
if (poses.length !== COLS * ROWS) throw new Error(`expected ${COLS * ROWS} poses, got ${poses.length}`);

const sideW = COLS * CELL;
const sideH = ROWS * CELL;
const atlas = Buffer.alloc(sideW * sideH * 4);
const mask = Buffer.alloc(sideW * sideH * 4);
poses.forEach((p, index) => {
  const { color, fur } = place(pose(p, index + 1), p.size, p.floor);
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const s = y * CELL + x;
      const d = ((row * CELL + y) * sideW + col * CELL + x) * 4;
      atlas.set(color.subarray(s * 4, s * 4 + 4), d);
      if (fur[s]) mask.fill(255, d, d + 4);
    }
  }
});

const atlasPath = path.join(dir, 'cookie-blues-v1.webp');
const maskPath = path.join(dir, 'cookie-blues-mask-v1.webp');
const raw = { raw: { width: sideW, height: sideH, channels: 4 } };
await sharp(atlas, raw).webp({ lossless: true, effort: 6 }).toFile(atlasPath);
await sharp(mask, raw).webp({ lossless: true, effort: 6 }).toFile(maskPath);
if (process.env.RIGBY_PREVIEW) {
  await sharp(atlasPath).resize(1536, 768, { kernel: 'nearest' }).flatten({ background: '#808080' }).png().toFile(process.env.RIGBY_PREVIEW);
}
const bytes = async (file) => {
  const data = await readFile(file);
  return { bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') };
};
const a = await bytes(atlasPath);
const m = await bytes(maskPath);
console.log(JSON.stringify({ frames: poses.map((p) => p.id), atlas: a, mask: m, total: a.bytes + m.bytes }, null, 2));
