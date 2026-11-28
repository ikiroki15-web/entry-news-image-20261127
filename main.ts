// THE WORLD TODAY — front page of Friday 27 November 2026.
// Draws the whole page procedurally with Node 22 stdlib only.
// Deterministic: no network, no dates, no randomness (hash-based pseudo-random).
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

type RGB = [number, number, number];
const PAPER: RGB = [246, 242, 230];
const INK: RGB = [16, 16, 16];
const RED: RGB = [172, 32, 28];
const BLUE: RGB = [28, 62, 108];
const BLUE_LT: RGB = [122, 152, 192];
const GRAY: RGB = [110, 108, 100];
const LIGHT: RGB = [210, 206, 194];
const SPECK: RGB = [228, 224, 210];
const SKY_DK: RGB = [36, 36, 40];
const SKY_LT: RGB = [150, 146, 136];
const RAIN: RGB = [205, 202, 192];

const img = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  img[i * 3] = PAPER[0];
  img[i * 3 + 1] = PAPER[1];
  img[i * 3 + 2] = PAPER[2];
}

// ---------- deterministic hash ----------
function hash2(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = (h ^ (h >> 16)) >>> 0;
  return h / 4294967295;
}

// ---------- pixel primitives ----------
function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  img[i] = c[0];
  img[i + 1] = c[1];
  img[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) px(xx, yy, c);
  }
}
function hline(x: number, y: number, len: number, c: RGB, th = 1): void {
  for (let t = 0; t < th; t++) rect(x, y + t, len, 1, c);
}
function vline(x: number, y: number, len: number, c: RGB, th = 1): void {
  for (let t = 0; t < th; t++) rect(x + t, y, 1, len, c);
}
function frame(x: number, y: number, w: number, h: number, c: RGB, th = 1): void {
  hline(x, y, w, c, th);
  hline(x, y + h - th, w, c, th);
  vline(x, y, h, c, th);
  vline(x + w - th, y, h, c, th);
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = -ry; y <= ry; y++) {
    const t = 1 - (y * y) / (ry * ry);
    if (t < 0) continue;
    const w = Math.floor(rx * Math.sqrt(t));
    hline(cx - w, cy + y, 2 * w + 1, c);
  }
}
function circle(cx: number, cy: number, r: number, c: RGB): void {
  ellipse(cx, cy, r, r, c);
}
function spiral(cx: number, cy: number, turns: number, r0: number, dr: number, c: RGB): void {
  let px0: number | null = null;
  let py0: number | null = null;
  const steps = 240;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * turns * Math.PI * 2;
    const r = r0 + dr * t;
    const x = Math.round(cx + r * Math.cos(t));
    const y = Math.round(cy + r * Math.sin(t) * 0.55);
    if (px0 !== null && py0 !== null) line(px0, py0, x, y, c);
    px0 = x;
    py0 = y;
  }
}

// Bayer 4x4 ordered dither
const BAYER4: number[][] = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
function ditherFill(
  x: number,
  y: number,
  w: number,
  h: number,
  cDark: RGB,
  cLight: RGB,
  level: (xx: number, yy: number) => number,
): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const b = BAYER4[yy & 3][xx & 3] / 16;
      px(xx, yy, b < level(xx, yy) ? cLight : cDark);
    }
  }
}

// ---------- 5x7 bitmap font (uppercase) ----------
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00001", "00010", "00100", "01000", "10000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
};

function textW(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let col = 0; col < 5; col++) {
        if (row[col] === "1") rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}
