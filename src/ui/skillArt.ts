import type { SkillRow } from '../systems/skills';

/*
 * The drawn tree behind the skills: a gnarled trunk with two boughs, one limb for every skill. Limbs to skills that
 * were picked carry gilded veins and leaves in the colour of their element, so the tree fills out as a creature grows.
 * Everything is one still SVG, drawn from numbers; nothing in it moves or costs anything while the page is open.
 */

/** The picture is 1000 wide and 420 high, stretched to the page. */
const MIDDLE = 500;
const COLUMN = [142, 247, 350, 450];
const HEIGHT = [212, 194, 184, 190];
const APART = 124;

export interface Growth {
  tier: number;
  row: SkillRow;
  /** Which of the three, -1 for none. */
  picked: number;
  reached: boolean;
  color: string;
}

/** Where a skill hangs. Attack grows to the side where reading begins. */
export function spotOf(tier: number, row: SkillRow, k: number, rtl: boolean) {
  const side = (row === 'attack') === rtl ? 1 : -1;
  return { x: MIDDLE + side * (COLUMN[tier] + (k === 1 ? 6 : -5)), y: HEIGHT[tier] + (k - 1) * APART, side };
}

/** The same bends every time: numbers from a seed. */
function dice(seed: number) {
  let n = seed * 7919 + 13;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}

type P = [number, number];
const f = (n: number) => n.toFixed(1);

/** A limb: thick where it begins, thin where it ends, never quite straight. */
function limb(from: P, to: P, thick: number, thin: number, seed: number) {
  const roll = dice(seed);
  const dx = to[0] - from[0];
  const c1: P = [from[0] + dx * 0.5, from[1] + (to[1] - from[1]) * 0.05];
  const c2: P = [from[0] + dx * 0.55, to[1] - (to[1] - from[1]) * 0.08];
  const left: P[] = [];
  const right: P[] = [];
  const mid: P[] = [];
  const steps = 12;
  let last: P = from;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const wob = Math.sin(t * Math.PI) * (roll() - 0.5) * 5;
    const x = u * u * u * from[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * to[0];
    const y = u * u * u * from[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * to[1] + wob;
    const ax = i ? x - last[0] : c1[0] - from[0] || 0.01;
    const ay = i ? y - last[1] : c1[1] - from[1];
    const len = Math.hypot(ax, ay) || 1;
    const w = (thick + (thin - thick) * Math.pow(t, 0.8)) * (0.88 + roll() * 0.24) * 0.5;
    left.push([x - (ay / len) * w, y + (ax / len) * w]);
    right.push([x + (ay / len) * w, y - (ax / len) * w]);
    mid.push([x, y]);
    last = [x, y];
  }
  const line = (pts: P[]) => pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L');
  return { shape: `M${line(left)}L${line(right.reverse())}Z`, vein: `M${line(mid)}`, mid };
}

function leaf(x: number, y: number, turn: number, size: number, color: string, light: number) {
  return `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(turn)}) scale(${f(size)})" d="M0 0C3-5 9-6 14 0 9 6 3 5 0 0Z" fill="color-mix(in srgb, ${color} ${light}%, #1b1408)"/>`;
}

/** Stars and far mountains behind the whole page: the same for everybody, so they are made once. */
let scenery = '';
export function paintScenery() {
  if (scenery) return scenery;
  const roll = dice(4);
  let stars = '';
  for (let i = 0; i < 120; i++) stars += `<circle cx="${f(roll() * 1000)}" cy="${f(roll() * 330)}" r="${f(0.4 + roll() * roll() * 1.3)}" opacity="${f(0.25 + roll() * 0.6)}"/>`;
  const ridge = (base: number, high: number, seed: number) => {
    const r = dice(seed);
    let d = `M0 420L0 ${base}`;
    for (let x = 0; x <= 1040; x += 26) d += `L${x} ${f(base - Math.abs(Math.sin(x * 0.011 + seed)) * high - r() * 16)}`;
    return `${d}L1040 420Z`;
  };
  scenery =
    `<svg viewBox="0 0 1000 420" preserveAspectRatio="none" aria-hidden="true"><g fill="#cfdcf2">${stars}</g>` +
    `<path d="${ridge(318, 70, 3)}" fill="#1a2737"/><path d="${ridge(346, 48, 8)}" fill="#111b28"/></svg>`;
  return scenery;
}

/** An engraved dial round the creature. */
function paintDial() {
  let ticks = '';
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r = i % 6 ? 178 : 170;
    ticks += `M${f(500 + Math.cos(a) * r)} ${f(190 + Math.sin(a) * r)}L${f(500 + Math.cos(a) * 186)} ${f(190 + Math.sin(a) * 186)}`;
  }
  return `<g fill="none" stroke="#c9a766" opacity=".2"><circle cx="500" cy="190" r="186"/><circle cx="500" cy="190" r="164" stroke-dasharray="2 5"/><circle cx="500" cy="190" r="118"/><path d="${ticks}"/></g>`;
}

