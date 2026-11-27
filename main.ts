// THE WORLD TODAY — front page for Friday 27 November 2026.
// Pure Node 22 standard library: draws a dense newspaper front page into a
// 1024x1024 RGB buffer and writes it as a deterministic PNG (zlib level 9,
// fixed filter 0, no timestamps, no randomness). Two runs => identical bytes.
//
// Usage: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------- font ----
// 5x7 bitmap font. Each glyph is 7 rows of 5 chars ('#' = ink, '.' = empty).
const FONT = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '....#', '....#', '....#', '....#', '#...#', '.###.'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  a: ['.....', '.###.', '....#', '.####', '#...#', '.####', '.....'],
  b: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
  c: ['.....', '.###.', '#....', '#....', '#....', '.###.', '.....'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  e: ['.....', '.###.', '#...#', '#####', '#....', '.###.', '.....'],
  f: ['..##.', '.#...', '.#...', '####.', '.#...', '.#...', '.#...'],
  g: ['.....', '.####', '#...#', '#...#', '.####', '....#', '.###.'],
  h: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'],
  i: ['.....', '..#..', '.....', '.##..', '..#..', '..#..', '.###.'],
  j: ['.....', '...#.', '.....', '..##.', '...#.', '...#.', '.##..'],
  k: ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.'],
  l: ['.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#...#'],
  n: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#'],
  o: ['.....', '.###.', '#...#', '#...#', '#...#', '.###.', '.....'],
  p: ['.....', '.....', '####.', '#...#', '#...#', '####.', '#....'],
  q: ['.....', '.....', '.####', '#...#', '#...#', '.####', '....#'],
  r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
  s: ['.....', '.####', '#....', '.###.', '....#', '####.', '.....'],
  t: ['.#...', '.#...', '####.', '.#...', '.#...', '.#...', '..##.'],
  u: ['.....', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#'],
  v: ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  w: ['.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  y: ['.....', '.....', '#...#', '#...#', '.####', '....#', '.###.'],
  z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##...', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '..#..', '..#..'],
  ',': ['.....', '.....', '.....', '.....', '.....', '..#..', '..#..'],
  ':': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.....'],
  ';': ['.....', '..#..', '.....', '.....', '.....', '..#..', '..#..'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '/': ['....#', '....#', '...#.', '...#.', '..#..', '.#...', '#....'],
  '%': ['#...#', '#..#.', '...#.', '..#..', '.#...', '#..#.', '#...#'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '&': ['.###.', '#...#', '#...#', '.#.#.', '#..#.', '#.#..', '.##.#'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '*': ['.....', '.#.#.', '..#..', '#####', '..#..', '.#.#.', '.....'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.###.'],
  '[': ['.###.', '.#...', '.#...', '.#...', '.#...', '.#...', '.###.'],
  ']': ['.###.', '...#.', '...#.', '...#.', '...#.', '...#.', '.###.'],
  '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
  '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
  '|': ['..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  '\\': ['#....', '.#...', '..#..', '...#.', '....#', '....#', '....#'],
};

// ---------------------------------------------------------------- png -----
const W = 1024;
const H = 1024;

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePNG(rgb) {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    rgb.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- canvas -----
const PAPER = [246, 241, 227];
const INK = [20, 20, 20];
const RED = [178, 39, 30];
const NAVY = [29, 58, 95];
const GOLD = [176, 138, 30];
const BLUE = [43, 94, 167];
const GREY = [107, 101, 88];
const PANEL = [238, 231, 211];
const GREEN = [30, 122, 60];
const SKY = [196, 216, 232];
const YELLOW = [240, 196, 60];

class Canvas {
  constructor() {
    this.buf = Buffer.alloc(W * H * 3);
    for (let i = 0; i < W * H; i++) {
      this.buf[i * 3] = PAPER[0];
      this.buf[i * 3 + 1] = PAPER[1];
      this.buf[i * 3 + 2] = PAPER[2];
    }
  }
  px(x, y, c) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const o = (y * W + x) * 3;
    this.buf[o] = c[0]; this.buf[o + 1] = c[1]; this.buf[o + 2] = c[2];
  }
  rect(x, y, w, h, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, c);
  }
  hline(x, y, w, c, th = 1) { this.rect(x, y, w, th, c); }
  vline(x, y, h, c, th = 1) { this.rect(x, y, th, h, c); }
  line(x0, y0, x1, y1, c) {
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, x = x0, y = y0;
    for (let n = 0; n < 4000; n++) {
      this.px(x, y, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }
  circle(cx, cy, r, c, fill = true) {
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      for (let x = -half; x <= half; x++) {
        if (fill || Math.abs(Math.sqrt(x * x + y * y) - r) < 1.2) this.px(cx + x, cy + y, c);
      }
    }
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = -ry; y <= ry; y++) {
      const t = 1 - (y * y) / (ry * ry);
      if (t < 0) continue;
      const half = Math.floor(rx * Math.sqrt(t));
      for (let x = -half; x <= half; x++) this.px(cx + x, cy + y, c);
    }
  }
  textWidth(s, scale) { return s.length * 6 * scale - scale; }
  drawText(x, y, s, scale, c, bold = false) {
    let cx = x;
    for (const ch of s) {
      const g = FONT[ch] || FONT['?'];
      for (let r = 0; r < 7; r++) {
        for (let col = 0; col < 5; col++) {
          if (g[r][col] === '#') {
            this.rect(cx + col * scale, y + r * scale, scale, scale, c);
            if (bold) this.rect(cx + col * scale + 1, y + r * scale, scale, scale, c);
          }
        }
      }
      cx += 6 * scale;
    }
    return cx;
  }
  textCenter(x, y, w, s, scale, c, bold = false) {
    this.drawText(x + Math.floor((w - this.textWidth(s, scale)) / 2), y, s, scale, c, bold);
  }
  // Word-wrap into lines of at most maxW px. Returns lines.
  wrap(s, scale, maxW) {
    const words = s.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const trial = cur ? cur + ' ' + w : w;
      if (this.textWidth(trial, scale) <= maxW || !cur) cur = trial;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  // Draw wrapped paragraph; returns y after last line.
  para(x, y, s, scale, maxW, c, lh = null, bold = false) {
    const lines = this.wrap(s, scale, maxW);
    const step = lh || Math.round(9 * scale);
    for (const ln of lines) this.drawText(x, y, ln, scale, c, bold), y += step;
    return y;
  }
  rule(x, y, w, c, th = 2) { this.rect(x, y, w, th, c); }
}

// ------------------------------------------------------------- helpers ----
function kicker(cv, x, y, s, c = RED) { cv.drawText(x, y, s, 2, c, true); }
function headline(cv, x, y, s, scale, maxW, c = INK) {
  return cv.para(x, y, s, scale, maxW, c, Math.round(8.5 * scale), true);
}

// ============================================================== page ======
const cv = new Canvas();
const MX = 28;                 // page margin
const RX = W - MX;             // right edge (996)
const CW = RX - MX;            // content width (968)

// --- top black bar -------------------------------------------------------
cv.rect(0, 0, W, 12, INK);
cv.drawText(MX, 22, 'No. 332', 1, GREY);
cv.textCenter(MX, 22, CW, 'EST. 2019  -  INDEPENDENT  -  FREE OF FEAR OR FAVOUR', 1, GREY);
cv.drawText(RX - cv.textWidth('PRICE $2.00', 1), 22, 'PRICE $2.00', 1, GREY);

// --- masthead ------------------------------------------------------------
cv.drawText(MX + 217, 34, 'THE WORLD TODAY', 6, INK, true);
cv.rule(MX, 82, CW, INK, 3);
cv.rule(MX, 87, CW, INK, 1);
cv.drawText(MX, 94, 'FRIDAY, 27 NOVEMBER 2026', 2, RED, true);
cv.textCenter(MX, 94, CW, 'NEW YORK - LONDON - SINGAPORE', 2, INK);
cv.drawText(RX - cv.textWidth('VOL. VIII  -  No. 331', 2), 94, 'VOL. VIII  -  No. 331', 2, INK);
cv.rule(MX, 114, CW, INK, 2);



// --- lead headline -------------------------------------------------------
let y = 122;
y = headline(cv, MX, y, "STORM POSTPONES", 5, CW);
y = headline(cv, MX, y, "100TH MACY'S PARADE", 5, CW);
y += 4;
y = cv.para(MX, y, "First postponement in a century as a Thanksgiving nor'easter lashes the US East Coast", 2, CW, NAVY, 17, true);
y += 4;

// --- lead: text column (left) + balloon art (right) ----------------------
const leadY = y;
const leadW = 470;             // text column width
const artX = MX + leadW + 16;  // 514
const artW = RX - artX;        // 482
const artH = 190;
const artY = leadY;

let ty = leadY;
ty = cv.para(MX, ty, "New York called off the 100th Macy's Thanksgiving Day Parade, moving it to Saturday 28 November at 8:30 a.m. - the first postponement in its 100-year history.", 2, leadW, INK, 17);
ty += 4;
ty = cv.para(MX, ty, "The storm brought gusts of up to 70 mph, coastal flooding and the wettest Thanksgiving on record in Central Park, where 2.18 inches of rain fell.", 2, leadW, INK, 17);

// stat boxes under the lead text
const statY = ty + 6;
const statW = Math.floor((leadW - 16) / 3);
const stats = [
  ['960,000', 'customers', 'without power'],
  ['70 mph', 'top wind', 'gusts'],
  ['2.18 in', 'rain in Central', 'Park, a record'],
];
for (let i = 0; i < 3; i++) {
  const sx = MX + i * (statW + 8);
  cv.rect(sx, statY, statW, 50, PANEL);
  cv.rule(sx, statY, statW, RED, 3);
  cv.drawText(sx + 8, statY + 8, stats[i][0], 2, RED, true);
  cv.drawText(sx + 8, statY + 27, stats[i][1], 1, INK);
  cv.drawText(sx + 8, statY + 37, stats[i][2], 1, INK);
}

// --- balloon illustration (right) ---------------------------------------
cv.rect(artX, artY, artW, artH, SKY);
cv.rect(artX, artY, artW, 3, NAVY);
// skyline
cv.rect(artX, artY + artH - 40, artW, 40, [90, 104, 122]);
const skyline = [[0, 22, 34, 18], [40, 15, 26, 25], [72, 26, 30, 14], [108, 12, 24, 28], [138, 20, 34, 20], [178, 15, 26, 25], [210, 24, 30, 16], [246, 10, 24, 30], [276, 19, 30, 21], [312, 14, 26, 26], [344, 22, 34, 18], [378, 12, 26, 28], [410, 20, 32, 20], [448, 15, 34, 25]];
for (const [ox, oy, ow, oh] of skyline) cv.rect(artX + ox, artY + artH - 40 - oy, ow, oy + oh, [70, 82, 100]);
// rain (diagonal streaks)
for (let i = 0; i < 40; i++) {
  const rx = artX + ((i * 53) % (artW - 8)) + 4;
  const ry = artY + 8 + ((i * 37) % 120);
  cv.line(rx, ry, rx - 6, ry + 12, [120, 150, 180]);
}
// big balloon: yellow oval with red stripes
const bx = artX + 190, by = artY + 96;
cv.ellipse(bx, by, 118, 66, YELLOW);
for (const dx of [-70, -30, 10, 50]) {
  for (let yy = -62; yy <= 62; yy += 4) {
    const half = Math.floor(118 * Math.sqrt(Math.max(0, 1 - (yy * yy) / (66 * 66))));
    if (Math.abs(dx) < half) cv.rect(bx + dx - 4, by + yy, 8, 4, RED);
  }
}
// balloon face: two eyes + smile
cv.circle(bx - 34, by - 12, 7, INK);
cv.circle(bx + 30, by - 12, 7, INK);
for (let a = 0; a <= 10; a++) {
  const ang = Math.PI * (0.15 + (0.7 * a) / 10);
  cv.px(bx - 26 + Math.round(40 * Math.cos(ang)), by + 8 + Math.round(24 * Math.sin(ang)), INK);
  cv.px(bx - 26 + Math.round(40 * Math.cos(ang)), by + 9 + Math.round(24 * Math.sin(ang)), INK);
}
// ropes down to the street
cv.line(bx - 60, by + 56, bx - 90, artY + artH - 40, INK);
cv.line(bx + 55, by + 56, bx + 85, artY + artH - 40, INK);
// wind swirls
for (const [wx, wy] of [[artX + 36, artY + 30], [artX + 420, artY + 40], [artX + 60, artY + 130]]) {
  cv.circle(wx, wy, 10, [255, 255, 255], false);
  cv.circle(wx, wy, 5, [255, 255, 255], false);
}
// gold "100" badge
cv.circle(artX + 62, artY + 52, 30, GOLD);
cv.circle(artX + 62, artY + 52, 26, [255, 255, 255], false);
cv.drawText(artX + 37, artY + 41, '100', 3, NAVY, true);
// "moved to Saturday" tag
cv.rect(artX + artW - 254, artY + artH - 32, 246, 24, RED);
cv.drawText(artX + artW - 244, artY + artH - 27, 'NOW SATURDAY 28 NOV', 2, [255, 255, 255], true);
// caption
cv.drawText(artX, artY + artH + 8, 'A parade balloon under wraps in Manhattan.', 1, GREY);
cv.drawText(artX, artY + artH + 19, 'The 100th parade steps off at 8:30 a.m. on Saturday.', 1, GREY);

const afterLead = Math.max(statY + 50, artY + artH + 28);

// --- Europe & the Gulf: two panels ---------------------------------------
let py = afterLead + 6;
cv.rule(MX, py, CW, INK, 2);
py += 10;
const panelY = py;
const panelH = 178;
const halfW = Math.floor((CW - 16) / 2);

// EU panel (left)
const euX = MX;
cv.rect(euX, panelY, halfW, panelH, PANEL);
cv.rule(euX, panelY, halfW, NAVY, 3);
kicker(cv, euX + 12, panelY + 10, 'EUROPE  -  BRUSSELS', NAVY);
headline(cv, euX + 12, panelY + 28, 'EU SUMMIT ENDS WITH NO BUDGET DEAL', 3, halfW - 24);
cv.para(euX + 12, panelY + 86, "Leaders left Brussels with neither the 2028-34 budget nor a final decision on a 45bn euro loan for Ukraine in 2027. Talks resume in December.", 2, halfW - 176, INK, 15);
// EU stars circle graphic (right side of panel)
const ex = euX + halfW - 88, ey = panelY + 128;
cv.circle(ex, ey, 40, NAVY);
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
  cv.circle(ex + Math.round(29 * Math.cos(a)), ey + Math.round(29 * Math.sin(a)), 4, GOLD);
}
cv.drawText(ex - 22, ey - 8, '24/27', 2, [255, 255, 255], true);

// Hormuz panel (right)
const hzX = MX + halfW + 16;
cv.rect(hzX, panelY, halfW, panelH, PANEL);
cv.rule(hzX, panelY, halfW, RED, 3);
kicker(cv, hzX + 12, panelY + 10, 'MIDDLE EAST  -  STRAIT OF HORMUZ', RED);
headline(cv, hzX + 12, panelY + 28, 'TANKER HITS MINE IN STRAIT OF HORMUZ', 3, halfW - 24);
cv.para(hzX + 12, panelY + 86, "Iran's Guard navy says a tanker exploded after hitting a mine north of Ghavam Island. A second tanker turned back; unverified.", 2, halfW - 176, INK, 15);
// strait diagram (right side of panel)
const dx0 = hzX + halfW - 158, dy0 = panelY + 98;
cv.rect(dx0, dy0, 146, 76, SKY);
cv.rect(dx0, dy0, 50, 76, [214, 196, 160]);       // land north
cv.rect(dx0 + 96, dy0, 50, 76, [214, 196, 160]); // land south
cv.drawText(dx0 + 6, dy0 + 5, 'IRAN', 1, INK, true);
cv.drawText(dx0 + 106, dy0 + 60, 'OMAN', 1, INK, true);
// tanker in the channel
cv.rect(dx0 + 55, dy0 + 38, 34, 9, INK);
cv.rect(dx0 + 61, dy0 + 29, 9, 9, RED);
// explosion starburst above the tanker
const sx0 = dx0 + 72, sy0 = dy0 + 20;
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  cv.line(sx0, sy0, sx0 + Math.round(13 * Math.cos(a)), sy0 + Math.round(13 * Math.sin(a)), RED);
}
cv.circle(sx0, sy0, 5, GOLD);
cv.drawText(dx0 + 58, dy0 + 52, 'MINE', 1, RED, true);

py = panelY + panelH + 10;

// --- The World in Brief ----------------------------------------------------
cv.rule(MX, py, CW, INK, 2);
py += 8;
cv.drawText(MX, py, 'THE WORLD IN BRIEF', 3, INK, true);
cv.drawText(RX - cv.textWidth('SIX MORE STORIES FROM FRIDAY', 2), py + 4, 'SIX MORE STORIES FROM FRIDAY', 2, GREY);
py += 24;

const briefs = [
  ['GULF', 'HOUTHI STRIKE HITS SAUDI REFINERY', 'Houthis hit the Aramco refinery at Jazan; one worker killed.'],
  ['UKRAINE', 'RUSSIA LAUNCHES 155 DRONES', 'Air defences downed 110 of 155 drones overnight; one man was killed.'],
  ['GAZA', 'STRIKES KILL 10 IN GAZA', 'Israeli strikes killed ten Palestinians, a senior Hamas official.'],
  ['HEALTH', 'EBOLA PASSES 12,000 CASES', "Congo's Ebola outbreak reached 12,021 cases and 5,904 deaths."],
  ['NEW ZEALAND', 'HUNG PARLIAMENT AFTER FINAL COUNT', 'The ruling coalition holds 65 of 130 seats, one short of a majority.'],
  ['EGYPT', 'TANKER FIRE KILLS 31 IN CAIRO', "Fuel tanker fire on Cairo's Ring Road killed 31 and injured 21."],
];
const bw = Math.floor((CW - 32) / 3);
const bh = 96;
for (let i = 0; i < 6; i++) {
  const bx = MX + (i % 3) * (bw + 16);
  const by = py + Math.floor(i / 3) * (bh + 8);
  cv.vline(bx - 1, by + 2, bh - 4, RED, 3);
  kicker(cv, bx + 10, by, briefs[i][0]);
  const byy = headline(cv, bx + 10, by + 15, briefs[i][1], 2, bw - 10);
  cv.para(bx + 10, byy + 2, briefs[i][2], 2, bw - 10, INK, 14);
}
py += 2 * bh + 8 + 8;

// --- Markets strip ---------------------------------------------------------
cv.rule(MX, py, CW, INK, 2);
py += 8;
cv.drawText(MX, py, 'MARKETS', 2, INK, true);
const bars = [
  ['SHANGHAI', '+3.7%', 'best day in 2 years', GREEN, 74],
  ['BRENT', '$97.71', '+1.4% on Hormuz fears', GREEN, 40],
  ['GOLD', '$3,565', 'steady after 15-month low', GREY, 22],
];
let barX = MX + 110;
for (const [name, val, note, col, bhgt] of bars) {
  cv.drawText(barX, py, name, 2, INK, true);
  cv.drawText(barX, py + 16, val, 2, col, true);
  cv.rect(barX, py + 32, 120, 8, [220, 214, 196]);
  cv.rect(barX, py + 32, bhgt, 8, col);
  cv.drawText(barX, py + 42, note, 1, GREY);
  barX += 200;
}
py += 50;
py = cv.para(MX, py, 'ALSO TODAY: Trump presses Putin - Spain votes Sunday - Indonesia mine toll 13.', 2, CW, INK, 15);
py += 4;

// --- footer ----------------------------------------------------------------
cv.rule(MX, py, CW, INK, 1);
py += 6;
cv.textCenter(MX, py, CW, 'SOURCES: REUTERS, AP, ANADOLU, UN FOOD AGENCIES, DRC HEALTH MINISTRY  -  ALL STORIES REPORTED ON 27 NOVEMBER 2026', 1, GREY);

// ============================================================== write =====
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), encodePNG(cv.buf));