function drawTextC(s: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(s, cx - Math.floor(textW(s, scale) / 2), y, scale, c);
}
function drawTextR(s: string, rx: number, y: number, scale: number, c: RGB): void {
  drawText(s, rx - textW(s, scale), y, scale, c);
}
function wrap(s: string, maxW: number, scale: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (textW(t, scale) <= maxW) {
      cur = t;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
function para(s: string, x: number, y: number, maxW: number, scale: number, c: RGB, lh: number): number {
  const lines = wrap(s, maxW, scale);
  for (let i = 0; i < lines.length; i++) drawText(lines[i], x, y + i * lh, scale, c);
  return y + lines.length * lh;
}

// ---------- PNG encoder (filter 0, deflate level 9) ----------
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}
function encodePNG(rgb: Uint8Array, w: number, h: number): Buffer {
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0;
    Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (1 + w * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- newsprint speckle background ----------
for (let i = 0; i < 90000; i++) {
  const x = Math.floor(hash2(i, 7) * W);
  const y = Math.floor(hash2(i, 13) * H);
  px(x, y, SPECK);
}

// ---------- MASTHEAD (inverted black band) ----------
rect(0, 0, W, 116, INK);
drawTextC("THE WORLD TODAY", 512, 14, 9, PAPER);
hline(28, 88, 968, PAPER, 2);
drawText("FRIDAY, 27 NOVEMBER 2026", 28, 96, 2, PAPER);
drawTextC("NEW YORK - LONDON - SINGAPORE", 512, 96, 2, PAPER);
drawTextR("VOL. VIII - NO. 331", 996, 96, 2, PAPER);

// ---------- ticker ----------
drawTextC("ALL STORIES REPORTED ON 27 NOVEMBER 2026", 512, 124, 2, INK);
hline(0, 116, W, INK, 2);
hline(0, 142, W, INK, 1);
// dotted rule under ticker
for (let x = 28; x < 996; x += 10) circle(x, 147, 1, INK);

// ---------- LEAD ART PANEL (storm over New York) ----------
const AX = 28, AY = 150, AW = 520, AH = 240;
frame(AX, AY, AW, AH, INK, 2);
// dithered storm sky: dark at top, lighter toward the horizon
ditherFill(AX + 2, AY + 2, AW - 4, AH - 4, SKY_DK, SKY_LT, (_xx, yy) => {
  const t = (yy - AY) / AH;
  return 0.10 + 0.62 * t;
});
// halftone dot field over the sky: dense ink, storm static
for (let gy = AY + 8; gy < AY + AH - 62; gy += 7) {
  for (let gx = AX + 8; gx < AX + AW - 8; gx += 7) {
    const r = hash2(gx, gy);
    if (r > 0.35) {
      circle(
        gx + Math.floor(hash2(gx, gy + 1) * 3),
        gy + Math.floor(hash2(gx + 2, gy) * 3),
        r > 0.8 ? 2 : 1,
        r > 0.6 ? PAPER : LIGHT,
      );
    }
  }
}
// spiral storm clouds, light on dark sky
spiral(AX + 190, AY + 105, 3.2, 6, 7.5, PAPER);
spiral(AX + 330, AY + 70, 2.2, 4, 6.0, LIGHT);
// rain streaks
for (let i = 0; i < 170; i++) {
  const x0 = AX + 6 + Math.floor(hash2(i, 1) * (AW - 20));
  const y0 = AY + 6 + Math.floor(hash2(i, 2) * (AH - 60));
  const len = 12 + Math.floor(hash2(i, 3) * 10);
  line(x0, y0, x0 + 3, y0 + len, RAIN);
}
// parade balloon (red, striped) buffeted by the storm
const BX = AX + 400, BY = AY + 118;
ellipse(BX, BY, 78, 52, RED);
for (let sx = -60; sx <= 60; sx += 26) {
  for (let yy = -52; yy <= 52; yy++) {
    const dx = sx / 78;
    const dy = yy / 52;
    if (dx * dx + dy * dy <= 1) px(BX + sx, BY + yy, PAPER);
  }
}
line(BX - 40, BY + 44, BX - 12, BY + 84, PAPER);
line(BX + 40, BY + 44, BX + 12, BY + 84, PAPER);
line(BX, BY + 50, BX, BY + 84, PAPER);
rect(BX - 14, BY + 84, 28, 16, INK);
// second small balloon, grey, far left
ellipse(AX + 92, AY + 150, 40, 27, GRAY);
line(AX + 72, AY + 172, AX + 84, AY + 196, PAPER);
line(AX + 112, AY + 172, AX + 100, AY + 196, PAPER);
rect(AX + 80, AY + 196, 24, 12, INK);
// NYC skyline silhouette along the bottom of the panel
let bx = AX + 4;
let bi = 0;
while (bx < AX + AW - 8) {
  const bw = 22 + Math.floor(hash2(bi, 5) * 22);
  const bh = 22 + Math.floor(hash2(bi, 6) * 40);
  rect(bx, AY + AH - 2 - bh, bw, bh, INK);
  for (let wy = AY + AH - bh + 5; wy < AY + AH - 6; wy += 9) {
    for (let wx = bx + 4; wx < bx + bw - 4; wx += 9) {
      if (hash2(wx, wy) > 0.45) rect(wx, wy, 2, 3, PAPER);
    }
  }
  bx += bw + 3;
  bi++;
}
drawText("ILLUSTRATION: STORM OVER NEW YORK", AX, 396, 2, INK);

// ---------- LEAD HEADLINE (right column) ----------
const HX = 572, HW = 424;
drawText("LEAD STORY - NEW YORK", HX, 152, 2, RED);
hline(HX, 172, HW, INK, 2);
const HEAD = ["STORM", "POSTPONES", "100TH MACY'S", "PARADE"];
for (let i = 0; i < HEAD.length; i++) drawText(HEAD[i], HX, 182 + i * 46, 6, INK);
para(
  "FIRST POSTPONEMENT IN A CENTURY AS A THANKSGIVING NOR'EASTER LASHES THE US EAST COAST",
  HX, 372, HW, 2, INK, 17,
);

// ---------- STATS STRIP ----------
const stats: { num: string; label: string; tag?: string }[] = [
  { num: "960,000", label: "CUSTOMERS WITHOUT POWER" },
  { num: "70 MPH", label: "TOP WIND GUSTS" },
  { num: "2.18 IN", label: "RAIN IN CENTRAL PARK", tag: "RECORD" },
];
for (let s = 0; s < 3; s++) {
  const x = 28 + s * 326;
  frame(x, 424, 316, 65, INK, 2);
  for (let yy = 426; yy < 487; yy++) {
    for (let xx = x + 2; xx < x + 314; xx++) {
      if ((xx + yy) % 9 === 0) px(xx, yy, LIGHT);
    }
  }
  drawTextC(stats[s].num, x + 158, 440, 4, INK);
  drawTextC(stats[s].label, x + 158, 472, 2, INK);
  if (stats[s].tag) drawTextR(stats[s].tag, x + 308, 427, 2, RED);
}

// ---------- LEAD BODY (two columns) ----------
hline(28, 496, 968, INK, 2);
const BODY =
  "NEW YORK CALLED OFF THE 100TH MACY'S THANKSGIVING DAY PARADE, MOVING IT TO SATURDAY 28 NOVEMBER AT 8:30 A.M. - THE FIRST POSTPONEMENT IN ITS 100-YEAR HISTORY.";
const bodyLines = wrap(BODY, 470, 2);
const half = Math.ceil(bodyLines.length / 2);
for (let i = 0; i < half; i++) drawText(bodyLines[i], 28, 506 + i * 17, 2, INK);
for (let i = half; i < bodyLines.length; i++) drawText(bodyLines[i], 526, 506 + (i - half) * 17, 2, INK);
hline(28, 564, 968, INK, 1);

// ---------- MIDDLE: EU + HORMUZ ----------
vline(508, 574, 184, INK, 1);
// EU panel
drawText("EUROPE - BRUSSELS", 28, 582, 2, RED);
drawText("EU SUMMIT ENDS WITH", 28, 602, 4, INK);
drawText("NO BUDGET DEAL", 28, 632, 4, INK);
para(
  "LEADERS ENDED THE SUMMIT WITHOUT AGREEMENT ON THE BLOC'S LONG-TERM BUDGET.",
  28, 668, 474, 2, INK, 16,
);
drawText("24 OF 27 BACKED THE DEAL", 28, 706, 2, INK);
for (let i = 0; i < 27; i++) {
  const sx = 50 + i * 16;
  if (i < 24) rect(sx, 722, 14, 14, INK);
  else frame(sx, 722, 14, 14, INK, 1);
}
// HORMUZ panel
drawText("MIDDLE EAST - STRAIT OF HORMUZ", 522, 582, 2, RED);
drawText("TANKER HITS MINE", 522, 602, 4, INK);
drawText("IN STRAIT OF HORMUZ", 522, 632, 4, INK);
para(
  "IRAN'S GUARD NAVY SAYS A TANKER EXPLODED AFTER HITTING A MINE NORTH OF GHAVAM ISLAND. A SECOND TANKER TURNED BACK; UNVERIFIED.",
  522, 668, 474, 2, INK, 16,
);
// strait diagram: halftone water, tanker + blast, second tanker turning back
const DX = 522, DY = 736, DW = 474, DH = 22;
ditherFill(DX, DY, DW, DH, BLUE, BLUE_LT, () => 0.55);
// tanker 1 (hit)
rect(DX + 120, DY + 9, 46, 8, INK);
rect(DX + 152, DY + 3, 8, 6, INK);
// blast starburst above tanker 1
const cx1 = DX + 143, cy1 = DY + 2;
for (let a = 0; a < 8; a++) {
  const ang = (a / 8) * Math.PI * 2;
  line(cx1, cy1, Math.round(cx1 + 12 * Math.cos(ang)), Math.round(cy1 + 12 * Math.sin(ang)), PAPER);
}
circle(cx1, cy1, 3, PAPER);
drawText("MINE", DX + 128, DY - 1, 1, PAPER);
// tanker 2 turning back (U-turn arrow)
rect(DX + 330, DY + 9, 46, 8, INK);
rect(DX + 330, DY + 3, 8, 6, INK);
for (let a = 0; a <= 10; a++) {
  const ang = Math.PI + (a / 10) * Math.PI;
  px(Math.round(DX + 400 + 14 * Math.cos(ang)), Math.round(DY + 11 + 8 * Math.sin(ang)), PAPER);
}
line(DX + 414, DY + 3, DX + 420, DY + 3, PAPER);
line(DX + 420, DY + 3, DX + 416, DY + 0, PAPER);
line(DX + 420, DY + 3, DX + 416, DY + 6, PAPER);
drawText("GHAVAM ISLAND", DX + 210, DY + 7, 1, PAPER);
drawText("TANKER 2 TURNS BACK", DX + 330, DY - 1, 1, PAPER);

// ---------- DIVIDER + BRIEFS HEADER ----------
hline(28, 766, 968, INK, 2);
hline(28, 770, 968, INK, 1);
drawTextC("THE DAY IN BRIEF", 512, 780, 3, INK);
hline(28, 788, 380, INK, 1);
hline(616, 788, 380, INK, 1);

// ---------- 6 BRIEFS (3 cols x 2 rows) ----------
const briefs: { kick: string; head: string; body: string }[] = [
  {
    kick: "GULF",
    head: "HOUTHI STRIKE HITS SAUDI REFINERY",
    body: "ARAMCO REFINERY AT JAZAN HIT; ONE WORKER KILLED.",
  },
  {
    kick: "UKRAINE",
    head: "RUSSIA LAUNCHES 155 DRONES",
    body: "110 OF 155 DRONES DOWNED; ONE MAN KILLED.",
  },
  {
    kick: "GAZA",
    head: "STRIKES KILL 10 IN GAZA",
    body: "TEN PALESTINIANS KILLED, A SENIOR HAMAS OFFICIAL.",
  },
  {
    kick: "HEALTH",
    head: "EBOLA PASSES 12,000 CASES",
    body: "CONGO'S EBOLA OUTBREAK: 12,021 CASES, 5,904 DEATHS.",
  },
  {
    kick: "NEW ZEALAND",
    head: "HUNG PARLIAMENT AFTER FINAL COUNT",
    body: "RULING COALITION HOLDS 65 OF 130 SEATS, ONE SHORT.",
  },
  {
    kick: "EGYPT",
    head: "TANKER FIRE KILLS 31 IN CAIRO",
    body: "RING ROAD TANKER FIRE: 31 KILLED, 21 INJURED.",
  },
];
for (let b = 0; b < 6; b++) {
  const col = b % 3;
  const row = Math.floor(b / 3);
  const x = 28 + col * 326;
  const y = 796 + row * 76;
  drawText(briefs[b].kick, x, y, 2, RED);
  para(briefs[b].head, x, y + 16, 316, 2, INK, 15);
  para(briefs[b].body, x, y + 46, 316, 2, GRAY, 15);
}

// ---------- MARKETS + FOOTER ----------
hline(28, 952, 968, INK, 2);
drawText("SHANGHAI +3.7%", 28, 962, 3, INK);
drawTextC("BRENT $97.71 +1.4%", 512, 962, 3, INK);
drawTextR("GOLD $3,565", 996, 962, 3, INK);
drawText("BEST DAY IN 2 YEARS", 28, 988, 2, GRAY);
drawTextC("ON HORMUZ FEARS", 512, 988, 2, GRAY);
drawTextR("STEADY AFTER 15-MONTH LOW", 996, 988, 2, GRAY);
hline(28, 1006, 968, INK, 1);
drawTextC("SOURCES: REUTERS, AP, ANADOLU, UN FOOD AGENCIES, DRC HEALTH MINISTRY", 512, 1010, 2, GRAY);

// ---------- write ----------
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "out";
fs.mkdirSync(outDir, { recursive: true });
const png = encodePNG(img, W, H);
fs.writeFileSync(path.join(outDir, "entry.png"), png);
console.log("wrote entry.png", png.length, "bytes");
