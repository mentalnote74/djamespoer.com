// Original Rigby cookie-blues atlas. Pixel poses are drawn here, then packed
// lossless. A goldendoodle homage: not a Muppet, not a sailor, no logos.
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const S = 96;
const CELL = 384;
const COLS = 8;
const ROWS = 4;
const SCALE = CELL / S;

const ORANGE = [
  [252, 206, 128],
  [236, 146, 52],
  [196, 92, 28],
  [122, 48, 14],
  [62, 28, 12],
];
const BLUE = [
  [198, 220, 255],
  [110, 164, 255],
  [48, 98, 230],
  [22, 52, 150],
  [10, 22, 64],
];
const CREAM = [
  [255, 236, 214],
  [244, 204, 160],
  [214, 160, 112],
];
const TONGUE = [232, 92, 128, 255];
const NOSE = [72, 32, 28, 255];
const INK = [22, 12, 10, 255];
const WHITE = [255, 250, 244, 255];
const SHADE = [14, 16, 22, 255];
const LENS = [32, 48, 72, 255];
const SHINE = [236, 244, 255, 255];
const COOKIE = [232, 176, 96, 255];
const CHIP = [84, 42, 18, 255];

const poses = [
  { id: 'eat', sc: 0.62, blue: 0, muscle: 0, cookie: 1 },
  { id: 'bite', sc: 0.64, blue: 0, muscle: 0, cookie: 0.45, tongue: 1, crumbs: 1 },
  { id: 'swell', sc: 0.78, blue: 0.28, muscle: 0.45, cookie: 0.2 },
  { id: 'swell-2', sc: 0.9, blue: 0.62, muscle: 0.75 },
  { id: 'shades', sc: 0.96, blue: 0.85, muscle: 0.9, shades: 0.55 },
  { id: 'hulk', sc: 1, blue: 1, muscle: 1, shades: 1, shag: 1 },
  { id: 'flex', sc: 1, blue: 1, muscle: 1, shades: 1, shag: 1, arms: 'flex' },
  { id: 'flex-low', sc: 1, blue: 1, muscle: 1, shades: 1, shag: 1, arms: 'flex', lean: 4 },
  { id: 'toprock-l', sc: 1, blue: 1, muscle: 1, shades: 1, shag: 1, arms: 'rock', step: -10 },
  { id: 'toprock-r', sc: 1, blue: 1, muscle: 1, shades: 1, shag: 1, arms: 'rock', step: 12, lean: 6 },
  { id: 'toprock-x', sc: 1, blue: 1, muscle: 1, shades: 1, shag: 1, arms: 'out', step: -6 },
  { id: 'drop', sc: 0.92, blue: 1, muscle: 1, shades: 1, shag: 1, arms: 'reach', crouch: 10 },
  { id: 'six-a', kind: 'six', phase: 0 },
  { id: 'six-b', kind: 'six', phase: 1 },
  { id: 'six-c', kind: 'six', phase: 2 },
  { id: 'windmill', kind: 'windmill', phase: 0 },
  { id: 'windmill-2', kind: 'windmill', phase: 1 },
  { id: 'backspin', kind: 'backspin' },
  { id: 'headspin', kind: 'headspin' },
  { id: 'baby', kind: 'baby' },
  { id: 'airchair', kind: 'airchair' },
  { id: 'freeze', kind: 'freeze' },
  { id: 'spaz', kind: 'spaz', phase: 0 },
  { id: 'spaz-2', kind: 'spaz', phase: 1 },
  { id: 'spaz-3', kind: 'spaz', phase: 2 },
  { id: 'cool', sc: 1, blue: 1, muscle: 1, shades: 1, shag: 1, arms: 'cross', step: -8, lean: -4 },
  { id: 'cool-2', sc: 1, blue: 1, muscle: 1, shades: 1, shag: 1, arms: 'point', lean: 5 },
  { id: 'power', sc: 1.02, blue: 1, muscle: 1, shades: 1, shag: 1, arms: 'hips' },
  { id: 'deflate', sc: 0.8, blue: 0.35, muscle: 0.25, shades: 0.2, falling: 1 },
  { id: 'deflate-2', sc: 0.66, blue: 0.08, muscle: 0, shades: 0, shadesGround: 1 },
  { id: 'orange', sc: 0.62, blue: 0, muscle: 0, tongue: 1 },
  { id: 'pant', sc: 0.62, blue: 0, muscle: 0, tongue: 1, step: 6 },
];

