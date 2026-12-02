// Builds public/assets/rigby/cookie-blues-v2.webp from Rigby's painted sprites.
// No new drawing: his orange fur is recolored blue (cream muzzle, pink tongue,
// black nose and eyes keep their colors) and dark wayfarers are set on his eyes.
// Cell order must match BLUES_CELLS in src/app/features/cookie-hunt/rigby-dances.ts.
// Run from the repo root: node scripts/rigby/build-cookie-blues.mjs
import sharp from 'sharp';

const CELL = 64;
const SOURCES = {
  behaviors: 'public/assets/rigby/behaviors.webp',
  tricks: 'public/assets/rigby/tricks-v1.webp',
};
// [sheet, frame, wayfarers]
const CELLS = [
  ['behaviors', 2, false],
  ['behaviors', 3, false],
  ['behaviors', 4, false],
  ['behaviors', 6, true],
  ...[3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15].map((frame) => ['tricks', frame, true]),
];
// Eye centre in the 64px cell. front: two lenses around the point; pair: a
// tilted face with a second eye; otherwise a profile lens with an arm to the ear.
const EYES = {
  behaviors: { 6: { x: 36, y: 25, front: true } },
  tricks: {
    3: { x: 43, y: 18 },
    4: { x: 42, y: 18 },
    5: { x: 46, y: 48 },
    6: { x: 46, y: 43, pair: { x: 39, y: 40 } },
    7: { x: 45, y: 46 },
    8: { x: 47, y: 34 },
    10: { x: 52, y: 32 },
    11: { x: 48, y: 18 },
    12: { x: 50, y: 14 },
    13: { x: 48, y: 17 },
    14: { x: 50, y: 17 },
    15: { x: 48, y: 32 },
  },
};
const FRAME = [11, 13, 18];
const GLINT = [143, 176, 216];

function hsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function rgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}

const sheets = {};
for (const [name, file] of Object.entries(SOURCES)) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  sheets[name] = { data, width: info.width };
}

const out = Buffer.alloc(CELL * 4 * CELL * 4 * 4);
const W = CELL * 4;
CELLS.forEach(([sheet, frame, shades], cell) => {
  const { data, width } = sheets[sheet];
  const sx = (frame % 4) * CELL;
  const sy = Math.floor(frame / 4) * CELL;
  const ox = (cell % 4) * CELL;
  const oy = Math.floor(cell / 4) * CELL;
  const set = (x, y, color) => {
    if (x < 0 || y < 0 || x >= CELL || y >= CELL) return;
    const i = ((oy + y) * W + ox + x) * 4;
    out[i] = color[0];
    out[i + 1] = color[1];
    out[i + 2] = color[2];
    out[i + 3] = 255;
  };
  const rect = (x, y, w, h, color) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(Math.round(x + i), Math.round(y + j), color);
  };
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const i = ((sy + y) * width + sx + x) * 4;
      const o = ((oy + y) * W + ox + x) * 4;
      let [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
      if (a) {
        const [h, s, l] = hsl(r, g, b);
        if (h >= 8 && h <= 50 && s > 0.2 && l < 0.72) [r, g, b] = rgb(214, Math.min(1, s * 1.05), l * 1.02);
      }
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = a;
    }
  }
  if (!shades) return;
  const eye = EYES[sheet][frame];
  // Wayfarer lens: a heavy brow over a slightly tapered lens, with a glint.
  const lens = (cx, cy, w, h) => {
    rect(cx - w / 2, cy - h / 2, w, 2, FRAME);
    rect(cx - w / 2, cy - h / 2 + 2, w, h - 3, FRAME);
    rect(cx - w / 2 + 1, cy + h / 2 - 1, w - 2, 1, FRAME);
    rect(cx - 2, cy - 1, 2, 1, GLINT);
    rect(cx - 1, cy, 1, 1, GLINT);
  };
  if (eye.front) {
    lens(eye.x - 6, eye.y, 11, 7);
    lens(eye.x + 6, eye.y, 11, 7);
    rect(eye.x - 13, eye.y - 4, 26, 2, FRAME);
  } else if (eye.pair) {
    lens(eye.x, eye.y, 9, 6);
    lens(eye.pair.x, eye.pair.y, 9, 6);
    rect(Math.min(eye.x, eye.pair.x), Math.min(eye.y, eye.pair.y) - 2, Math.abs(eye.x - eye.pair.x), 2, FRAME);
  } else {
    lens(eye.x, eye.y, 11, 7);
    rect(eye.x - 15, eye.y - 4, 10, 2, FRAME);
  }
});

await sharp(out, { raw: { width: W, height: W, channels: 4 } })
  .webp({ lossless: true, effort: 6 })
  .toFile('public/assets/rigby/cookie-blues-v2.webp');
console.log('wrote public/assets/rigby/cookie-blues-v2.webp');
