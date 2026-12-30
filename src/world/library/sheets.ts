import * as THREE from 'three';
import { CROSSWORD, OPEN_BOOK } from '../../data/library';
import { REALISTIC } from '../../rendering/quality';
import { seeded } from '../desert/land';
import { RIBBON } from './land';

/**
 * What is written on the two big sheets of paper people walk on: the open page (a story in the hand of very big
 * people, with a painted letter, a picture, and the ribbon in the fold) and the crossword in the glade. Both are drawn
 * once, when the region is built. The letters belong to no alphabet; nobody has to read them, in any language.
 */

type Ctx = CanvasRenderingContext2D;
const INKED = '#33241a', RED = '#8c1f1c', BLUE = '#1f4470', GOLD = '#b98a35';

/** A word of the big readers: strokes, hooks and dots. */
function word(g: Ctx, r: () => number, x: number, y: number, s: number, n: number): number {
  for (let i = 0; i < n; i++) {
    const k = Math.floor(r() * 7), tall = r() < 0.2 ? -0.55 : 0;
    g.beginPath();
    if (k === 0) { g.arc(x + s * 0.3, y - s * 0.34, s * 0.28, 0, 6.3); }
    else if (k === 1) { g.moveTo(x + s * 0.1, y); g.lineTo(x + s * 0.1, y - s * (0.7 - tall)); g.moveTo(x + s * 0.1, y - s * 0.45); g.quadraticCurveTo(x + s * 0.55, y - s * 0.8, x + s * 0.52, y); }
    else if (k === 2) { g.arc(x + s * 0.3, y - s * 0.34, s * 0.28, 0.7, 5.4); }
    else if (k === 3) { g.moveTo(x + s * 0.12, y - s * 0.66); g.lineTo(x + s * 0.12, y - s * 0.1); g.quadraticCurveTo(x + s * 0.3, y + s * 0.06, x + s * 0.5, y - s * 0.14); g.moveTo(x + s * 0.52, y - s * 0.66); g.lineTo(x + s * 0.5, y); }
    else if (k === 4) { g.moveTo(x + s * 0.3, y); g.lineTo(x + s * 0.3, y - s * (0.7 - tall)); g.moveTo(x + s * 0.08, y - s * 0.62); g.lineTo(x + s * 0.54, y - s * 0.62); }
    else if (k === 5) { g.moveTo(x + s * 0.5, y - s * 0.62); g.quadraticCurveTo(x, y - s * 0.7, x + s * 0.3, y - s * 0.34); g.quadraticCurveTo(x + s * 0.62, y - s * 0.02, x + s * 0.06, y - s * 0.03); }
    else { g.moveTo(x + s * 0.06, y - s * 0.64); g.lineTo(x + s * 0.3, y - s * 0.02); g.lineTo(x + s * 0.55, y - s * 0.64); if (tall) g.lineTo(x + s * 0.3, y + s * 0.3); }
    g.stroke();
    x += s * 0.68;
  }
  return x;
}
/** Lines of text from x0 to x1, justified more or less, the last one short. */
function lines(g: Ctx, r: () => number, x0: number, x1: number, y: number, step: number, count: number, s: number, last = 0.55): number {
  g.strokeStyle = INKED; g.lineWidth = s * 0.13; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < count; i++, y += step) {
    const end = i === count - 1 ? x0 + (x1 - x0) * last : x1;
    let x = x0;
    while (x < end - s) { const n = Math.max(1, Math.min(9, 1 + Math.floor(r() * 8), Math.floor((end - x) / (s * 0.68)))); x = word(g, r, x, y, s, n) + s * 0.55; }
  }
  return y;
}
function paperOn(g: Ctx, r: () => number, w: number, h: number): void {
  g.fillStyle = '#d9c9a6'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, q = (0.02 + r() * 0.12) * w, c = r(); const a = g.createRadialGradient(x, y, 0, x, y, q); a.addColorStop(0, c < 0.6 ? 'rgba(150,112,58,0.06)' : 'rgba(255,246,220,0.09)'); a.addColorStop(1, 'rgba(150,112,58,0)'); g.fillStyle = a; g.fillRect(x - q, y - q, q * 2, q * 2); }
  g.lineWidth = 1; for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(110,84,50,${0.05 + r() * 0.08})`; const x = r() * w, y = r() * h, a = r() * 6.3, q = 4 + r() * 16; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.stroke(); }
}
/** A maple leaf of `s` pixels round x, y. */
function leaf(g: Ctx, x: number, y: number, s: number, turn: number, fill: string): void {
  g.save(); g.translate(x, y); g.rotate(turn); g.beginPath();
  const half: [number, number][] = [[0, -0.52], [0.09, -0.32], [0.20, -0.36], [0.17, -0.18], [0.38, -0.26], [0.36, -0.14], [0.52, -0.10], [0.36, 0.04], [0.38, 0.14], [0.18, 0.13], [0.20, 0.24], [0.02, 0.20], [0.02, 0.50]];
  half.forEach(([a, b], i) => (i ? g.lineTo(a * s, b * s) : g.moveTo(a * s, b * s))); [...half].reverse().forEach(([a, b]) => g.lineTo(-a * s, b * s));
  g.closePath(); g.fillStyle = fill; g.fill(); g.restore();
}

/** The two leaves of the open book on one canvas: x across both, y from the far end (north) to the near one. */
function drawPages(px: number): HTMLCanvasElement {
  const c = document.createElement('canvas'), W = px, H = Math.round((px * OPEN_BOOK.d) / OPEN_BOOK.w), g = c.getContext('2d')!, r = seeded(300), m = px / OPEN_BOOK.w; // m = pixels in a metre
  c.width = W; c.height = H;
  paperOn(g, r, W, H);
  // borders: a double line, red corners, a wreath of leaves
  for (const s of [0, 1]) {
    const x0 = s ? W / 2 + 1.7 * m : 1.5 * m, x1 = s ? W - 1.5 * m : W / 2 - 1.7 * m, y0 = 1.5 * m, y1 = H - 1.5 * m;
    g.strokeStyle = RED; g.lineWidth = 0.07 * m; g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.strokeStyle = GOLD; g.lineWidth = 0.035 * m; g.strokeRect(x0 + 0.16 * m, y0 + 0.16 * m, x1 - x0 - 0.32 * m, y1 - y0 - 0.32 * m);
    for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { g.fillStyle = '#d9c9a6'; g.beginPath(); g.arc(x, y, 0.55 * m, 0, 6.3); g.fill(); leaf(g, x, y, 1.05 * m, Math.atan2(y - H / 2, x - (x0 + x1) / 2) + 1.57, RED); }
    const tx0 = x0 + 0.8 * m, tx1 = x1 - 0.8 * m, s1 = 0.36 * m, step = 0.86 * m;
    if (!s) {
      // left: a painted letter, then the story
      g.fillStyle = BLUE; g.fillRect(tx0, y0 + 0.9 * m, 3.4 * m, 3.6 * m); g.strokeStyle = GOLD; g.lineWidth = 0.12 * m; g.strokeRect(tx0, y0 + 0.9 * m, 3.4 * m, 3.6 * m);
      for (let i = 0; i < 9; i++) leaf(g, tx0 + (0.5 + r() * 2.4) * m, y0 + (1.4 + r() * 2.6) * m, (0.5 + r() * 0.3) * m, r() * 6, i % 2 ? '#c4642a' : '#a8322a');
      g.strokeStyle = '#efdcae'; g.lineWidth = 0.42 * m; g.lineCap = 'round'; g.beginPath(); g.arc(tx0 + 1.7 * m, y0 + 2.7 * m, 1.05 * m, 0.9, 5.5); g.moveTo(tx0 + 1.7 * m, y0 + 1.7 * m); g.lineTo(tx0 + 1.7 * m, y0 + 3.7 * m); g.stroke();
      lines(g, r, tx0 + 3.9 * m, tx1, y0 + 1.6 * m, step, 4, s1, 1);
      let y = lines(g, r, tx0, tx1, y0 + 1.6 * m + step * 4, step, 9, s1); y = lines(g, r, tx0 + 0.9 * m, tx1, y + 0.3 * m, step, 1, s1, 1); lines(g, r, tx0, tx1, y, step, Math.floor((y1 - 1.0 * m - y) / step), s1);
    } else {
      // right: a picture: a chair, a lamp, a big somebody reading to a small somebody with round eyes
      const p0 = y0 + 0.9 * m, ph = 9.6 * m, pw = tx1 - tx0; g.strokeStyle = INKED; g.lineWidth = 0.06 * m; g.strokeRect(tx0, p0, pw, ph); g.save(); g.beginPath(); g.rect(tx0, p0, pw, ph); g.clip();
      g.fillStyle = '#cfae72'; g.fillRect(tx0, p0, pw, ph); for (let i = 0; i < 46; i++) { g.strokeStyle = 'rgba(90,50,26,0.35)'; g.lineWidth = (0.02 + r() * 0.06) * m; const x = tx0 + r() * pw; g.beginPath(); g.moveTo(x, p0); g.bezierCurveTo(x + (r() - 0.5) * m, p0 + 3 * m, x + (r() - 0.5) * m, p0 + 6 * m, x + (r() - 0.5) * 0.6 * m, p0 + ph); g.stroke(); }
      for (let i = 0; i < 70; i++) leaf(g, tx0 + r() * pw, p0 + r() * r() * ph * 0.7, (0.45 + r() * 0.5) * m, r() * 6, ['#a8322a', '#c4642a', '#8a2520', '#c98f36'][i % 4]);
      const cx = tx0 + pw * 0.46, by = p0 + ph; g.fillStyle = '#2c5a45'; g.beginPath(); g.ellipse(cx, by - 3.2 * m, 3.3 * m, 4.6 * m, 0, 0, 6.3); g.fill(); g.fillStyle = '#23493a'; for (const e of [-1, 1]) { g.beginPath(); g.ellipse(cx + e * 3.0 * m, by - 1.6 * m, 0.9 * m, 2.5 * m, 0, 0, 6.3); g.fill(); }
      g.fillStyle = '#7a4a8a'; g.beginPath(); g.ellipse(cx, by - 1.9 * m, 2.0 * m, 2.7 * m, 0, 0, 6.3); g.fill(); g.fillStyle = '#e0b48c'; g.beginPath(); g.arc(cx, by - 5.3 * m, 1.05 * m, 0, 6.3); g.fill(); g.fillStyle = '#e8e2d6'; g.beginPath(); g.arc(cx, by - 5.8 * m, 1.12 * m, 3.3, 6.1); g.fill();
      g.strokeStyle = INKED; g.lineWidth = 0.07 * m; for (const e of [-1, 1]) { g.beginPath(); g.arc(cx + e * 0.40 * m, by - 5.2 * m, 0.28 * m, 0, 6.3); g.stroke(); } g.fillStyle = '#efe4c6'; g.fillRect(cx - 1.7 * m, by - 3.3 * m, 3.4 * m, 1.5 * m); g.strokeRect(cx - 1.7 * m, by - 3.3 * m, 1.7 * m, 1.5 * m); g.strokeRect(cx, by - 3.3 * m, 1.7 * m, 1.5 * m);
      const ox = cx + 3.0 * m, oy = by - 4.7 * m; g.fillStyle = '#8a5a34'; g.beginPath(); g.ellipse(ox, oy, 0.62 * m, 0.85 * m, 0, 0, 6.3); g.fill(); for (const e of [-1, 1]) { g.fillStyle = '#f2e6c4'; g.beginPath(); g.arc(ox + e * 0.25 * m, oy - 0.35 * m, 0.24 * m, 0, 6.3); g.fill(); g.fillStyle = '#1c1410'; g.beginPath(); g.arc(ox + e * 0.22 * m, oy - 0.33 * m, 0.11 * m, 0, 6.3); g.fill(); } g.fillStyle = GOLD; g.beginPath(); g.moveTo(ox - 0.08 * m, oy - 0.2 * m); g.lineTo(ox + 0.08 * m, oy - 0.2 * m); g.lineTo(ox, oy + 0.05 * m); g.fill();
      g.restore();
      const y = p0 + ph + 1.1 * m, n = Math.floor((y1 - 1.0 * m - y) / step); lines(g, r, tx0, tx1, y, step, n - 3, s1, 0.32);
      // three dots, and then nothing more
      g.fillStyle = INKED; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(tx0 + (pw * 0.32) + (0.9 + i * 0.5) * m, y + (n - 4) * step - 0.05 * m, 0.09 * m, 0, 6.3); g.fill(); }
    }
  }
  // the shade of the fold, and the ribbon in it
  const fold = g.createLinearGradient(W / 2 - 2.4 * m, 0, W / 2 + 2.4 * m, 0); fold.addColorStop(0, 'rgba(70,46,22,0)'); fold.addColorStop(0.5, 'rgba(60,38,18,0.55)'); fold.addColorStop(1, 'rgba(70,46,22,0)'); g.fillStyle = fold; g.fillRect(W / 2 - 2.4 * m, 0, 4.8 * m, H);
  const hw = RIBBON.half * m, end = 6.4 * m; // it ends where the warden stands
  g.beginPath(); g.moveTo(W / 2 - hw, H); g.lineTo(W / 2 - hw, end - 1.2 * m); g.lineTo(W / 2, end + 0.5 * m); g.lineTo(W / 2 + hw, end - 1.2 * m); g.lineTo(W / 2 + hw, H); g.closePath(); g.save(); g.shadowColor = 'rgba(40,24,10,0.6)'; g.shadowBlur = 0.3 * m; g.fillStyle = '#24487a'; g.fill(); g.restore(); g.save(); g.clip();
  for (let y = 0; y < H; y += 3) { const k = 0.5 + 0.5 * Math.sin((y / m) * 0.74); g.fillStyle = `rgba(${k > 0.5 ? '120,170,225' : '4,12,34'},${Math.abs(k - 0.5) * 0.22})`; g.fillRect(W / 2 - hw, y, hw * 2, 3); }
  g.fillStyle = '#b08436'; for (const e of [-1, 1]) { g.fillRect(W / 2 + e * hw * 0.865 - hw * 0.065, 0, hw * 0.13, H); g.fillRect(W / 2 + e * hw * 0.75 - hw * 0.015, 0, hw * 0.03, H); } g.fillStyle = '#24487a'; for (let y = 0; y < H / m; y += 1.11) for (const e of [-1, 1]) { const x = W / 2 + e * hw * 0.865, q = 0.1 * m; g.beginPath(); g.moveTo(x, y * m - q * 1.6); g.lineTo(x + q, y * m); g.lineTo(x, y * m + q * 1.6); g.lineTo(x - q, y * m); g.fill(); }
  g.restore();
  // leaves that were blown onto the page and pressed there
  for (let i = 0; i < 40; i++) { const x = r() * W, y = r() < 0.5 ? r() * 2.4 * m : H - r() * 2.4 * m, at = r() < 0.5 ? x : r() < 0.5 ? r() * 1.4 * m : W - r() * 1.4 * m; leaf(g, at, at === x ? y : r() * H, (0.28 + r() * 0.14) * m, r() * 6, ['#8f2a1c', '#b4531f', '#c08a34', '#6f3a1e'][i % 4]); }
  return c;
}

/** The crossword: eleven by eleven, most of it done. */
function drawCrossword(px: number): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, r = seeded(77), n = 11, e = px * 0.07, q = (px - e * 2) / n;
  c.width = c.height = px; paperOn(g, r, px, px);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = e + i * q, y = e + j * q, black = (i % 2 === 1 && j % 2 === 1) || (i * 7 + j * 5) % 13 === 4 || ((n - 1 - i) * 7 + (n - 1 - j) * 5) % 13 === 4;
    if (black) { g.fillStyle = '#2a211c'; g.fillRect(x, y, q, q); continue; }
    g.fillStyle = 'rgba(250,242,220,0.5)'; g.fillRect(x, y, q, q);
    if (r() < 0.3) { g.fillStyle = INKED; g.font = `${Math.round(q * 0.26)}px serif`; g.fillText(String(1 + ((i * 3 + j * 5) % 29)), x + q * 0.06, y + q * 0.27); }
    if (r() < 0.62) { g.strokeStyle = r() < 0.75 ? BLUE : RED; g.lineWidth = q * 0.075; g.lineCap = 'round'; word(g, r, x + q * 0.20, y + q * 0.86, q * 0.86, 1); }
  }
  g.strokeStyle = '#2a211c'; g.lineWidth = Math.max(1, px * 0.002); for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(e + i * q, e); g.lineTo(e + i * q, px - e); g.moveTo(e, e + i * q); g.lineTo(px - e, e + i * q); g.stroke(); } g.lineWidth *= 3; g.strokeRect(e, e, px - e * 2, px - e * 2);
  // the ring a mug left
  g.strokeStyle = 'rgba(110,62,24,0.30)'; g.lineWidth = px * 0.012; g.beginPath(); g.arc(px * 0.74, px * 0.24, px * 0.13, 0.3, 6.0); g.stroke();
  return c;
}

export interface Sheets { group: THREE.Group; dispose(): void }
/** Both sheets, lying where they belong. */
export function createSheets(phone: boolean): Sheets {
  const group = new THREE.Group(), all: { dispose(): void }[] = [];
  const sheet = (canvas: HTMLCanvasElement, geo: THREE.BufferGeometry, name: string): void => {
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = phone ? 4 : 12;
    const mat = new THREE.MeshStandardMaterial({ map, color: REALISTIC ? 0xc4bdb0 : 0xffffff, roughness: 0.93, metalness: 0 }), m = new THREE.Mesh(geo, mat);
    m.name = name; m.receiveShadow = true; m.renderOrder = 1; m.matrixAutoUpdate = false; group.add(m); all.push(map, mat, geo);
  };
  // the leaves of the book are level where people walk and bend down at their outer edges and into the fold
  const nx = phone ? 40 : 72, geo = new THREE.PlaneGeometry(OPEN_BOOK.w, OPEN_BOOK.d, nx, 1).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)), edge = Math.max(0, x - (OPEN_BOOK.w / 2 - 1.5)) / 1.5; p.setY(i, 0.012 - 0.22 * edge * edge - 0.05 * Math.exp(-x * x * 3)); }
  geo.computeVertexNormals(); geo.translate(OPEN_BOOK.x, 0, OPEN_BOOK.z);
  sheet(drawPages(phone ? 1024 : 2048), geo, 'OpenPage');
  const s = CROSSWORD.size, cg = new THREE.PlaneGeometry(s, s, 14, 14).rotateX(-Math.PI / 2), q = cg.attributes.position;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i) / s + 0.5, z = q.getZ(i) / s + 0.5, curl = Math.max(0, x + (1 - z) - 1.62) / 0.38; q.setY(i, 0.035 + 0.9 * curl * curl + 0.02 * Math.sin(x * 9 + z * 4)); q.setX(i, q.getX(i) - curl * curl * 0.5); q.setZ(i, q.getZ(i) + curl * curl * 0.5); }
  cg.computeVertexNormals(); cg.rotateY(0.16); cg.translate(CROSSWORD.x, 0, CROSSWORD.z);
  sheet(drawCrossword(phone ? 512 : 1024), cg, 'Crossword');
  return { group, dispose() { for (const d of all) d.dispose(); } };
}