function hash(x, y) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function empty() {
  return { color: new Uint8Array(S * S * 4), fur: new Uint8Array(S * S) };
}
function put(frame, x, y, color, fur = false) {
  const px = Math.round(x);
  const py = Math.round(y);
  if (px < 1 || py < 1 || px >= S - 1 || py >= S - 1) return;
  const i = py * S + px;
  const o = i * 4;
  frame.color[o] = color[0];
  frame.color[o + 1] = color[1];
  frame.color[o + 2] = color[2];
  frame.color[o + 3] = 255;
  if (fur) frame.fur[i] = 1;
}
function band(pal, light) {
  const index = light > 0.45 ? 0 : light > 0.12 ? 1 : light > -0.28 ? 2 : 3;
  return pal[index];
}
function disc(frame, cx, cy, rx, ry, pose, fur = true) {
  if (rx < 0.6 || ry < 0.6) return;
  for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) {
    for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const blue = pose.blue + (hash(x, y) - 0.55) * (pose.blue > 0 && pose.blue < 1 ? 0.55 : 0);
      const pal = blue > 0.5 ? BLUE : ORANGE;
      const light = -nx * 0.65 - ny * 0.75 + (1 - d) * 0.15;
      put(frame, x, y, band(pal, light), fur);
    }
  }
}
function creamDisc(frame, cx, cy, rx, ry) {
  for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) {
    for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny > 1) continue;
      const tone = ny > 0.25 ? CREAM[2] : ny > -0.2 ? CREAM[1] : CREAM[0];
      put(frame, x, y, tone, false);
    }
  }
}
function capsule(frame, x0, y0, x1, y1, r, pose) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(len));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    disc(frame, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r * 0.92, pose);
  }
}
function biceps(frame, x0, y0, x1, y1, r, pose) {
  const mx = x0 * 0.45 + x1 * 0.55;
  const my = y0 * 0.45 + y1 * 0.55;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const bulge = r * (1.4 + pose.muscle * 2.4);
  disc(frame, mx - (dy / len) * bulge * 0.35, my + (dx / len) * bulge * 0.1, bulge, bulge * 0.72, pose);
}
function torso(frame, hip, chest, hipW, waistW, shoulderW, pose) {
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = chest.y + (hip.y - chest.y) * t;
    const x = chest.x + (hip.x - chest.x) * t;
    const pinch = Math.sin(t * Math.PI);
    const width = shoulderW + (hipW - shoulderW) * t - pinch * (shoulderW - waistW) * 0.85 * (1 - t * 0.3);
    disc(frame, x, y, Math.max(3, width), pose.sc * 3.1, pose);
  }
  if (pose.muscle > 0.4) {
    disc(frame, chest.x - shoulderW * 0.45, chest.y + 1, 6.5 * pose.sc * pose.muscle, 4.6 * pose.sc, pose);
    disc(frame, chest.x + shoulderW * 0.2, chest.y + 2, 5.4 * pose.sc * pose.muscle, 4 * pose.sc, pose);
  }
  creamDisc(frame, chest.x + 1, (chest.y + hip.y) / 2 + 2, Math.max(3, waistW * 0.42), pose.sc * 3.2);
}
function limb(frame, a, b, c, r0, r1, pose, muscle) {
  capsule(frame, a.x, a.y, b.x, b.y, r0, pose);
  if (muscle) biceps(frame, a.x, a.y, b.x, b.y, r0, pose);
  capsule(frame, b.x, b.y, c.x, c.y, r1, pose);
  disc(frame, c.x, c.y, r1 * 1.05, r1 * 0.75, pose);
}
function ear(frame, x, y, dx, dy, sc, pose) {
  capsule(frame, x, y, x + dx, y + dy, 3.3 * sc, pose);
  disc(frame, x + dx, y + dy, 4.2 * sc, 5.4 * sc, pose);
}
function face(frame, head, sc, pose) {
  disc(frame, head.x, head.y, 11 * sc, 10.2 * sc, pose);
  ear(frame, head.x - 8 * sc, head.y - 2 * sc, -6 * sc, 9 * sc, sc, pose);
  ear(frame, head.x + 5 * sc, head.y - 5 * sc, 5 * sc, 11 * sc, sc, pose);
  creamDisc(frame, head.x + 7 * sc, head.y + 3.5 * sc, 6.6 * sc, 5.2 * sc);
  for (let k = 0; k < 6; k++) {
    put(frame, head.x + 9 * sc + (k % 3), head.y + 2 * sc + Math.floor(k / 3), CREAM[0], false);
  }
  put(frame, head.x + 10 * sc, head.y + 2.2 * sc, NOSE, false);
  put(frame, head.x + 11 * sc, head.y + 2.2 * sc, NOSE, false);
  put(frame, head.x + 10.5 * sc, head.y + 3.2 * sc, NOSE, false);
  if (pose.tongue) {
    disc(frame, head.x + 11 * sc, head.y + 6 * sc, 2.2 * sc, 3.2 * sc, pose, false);
    put(frame, head.x + 11 * sc, head.y + 7 * sc, TONGUE, false);
    put(frame, head.x + 12 * sc, head.y + 8 * sc, TONGUE, false);
  }
  if (pose.cookie) {
    disc(frame, head.x + 12 * sc, head.y + 6 * sc, 4.5 * pose.cookie + 1.5, 3.6 * pose.cookie + 1.2, pose, false);
    put(frame, head.x + 11 * sc, head.y + 5 * sc, CHIP, false);
    put(frame, head.x + 14 * sc, head.y + 7 * sc, CHIP, false);
  }
  if (pose.wide) {
    for (const ex of [head.x - 1 * sc, head.x + 6 * sc]) {
      disc(frame, ex, head.y - 1 * sc, 3.4 * sc, 3.6 * sc, pose, false);
      put(frame, ex, head.y - 1 * sc, WHITE, false);
      put(frame, ex + 1, head.y - 1 * sc, WHITE, false);
      put(frame, ex, head.y, WHITE, false);
      put(frame, ex + (pose.phase === 1 ? 2 : 0), head.y, INK, false);
      put(frame, ex + (pose.phase === 1 ? 2 : 0), head.y + 1, INK, false);
    }
  } else if (!pose.shades) {
    for (const ex of [head.x - 1 * sc, head.x + 6 * sc]) {
      put(frame, ex, head.y - 1 * sc, WHITE, false);
      put(frame, ex + 0.6, head.y - 0.4 * sc, INK, false);
      put(frame, ex - 0.4, head.y - 1.6 * sc, WHITE, false);
    }
  }
  if (pose.shades) wayfarers(frame, head, sc, pose);
}
function wayfarers(frame, head, sc, pose) {
  const y = head.y - 0.5 * sc + (pose.falling ? 10 : pose.shades < 1 ? 3 : 0);
  const slide = pose.shades < 1 ? 6 : 0;
  const top = y - 4 * sc;
  const rows = Math.max(4, Math.round(5 * sc));
  for (let x = head.x - 14 * sc; x < head.x + 16 * sc; x++) {
    put(frame, x + slide * 0.15, top, SHADE, false);
    put(frame, x + slide * 0.15, top + 1, SHADE, false);
  }
  for (let row = 0; row < rows; row++) {
    const inset = row * 0.45;
    const left0 = head.x - 13 * sc + slide + inset;
    const left1 = head.x - 1 * sc + slide - inset * 0.2;
    const right0 = head.x + 2 * sc + inset * 0.2;
    const right1 = head.x + 15 * sc - inset;
    for (let x = left0; x < left1; x++) put(frame, x, top + 2 + row, row === 0 ? SHINE : SHADE, false);
    if (pose.shades > 0.4) {
      for (let x = right0; x < right1; x++) put(frame, x, top + 2 + row, row === 0 ? SHINE : SHADE, false);
    }
  }
  put(frame, head.x - 8 * sc + slide, top + 3, LENS, false);
  put(frame, head.x + 7 * sc, top + 3, LENS, false);
}
function tail(frame, hip, sc, pose) {
  const a = { x: hip.x - 8 * sc, y: hip.y - 2 * sc };
  const b = { x: a.x - 8 * sc, y: a.y - 8 * sc };
  const c = { x: b.x + 2 * sc, y: b.y - 8 * sc };
  capsule(frame, a.x, a.y, b.x, b.y, 3.4 * sc, pose);
  capsule(frame, b.x, b.y, c.x, c.y, 2.8 * sc, pose);
  disc(frame, c.x, c.y, 4 * sc, 4 * sc, pose);
}
function standing(frame, pose) {
  const sc = pose.sc;
  const ground = 90 + (pose.crouch || 0) * 0.2;
  const cx = 50 + (pose.lean || 0);
  const hip = { x: cx - 2 * sc, y: ground - 22 * sc + (pose.crouch || 0) };
  const chest = { x: cx + 4 * sc, y: hip.y - (18 + pose.muscle * 4) * sc };
  const head = { x: chest.x + 8 * sc, y: chest.y - 15 * sc };
  const shoulderW = (9 + pose.muscle * 11) * sc;
  const waistW = (5.2 + pose.muscle) * sc;
  const hipW = (7 + pose.muscle * 3.5) * sc;
  tail(frame, hip, sc, pose);
  const thigh = (4.2 + pose.muscle * 2.2) * sc;
  const calf = (3.2 + pose.muscle * 1.4) * sc;
  const lift = pose.step || 0;
  limb(
    frame,
    hip,
    { x: hip.x - 7 * sc, y: hip.y + 12 * sc },
    { x: hip.x - 2 * sc, y: ground },
    thigh,
    calf,
    pose,
    false,
  );
  limb(
    frame,
    { x: hip.x + 6 * sc, y: hip.y + 1 * sc },
    { x: hip.x + 10 * sc, y: hip.y + 12 * sc - Math.abs(lift) * 0.3 },
    { x: hip.x + 8 * sc + lift, y: ground - Math.max(0, lift) },
    thigh,
    calf,
    pose,
    false,
  );
  torso(frame, hip, chest, hipW, waistW, shoulderW, pose);
  capsule(frame, chest.x, chest.y - 2 * sc, head.x, head.y + 6 * sc, 3.4 * sc, pose);
  const armR = (3.1 + pose.muscle * 1.6) * sc;
  const foreR = (2.6 + pose.muscle * 2.4) * sc;
  const sh = { x: chest.x - 2 * sc, y: chest.y + 5 * sc };
  const arms = pose.arms || 'down';
  const pair =
    arms === 'flex'
      ? [
          [
            sh,
            { x: sh.x - 16 * sc, y: sh.y - 6 * sc },
            { x: sh.x - 8 * sc, y: sh.y - 20 * sc },
          ],
          [
            { x: sh.x + 8 * sc, y: sh.y + 1 * sc },
            { x: sh.x + 20 * sc, y: sh.y - 8 * sc },
            { x: sh.x + 12 * sc, y: sh.y - 22 * sc },
          ],
        ]
      : arms === 'rock'
        ? [
            [
              sh,
              { x: sh.x - 14 * sc, y: sh.y + 2 * sc },
              { x: sh.x - 18 * sc, y: sh.y + 14 * sc },
            ],
            [
              { x: sh.x + 6 * sc, y: sh.y },
              { x: sh.x + 18 * sc, y: sh.y - 4 * sc },
              { x: sh.x + 22 * sc, y: sh.y + 8 * sc },
            ],
          ]
        : arms === 'out'
          ? [
              [sh, { x: sh.x - 18 * sc, y: sh.y + 2 * sc }, { x: sh.x - 24 * sc, y: sh.y + 8 * sc }],
              [
                { x: sh.x + 6 * sc, y: sh.y },
                { x: sh.x + 18 * sc, y: sh.y + 1 * sc },
                { x: sh.x + 26 * sc, y: sh.y + 6 * sc },
              ],
            ]
          : arms === 'reach'
            ? [
                [sh, { x: sh.x - 4 * sc, y: sh.y + 14 * sc }, { x: sh.x - 2 * sc, y: ground - 2 }],
                [
                  { x: sh.x + 8 * sc, y: sh.y + 2 * sc },
                  { x: sh.x + 10 * sc, y: sh.y + 16 * sc },
                  { x: sh.x + 14 * sc, y: ground - 1 },
                ],
              ]
            : arms === 'cross'
              ? [
                  [sh, { x: sh.x + 6 * sc, y: sh.y + 6 * sc }, { x: sh.x + 16 * sc, y: sh.y + 4 * sc }],
                  [
                    { x: sh.x + 4 * sc, y: sh.y + 2 * sc },
                    { x: sh.x - 6 * sc, y: sh.y + 8 * sc },
                    { x: sh.x - 14 * sc, y: sh.y + 6 * sc },
                  ],
                ]
              : arms === 'point'
                ? [
                    [sh, { x: sh.x - 8 * sc, y: sh.y + 8 * sc }, { x: sh.x - 4 * sc, y: sh.y + 16 * sc }],
                    [
                      { x: sh.x + 6 * sc, y: sh.y },
                      { x: sh.x + 18 * sc, y: sh.y - 2 * sc },
                      { x: sh.x + 28 * sc, y: sh.y - 6 * sc },
                    ],
                  ]
                : arms === 'hips'
                  ? [
                      [sh, { x: sh.x - 8 * sc, y: sh.y + 10 * sc }, { x: sh.x - 2 * sc, y: sh.y + 14 * sc }],
                      [
                        { x: sh.x + 8 * sc, y: sh.y + 2 * sc },
                        { x: sh.x + 14 * sc, y: sh.y + 12 * sc },
                        { x: sh.x + 6 * sc, y: sh.y + 16 * sc },
                      ],
                    ]
                  : [
                      [sh, { x: sh.x - 6 * sc, y: sh.y + 12 * sc }, { x: sh.x - 2 * sc, y: sh.y + 22 * sc }],
                      [
                        { x: sh.x + 7 * sc, y: sh.y + 2 * sc },
                        { x: sh.x + 12 * sc, y: sh.y + 14 * sc },
                        { x: sh.x + 8 * sc, y: sh.y + 24 * sc },
                      ],
                    ];
  for (const [a, b, c] of pair) limb(frame, a, b, c, armR, foreR, pose, pose.muscle > 0.3);
  face(frame, head, sc, pose);
  if (pose.crumbs) crumbs(frame, head, sc);
  if (pose.shadesGround) {
    for (let x = 18; x < 36; x++) put(frame, x, ground - 2, SHADE, false);
    put(frame, 22, ground - 4, SHINE, false);
  }
}
function crumbs(frame, head, sc) {
  const specks = [
    [head.x + 16 * sc, head.y - 4 * sc],
    [head.x + 8 * sc, head.y - 14 * sc],
    [head.x - 14 * sc, head.y - 6 * sc],
    [head.x + 18 * sc, head.y + 8 * sc],
    [head.x - 16 * sc, head.y + 4 * sc],
  ];
  for (const [x, y] of specks) {
    put(frame, x, y, COOKIE, false);
    put(frame, x + 1, y, CHIP, false);
  }
}
function floorBody(frame, head, chest, hip, pose) {
  tail(frame, hip, 0.85, pose);
  torso(frame, hip, chest, 11, 7, 13, pose);
  capsule(frame, chest.x, chest.y, head.x, head.y, 4.2, pose);
  face(frame, head, 0.9, pose);
}
function six(frame, pose) {
  const phase = pose.phase;
  const head = { x: 24, y: 58 + phase * 2 };
  const chest = { x: 42, y: 50 };
  const hip = { x: 64, y: 46 + (phase === 2 ? 6 : 0) };
  const hands = [
    [
      { x: 30, y: 70 },
      { x: 28, y: 82 },
    ],
    [
      { x: 50, y: 68 },
      { x: 52, y: 84 },
    ],
  ];
  for (const [elbow, paw] of hands) limb(frame, chest, elbow, paw, 4.2, 3.4, pose, true);
  const kick = phase === 1 ? { x: 86, y: 28 } : { x: 84, y: 58 };
  const tuck = phase === 2 ? { x: 70, y: 24 } : { x: 58, y: 28 };
  limb(frame, hip, { x: (hip.x + kick.x) / 2, y: (hip.y + kick.y) / 2 - 4 }, kick, 5, 3.6, pose, false);
  limb(frame, hip, { x: hip.x + 4, y: hip.y - 10 }, tuck, 4.6, 3.4, pose, false);
  floorBody(frame, head, chest, hip, pose);
}
function windmill(frame, pose) {
  const flip = pose.phase === 1;
  const head = { x: flip ? 70 : 26, y: 74 };
  const chest = { x: flip ? 56 : 40, y: 62 };
  const hip = { x: flip ? 34 : 62, y: 40 };
  limb(frame, chest, { x: chest.x, y: 74 }, { x: chest.x + (flip ? 8 : -6), y: 86 }, 4.4, 3.6, pose, true);
  limb(
    frame,
    hip,
    { x: hip.x + (flip ? -8 : 10), y: 24 },
    { x: hip.x + (flip ? -20 : 22), y: 16 },
    5,
    3.6,
    pose,
    false,
  );
  limb(
    frame,
    hip,
    { x: hip.x + (flip ? 10 : -6), y: 30 },
    { x: hip.x + (flip ? 18 : -4), y: 22 },
    4.6,
    3.4,
    pose,
    false,
  );
  floorBody(frame, head, chest, hip, pose);
}
function backspin(frame, pose) {
  const head = { x: 68, y: 36 };
  const chest = { x: 52, y: 48 };
  const hip = { x: 34, y: 58 };
  limb(frame, hip, { x: 24, y: 40 }, { x: 16, y: 28 }, 5, 3.5, pose, false);
  limb(frame, hip, { x: 28, y: 72 }, { x: 18, y: 82 }, 4.8, 3.5, pose, false);
  limb(frame, chest, { x: 64, y: 62 }, { x: 76, y: 74 }, 4.2, 3.4, pose, true);
  floorBody(frame, head, chest, hip, pose);
}
function headspin(frame, pose) {
  const head = { x: 48, y: 78 };
  const chest = { x: 48, y: 58 };
  const hip = { x: 48, y: 40 };
  limb(frame, hip, { x: 30, y: 30 }, { x: 16, y: 22 }, 4.8, 3.4, pose, false);
  limb(frame, hip, { x: 66, y: 28 }, { x: 82, y: 20 }, 4.8, 3.4, pose, false);
  limb(frame, chest, { x: 34, y: 66 }, { x: 28, y: 78 }, 3.8, 3.2, pose, true);
  floorBody(frame, head, chest, hip, pose);
}
function baby(frame, pose) {
  const head = { x: 30, y: 70 };
  const chest = { x: 46, y: 58 };
  const hip = { x: 66, y: 46 };
  limb(frame, chest, { x: 40, y: 72 }, { x: 36, y: 86 }, 5.2, 4, pose, true);
  limb(frame, hip, { x: 78, y: 34 }, { x: 86, y: 24 }, 4.6, 3.4, pose, false);
  limb(frame, hip, { x: 74, y: 52 }, { x: 84, y: 60 }, 4.4, 3.3, pose, false);
  floorBody(frame, head, chest, hip, pose);
}
function airchair(frame, pose) {
  const head = { x: 62, y: 30 };
  const chest = { x: 50, y: 46 };
  const hip = { x: 40, y: 60 };
  limb(frame, chest, { x: 42, y: 64 }, { x: 46, y: 86 }, 5.4, 4.2, pose, true);
  limb(frame, hip, { x: 24, y: 52 }, { x: 12, y: 40 }, 4.8, 3.5, pose, false);
  limb(frame, hip, { x: 28, y: 70 }, { x: 16, y: 78 }, 4.6, 3.4, pose, false);
  limb(frame, chest, { x: 64, y: 40 }, { x: 76, y: 32 }, 4, 3.2, pose, true);
  floorBody(frame, head, chest, hip, pose);
}
function freeze(frame, pose) {
  const head = { x: 58, y: 28 };
  const chest = { x: 48, y: 46 };
  const hip = { x: 36, y: 62 };
  limb(frame, chest, { x: 44, y: 66 }, { x: 48, y: 88 }, 5.6, 4.2, pose, true);
  limb(frame, hip, { x: 18, y: 48 }, { x: 8, y: 36 }, 4.8, 3.5, pose, false);
  limb(frame, hip, { x: 22, y: 72 }, { x: 14, y: 84 }, 4.6, 3.4, pose, false);
  limb(frame, chest, { x: 66, y: 38 }, { x: 80, y: 30 }, 4, 3.2, pose, true);
  floorBody(frame, head, chest, hip, pose);
}
function spaz(frame, pose) {
  const phase = pose.phase;
  const sc = 1;
  const hip = { x: 46 + phase * 4, y: 64 };
  const chest = { x: 54 - phase * 3, y: 40 };
  const head = { x: 66 + (phase === 1 ? 6 : -4), y: 24 + (phase === 2 ? 6 : 0) };
  tail(frame, hip, sc, pose);
  limb(frame, hip, { x: hip.x - 8, y: 76 }, { x: hip.x - 14, y: 90 }, 5.4, 4, pose, false);
  limb(frame, hip, { x: hip.x + 10, y: 76 }, { x: hip.x + 16, y: 90 }, 5.2, 3.8, pose, false);
  torso(frame, hip, chest, 12, 7, 15, pose);
  const sh = { x: chest.x - 4, y: chest.y + 4 };
  if (phase === 0) {
    limb(frame, sh, { x: 24, y: 28 }, { x: 14, y: 16 }, 4.4, 3.6, pose, true);
    limb(frame, { x: sh.x + 10, y: sh.y }, { x: 84, y: 30 }, { x: 90, y: 18 }, 4.2, 3.4, pose, true);
  } else if (phase === 1) {
    limb(frame, sh, { x: 20, y: 48 }, { x: 10, y: 40 }, 4.4, 3.6, pose, true);
    limb(frame, { x: sh.x + 8, y: sh.y }, { x: 78, y: 18 }, { x: 88, y: 28 }, 4.2, 3.4, pose, true);
  } else {
    limb(frame, sh, { x: 30, y: 18 }, { x: 22, y: 10 }, 4.4, 3.6, pose, true);
    limb(frame, { x: sh.x + 8, y: sh.y }, { x: 80, y: 52 }, { x: 90, y: 64 }, 4.2, 3.4, pose, true);
  }
  face(frame, head, 0.95, { ...pose, wide: 1, shades: 0, tongue: 1 });
  crumbs(frame, head, 1);
  crumbs(frame, { x: head.x - 10, y: head.y + 16 }, 0.8);
}
function outline(frame) {
  const copy = frame.color.slice();
  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const i = (y * S + x) * 4;
      if (copy[i + 3]) continue;
      let touch = false;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (copy[((y + dy) * S + (x + dx)) * 4 + 3]) touch = true;
      }
      if (touch) {
        frame.color[i] = 36;
        frame.color[i + 1] = 18;
        frame.color[i + 2] = 10;
        frame.color[i + 3] = 255;
      }
    }
  }
}
function shag(frame, pose) {
  if (!pose.shag) return;
  for (let y = 2; y < S - 2; y++) {
    for (let x = 2; x < S - 2; x++) {
      const i = (y * S + x) * 4;
      if (frame.color[i + 3]) continue;
      let nx = 0;
      let ny = 0;
      let n = 0;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const j = ((y + dy) * S + (x + dx)) * 4;
        if (frame.color[j + 3] && frame.fur[(y + dy) * S + (x + dx)]) {
          nx += dx;
          ny += dy;
          n++;
        }
      }
      if (n !== 1 || hash(x, y) < 0.42) continue;
      const len = 4 + Math.floor(hash(x + 9, y) * 3);
      for (let k = 1; k <= len; k++) {
        put(frame, x + Math.sign(nx) * k, y + Math.sign(ny) * k, k < 2 ? BLUE[1] : BLUE[0], true);
      }
    }
  }
}
function draw(pose) {
  const frame = empty();
  const full = { muscle: 1, blue: 1, shades: 1, shag: 1, sc: 1, ...pose };
  if (!pose.kind) standing(frame, full);
  else if (pose.kind === 'six') six(frame, full);
  else if (pose.kind === 'windmill') windmill(frame, full);
  else if (pose.kind === 'backspin') backspin(frame, full);
  else if (pose.kind === 'headspin') headspin(frame, full);
  else if (pose.kind === 'baby') baby(frame, full);
  else if (pose.kind === 'airchair') airchair(frame, full);
  else if (pose.kind === 'freeze') freeze(frame, full);
  else if (pose.kind === 'spaz') spaz(frame, full);
  outline(frame);
  shag(frame, full);
  curls(frame, full);
  return frame;
}
function curls(frame, pose) {
  if (pose.blue < 0.75) return;
  for (let y = 2; y < S - 2; y += 3) {
    for (let x = 2; x < S - 2; x += 3) {
      if (!frame.fur[y * S + x] || hash(x, y) < 0.45) continue;
      put(frame, x, y, BLUE[0], true);
      put(frame, x + 1, y, BLUE[0], true);
      put(frame, x + 1, y + 1, BLUE[1], true);
    }
  }
}