export function paintTree(growth: Growth[], rtl: boolean): string {
  const at = (tier: number, row: SkillRow, k: number): P => {
    const s = spotOf(tier, row, k, rtl);
    return [s.x, s.y];
  };
  let dead = '';
  let wood = '';
  let veins = '';
  let leaves = '';
  for (const row of ['attack', 'strategy'] as SkillRow[]) {
    const side = spotOf(0, row, 0, rtl).side;
    let from: P = [MIDDLE + side * 16, 292];
    let alive = true;
    for (const g of growth.filter((x) => x.row === row).sort((a, b) => a.tier - b.tier)) {
      for (let k = 0; k < 3; k++) {
        const seed = g.tier * 10 + k + (row === 'attack' ? 100 : 200);
        const thick = [25, 13, 10, 8][g.tier];
        const one = limb(from, at(g.tier, row, k), g.picked === k ? thick : thick * 0.62, 3, seed);
        if (g.reached) wood += `<path d="${one.shape}"/>`;
        else dead += `<path d="${one.shape}"/>`;
        if (g.picked !== k) continue;
        if (alive) veins += `<path d="${one.vein}"/>`;
        const roll = dice(seed + 50);
        for (let n = 0; n < 17; n++) {
          const p = one.mid[3 + Math.floor(roll() * 10)];
          leaves += leaf(p[0] + (roll() - 0.5) * 12, p[1] + (roll() - 0.5) * 12, roll() * 360, 0.55 + roll() * 0.6, g.color, 45 + roll() * 45);
        }
        for (let n = 0; n < 11; n++) {
          const a = (n / 11) * Math.PI * 2 + roll();
          const p = at(g.tier, row, k);
          leaves += leaf(p[0] + Math.cos(a) * 25, p[1] + Math.sin(a) * 38, (a * 180) / Math.PI + (roll() - 0.5) * 70, 0.7 + roll() * 0.6, g.color, 50 + roll() * 40);
        }
      }
      // with nothing picked the bough goes on through the middle one
      if (g.picked < 0) alive = false;
      from = at(g.tier, row, g.picked < 0 ? 1 : g.picked);
    }
  }
  // the trunk opens round the creature like a frame and stands on its roots
  const trunk =
    'M452 420C476 394 481 366 477 336 473 306 458 290 446 262 432 228 433 170 449 138L455 142C446 176 449 220 461 246 470 266 486 274 500 274 514 274 530 266 539 246 551 220 554 176 545 142L551 138C567 170 568 228 554 262 542 290 527 306 523 336 519 366 524 394 548 420Z';
  const roots = ([[484, 388, 372, 419, 20], [490, 396, 424, 424, 17], [516, 388, 628, 419, 20], [510, 396, 576, 424, 17], [478, 372, 402, 402, 11], [522, 372, 606, 401, 11]] as const)
    .map(([x, y, tx, ty, w], i) => `<path d="${limb([x, y], [tx, ty], w, 2, 900 + i).shape}"/>`)
    .join('');
  const shine = 'M470 412C486 384 484 352 482 336M505 416C508 384 504 350 506 306M462 262C447 232 446 190 455 158M456 270C466 292 482 300 486 320M534 268C548 240 552 200 547 168';
  const bark = 'M489 416C494 384 487 352 489 318 490 304 480 292 470 280M500 418C501 380 497 350 501 300M511 416C506 384 513 352 511 318 510 304 520 292 530 280M479 408C486 380 482 356 482 334M521 408C514 380 518 356 518 334M452 250C442 222 443 186 450 158M548 250C558 222 557 186 550 158';
  return `<svg viewBox="0 0 1000 420" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="skill-bark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d7352"/><stop offset=".55" stop-color="#5f4a33"/><stop offset="1" stop-color="#33271b"/></linearGradient></defs>
    ${paintDial()}
    <g fill="#37404b" opacity=".75">${dead}</g>
    <g fill="#6a5439" stroke="#1a130c" stroke-width="1">${wood}</g>
    <g fill="#46351f" stroke="#1a130c" stroke-width="1">${roots}</g>
    <path d="${trunk}" fill="url(#skill-bark)" stroke="#1a130c" stroke-width="1.5"/>
    <path d="${bark}" fill="none" stroke="#1f160d" stroke-width="1.6" opacity=".7"/>
    <path d="${shine}" fill="none" stroke="#b99a70" stroke-width="1.8" stroke-linecap="round" opacity=".45"/>
    <g fill="none" stroke="#f0cd80" stroke-width="2.4" stroke-linecap="round">${veins}</g>
    ${leaves}</svg>`;
}