if (poses.length !== COLS * ROWS) throw new Error(`expected ${COLS * ROWS} poses, got ${poses.length}`);
const frames = poses.map((pose) => draw(pose));
const sideW = COLS * CELL;
const sideH = ROWS * CELL;
const atlas = Buffer.alloc(sideW * sideH * 4);
const mask = Buffer.alloc(sideW * sideH * 4);
for (let index = 0; index < frames.length; index++) {
  const scaled = await sharp(Buffer.from(frames[index].color), {
    raw: { width: S, height: S, channels: 4 },
  })
    .resize(CELL, CELL, { kernel: 'nearest' })
    .raw()
    .toBuffer();
  const fur = await sharp(Buffer.from(frames[index].fur), {
    raw: { width: S, height: S, channels: 1 },
  })
    .resize(CELL, CELL, { kernel: 'nearest' })
    .raw()
    .toBuffer();
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const src = (y * CELL + x) * 4;
      const dest = ((row * CELL + y) * sideW + col * CELL + x) * 4;
      atlas[dest] = scaled[src];
      atlas[dest + 1] = scaled[src + 1];
      atlas[dest + 2] = scaled[src + 2];
      atlas[dest + 3] = scaled[src + 3];
      if (fur[y * CELL + x]) {
        mask[dest] = 255;
        mask[dest + 1] = 255;
        mask[dest + 2] = 255;
        mask[dest + 3] = 255;
      }
    }
  }
}
const outDir = path.resolve('public/assets/rigby');
const atlasPath = path.join(outDir, 'cookie-blues-v1.webp');
const maskPath = path.join(outDir, 'cookie-blues-mask-v1.webp');
await sharp(atlas, { raw: { width: sideW, height: sideH, channels: 4 } })
  .webp({ lossless: true, effort: 6 })
  .toFile(atlasPath);
await sharp(mask, { raw: { width: sideW, height: sideH, channels: 4 } })
  .webp({ lossless: true, effort: 6 })
  .toFile(maskPath);
const previewDir = '/opt/cursor/artifacts';
await mkdir(previewDir, { recursive: true });
await sharp(atlasPath)
  .resize(1280, 640, { kernel: 'nearest' })
  .png()
  .toFile(path.join(previewDir, 'rigby-cookie-blues-atlas.png'));
const atlasBytes = await readFile(atlasPath);
const maskBytes = await readFile(maskPath);
console.log(
  JSON.stringify(
    {
      frames: poses.map((pose) => pose.id),
      cols: COLS,
      rows: ROWS,
      cell: CELL,
      scale: SCALE,
      atlas: { bytes: atlasBytes.length, sha256: createHash('sha256').update(atlasBytes).digest('hex') },
      mask: { bytes: maskBytes.length, sha256: createHash('sha256').update(maskBytes).digest('hex') },
      total: atlasBytes.length + maskBytes.length,
    },
    null,
    2,
  ),
);
