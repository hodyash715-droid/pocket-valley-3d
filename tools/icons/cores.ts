/*
 * The things in the middle of the skill pictures, each painted round the point 0,0 in a square of about 44.
 * `m` is the paint of the element. Other paints: gold, steel, wood, cream, red, dark.
 */
const INK = '#1a0f12';
type Paint = string;
const gold = 'url(#g)', steel = 'url(#s)', wood = 'url(#w)', cream = 'url(#c)', red = 'url(#r)', dark = 'url(#k)', leafy = 'url(#l)';

export const disc = '<rect width="64" height="64" fill="url(#bg)"/>';
export function gradients([light, mid, deep, ground, edge]: string[]): string {
  const g = (id: string, a: string, b: string, c: string) =>
    `<linearGradient id="${id}" x1=".2" y1="0" x2=".75" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".48" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  return (
    `<radialGradient id="bg" cx=".5" cy=".42" r=".72"><stop offset="0" stop-color="${mid}"/><stop offset=".42" stop-color="${ground}"/><stop offset="1" stop-color="${edge}"/></radialGradient>` +
    g('m', light, mid, deep) + g('g', '#fff2b8', '#f2b93b', '#a8660f') + g('s', '#ffffff', '#b9c6d4', '#5c6c80') + g('w', '#e0ab72', '#a56a3a', '#5b3218') +
    g('c', '#ffffff', '#fbecd0', '#cfae86') + g('r', '#ff9c86', '#e2402f', '#8d1620') + g('k', '#6d7488', '#383d50', '#14161f') + g('l', '#dcf58c', '#62b844', '#22702f')
  );
}

/** An outlined, shaded shape. */
const S = (d: string, p: Paint) => `<path d="${d}" fill="${p}" stroke="${INK}" stroke-width="2.4"/>`;
/** Light falling on it, and its shadow side. */
const L = (d: string, o = 0.5) => `<path d="${d}" fill="#fff" opacity="${o}"/>`;
const D = (d: string, o = 0.25) => `<path d="${d}" fill="#1a0510" opacity="${o}"/>`;
/** A drawn line; `B` is a band of paint with an outline of its own. */
const T = (d: string, w = 1.8, c = INK, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
const B = (d: string, w: number, p: Paint) => T(d, w + 4.4) + T(d, w, p);
const O = (x: number, y: number, r: number, p: Paint) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${p}" stroke="${INK}" stroke-width="2.2"/>`;
const G = (move: string, inner: string) => `<g transform="${move}">${inner}</g>`;
const round = (count: number, draw: (i: number, turn: number) => string) => Array.from({ length: count }, (_, i) => draw(i, (i * 360) / count)).join('');
const star = (points: number, out: number, inn: number) =>
  'M' + Array.from({ length: points * 2 }, (_, i) => { const a = (i / points) * Math.PI - Math.PI / 2, r = i % 2 ? inn : out; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join('L') + 'Z';

const flame = (m: Paint) =>
  S('M2-24C4-13 18-9 18 6 18 16 10 23 0 23S-18 16-18 6C-18-2-14-7-10-12-9-7-7-4-4-3-5-11-3-18 2-24Z', m) +
  '<path d="M1-5C3 1 10 4 10 11A10 9.500 0 0 1-10 11C-10 6-7 3-5 0-3 3-2 4 0 4-1 1 0-2 1-5Z" fill="#fff3a8" opacity=".9"/>' + L('M-14 5C-14 0-12-3-10-5-10 0-11 6-9 12-12 11-14 9-14 5Z', 0.45);
const drop = (m: Paint) => S('M0-24C8-11 17-3 17 7A17 16 0 0 1-17 7C-17-3-8-11 0-24Z', m) + L('M-3-13C-9-5-13 1-12 8-11 13-8 15-5 16-9 8-7-2-3-13Z', 0.6) + D('M5 21C13 17 14 8 12 0 18 8 17 18 5 21Z');
const leaf = (m: Paint) => S('M-19 21C-25-3-10-21 21-22 23 6 9 23-13 17Z', m) + D('M-14 16C0 4 12-8 21-22 23 6 9 22-13 17Z', 0.18) + T('M-22 24C-10 6 2-5 13-14M-9 6-10-7M-1-2-1-13M-6 5 8 6M3-5 14-4', 1.8, INK, 0.65);
const bolt = (m: Paint) => S('M8-25-17 5H-3L-8 25 18-7H3Z', m) + L('M5-18-11 2H-6L4-9Z', 0.6);
const boulder = (m: Paint) => S('M-20 9-14-11 2-20 17-12 21 8 11 20H-11Z', m) + L('M-14-11 2-20 6-7-7-1Z', 0.45) + D('M6-7 17-12 21 8 11 20 3 8Z', 0.28) + T('M-7-1 3 8-1 14M6-7 3 8', 1.6, INK, 0.6);
const crystal = (m: Paint) => S('M0-25 13-11 9 22H-9L-13-11Z', m) + S('M13-2 23 5 20 22H9Z', m) + S('M-13 1-22 8-19 22H-9Z', m) + L('M0-25-13-11-9 22-3 22-4-9Z', 0.45) + T('M-13-11-4-9 13-11M-4-9-3 22', 1.4, INK, 0.5);
const swirl = (m: Paint) => B('M-20-9H5A8 8 0 1 0-3-17', 5, m) + B('M-22 2H12A8 8 0 1 1 4 10', 5, m) + B('M-14 13H-5A6 6 0 1 1-11 19', 4.4, m);
const gear = (m: Paint) => {
  const d = 'M' + Array.from({ length: 32 }, (_, i) => { const a = ((i + 0.5) / 32) * Math.PI * 2, r = Math.floor(i / 2) % 2 ? 16.5 : 23; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join('L') + 'Z';
  return S(d, m) + L('M-15-9A18 18 0 0 1 8-15L5-9A11 11 0 0 0-9-5Z', 0.55) + O(0, 0, 7.5, dark) + T('M-3-3A4.500 4.500 0 0 1 2-4', 1.6, '#fff', 0.6);
};
const paw = (m: Paint) => S('M0 0C8 0 16 9 14 16 12 22 6 19 0 19S-12 22-14 16C-16 9-8 0 0 0Z', m) + round(4, (i) => `<ellipse cx="${[-17, -7, 7, 17][i]}" cy="${[-2, -13, -13, -2][i]}" rx="5.4" ry="7.4" transform="rotate(${[-24, -8, 8, 24][i]} ${[-17, -7, 7, 17][i]} ${[-2, -13, -13, -2][i]})" fill="${m}" stroke="${INK}" stroke-width="2.4"/>`) + L('M-8 7C-5 3 0 2 4 3 0 5-5 8-8 13Z', 0.55);
const heart = (m: Paint) => S('M0 21C-16 10-22 1-22-7-22-15-16-19-11-19-6-19-2-16 0-12 2-16 6-19 11-19 16-19 22-15 22-7 22 1 16 10 0 21Z', m) + L('M-17-6C-17-11-14-14-10-14-13-10-14-5-13 1-16-1-17-4-17-6Z', 0.7);
const berry = (m: Paint) => T('M-8 3C-6-10 0-17 8-20M10 5C10-6 9-14 8-20', 2.6) + S('M8-20C-2-26-13-23-17-15-7-12 2-13 8-20Z', leafy) + O(-9, 10, 10.5, m) + O(11, 11, 9.5, m) + L('M-15 8A7 7 0 0 1-9 3L-10 6A5 5 0 0 0-13 10ZM6 9A6 6 0 0 1 11 5L10 8A4 4 0 0 0 8 11Z', 0.75);
const cloud = (m: Paint) => S('M-13 14C-26 14-26-3-14-4-14-17 5-21 9-9 20-13 27 13 12 14Z', m) + L('M-10-6C-8-13 0-15 4-10-1-11-6-8-7-3Z', 0.7) + D('M-20 9C-8 13 8 12 20 5 19 12 15 14 12 14H-13C-17 14-19 12-20 9Z', 0.18);
const sun = (m: Paint) => S(star(12, 24, 15.5), gold) + O(0, 0, 12, m) + L('M-8-2A8 8 0 0 1 0-8L-1-5A5 5 0 0 0-5-1Z', 0.8);
const face = (mouth: string) => (m: Paint) => O(0, 0, 21, m) + L('M-16-4A16 16 0 0 1-2-17L-3-12A11 11 0 0 0-11-3Z', 0.55) + mouth;
const flower = (m: Paint) => round(7, (_, a) => G(`rotate(${a.toFixed(0)})`, `<ellipse cx="0" cy="-14" rx="7.200" ry="10" fill="${m}" stroke="${INK}" stroke-width="2.2"/><path d="M-2-20Q-3-14-1-9" stroke="#fff" stroke-width="2" fill="none" opacity=".5" stroke-linecap="round"/>`)) + O(0, 0, 8, gold);
const umbrella = (m: Paint) => B('M0-14V14C0 22 10 22 10 15', 2.6, wood) + S('M-23 2C-21-13-11-21 0-21S21-13 23 2C19-3 12-3 8 2 5-3-5-3-8 2-12-3-19-3-23 2Z', m) + T('M-8 2C-7-9-3-17 0-21 3-17 7-9 8 2', 1.6, INK, 0.6) + L('M-18-4C-15-12-9-16-5-17-9-13-11-8-12-3Z', 0.5);
const wing = (m: Paint) => S('M-20 21C-22-6-7-22 22-22 20-14 15-11 11-10 14-9 16-9 17-8 13-1 8 1 3 1 6 2 7 3 8 4 1 12-7 13-14 12Z', m) + T('M-15 10C-10-3-1-11 11-15M-8 8C-3 6 0 4 3 1M-3-1C2-4 7-6 11-10', 1.6, INK, 0.55) + L('M-16 4C-14-8-4-17 10-18-2-13-10-5-13 6Z', 0.45);
const hat = (m: Paint) => S('M-13 9-15-20C-6-24 6-24 15-20L13 9Z', dark) + S('M-14-1-13 9H13L14-1C5 2-5 2-14-1Z', m) + S('M-24 9C-10 4 10 4 24 9 24 20-24 20-24 9Z', dark) + L('M-10-17-9-4-6-3-6-19Z', 0.35);
const book = (m: Paint) => S('M-22-17C-13-21-5-20 0-15 5-20 13-21 22-17V17C13 14 5 15 0 20-5 15-13 14-22 17Z', m) + S('M-18-14C-11-17-5-16 0-11V15C-5 11-11 10-18 12ZM18-14C11-17 5-16 0-11V15C5 11 11 10 18 12Z', cream) + T('M-14-7-5-5M-14-1-5 1M-14 5-5 7M14-7 5-5M14-1 5 1M14 5 5 7', 1.4, INK, 0.45);
const star5 = (m: Paint) => S(star(5, 24, 10.5), m) + L('M0-24 0 0-6-8.500ZM-23-7.500 0 0-10 3ZM-14 19.500 0 0 0 10.500Z', 0.45);
const shield = (m: Paint) => S('M0-24C8-19 14-18 20-18 21 4 14 17 0 24-14 17-21 4-20-18-14-18-8-19 0-24Z', gold) + S('M0-16C5-13 10-12 13-12 13 3 9 11 0 16-9 11-13 3-13-12-10-12-5-13 0-16Z', m) + L('M0-16C-5-13-10-12-13-12-13 3-9 11 0 16Z', 0.35);
const sword = (m: Paint) => G('rotate(45)', S('M-5.500 8V-20L0-28 5.500-20V8Z', steel) + L('M-3 7V-20L0-25V7Z', 0.6) + S('M-13 7H13V13H-13Z', m) + S('M-3.500 13H3.500V23H-3.500Z', wood) + O(0, 25, 4, gold));
const fish = (m: Paint) => S('M12 0 24-13C22-4 22 4 24 13Z', m) + S('M-23 1C-14-16 7-16 16 0 7 17-14 17-23 1Z', m) + L('M-15-3C-9-10 0-11 7-7-1-7-8-4-13 1Z', 0.55) + O(-12, -1, 3.4, cream) + T('M-3-8C1-3 1 4-3 9M4-6C7-2 7 3 4 7', 1.6, INK, 0.5);
const speech = (m: Paint) => S('M-22-17H22V9H2L-9 21-8 9H-22Z', m) + L('M-19-14H12L-19-4Z', 0.4) + S('M-3.500-14H4.500L3-2H-2Z', red) + O(0.5, 3.5, 3, red);
const snow = (m: Paint) => round(6, (_, a) => G(`rotate(${a})`, B('M0 0V-22M0-13-6-19M0-13 6-19', 2.8, m)));
const ribbon = (m: Paint) => B('M-22-10C-10-24-4 6 8-8S20-4 22-14', 7, m) + B('M-20 14C-8 0-2 26 10 10S20 14 22 6', 7, m) + T('M-20-11C-10-21-4 5 7-8', 1.6, '#fff', 0.5);
const nut = (m: Paint) => S('M-12-20H12L23 0 12 20H-12L-23 0Z', m) + L('M-12-20H12L8-12H-8L-14 0-23 0Z', 0.5) + O(0, 0, 9, dark) + T('M-5-3A6 6 0 0 1 2-6', 1.8, '#fff', 0.5);
const pot = (m: Paint) => T('M-6-17C-10-22-3-23-6-28M5-17C1-22 8-23 5-28', 2.4, '#fff', 0.7) + B('M16-4C26-6 26 9 15 8', 3, m) + S('M-19-10H18C18 8 13 19 0 19S-19 8-19-10Z', m) + S('M-21-13H20V-7H-21Z', cream) + L('M-14-4C-14 5-11 11-7 14-9 7-10 1-9-4Z', 0.5);

export const CORES = {
  flame, drop, leaf, bolt, boulder, crystal, swirl, gear, paw, heart, berry, cloud, sun, flower, umbrella, wing, hat, book, shield, sword, fish, speech, snow, ribbon, nut, pot,
  star: star5,
  burst: (m: Paint) => S(star(11, 25, 14), m) + S(star(9, 14, 7), cream),
  wave: (m: Paint) => S('M-24 16C-24-8-10-22 6-22 17-22 23-14 21-6 16-13 6-12 5-3 4 6 14 9 24 8V20H-24Z', m) + T('M-18 14C-17-4-7-15 5-16M-10 15C-9 4-5-3 0-6', 2.6, '#fff', 0.65) + O(17, -14, 2.6, cream),
  bubbles: (m: Paint) => O(-7, 5, 14, m) + O(12, -11, 9, m) + O(14, 13, 6, m) + L('M-17 3A10 10 0 0 1-8-5L-9-1A7 7 0 0 0-13 4ZM6-12A6 6 0 0 1 11-17L11-14A4 4 0 0 0 9-11Z', 0.85),
  claw: (m: Paint) => ['-14 2', '0 0', '14 -2'].map((p) => G(`translate(${p})`, S('M-5-22C5-12 8 6 4 22-4 10-8-8-5-22Z', m) + L('M-3-15C2-7 4 4 3 13-2 4-4-6-3-15Z', 0.55))).join(''),
  fist: (m: Paint) => S('M-20-4C-21-13-13-16-9-13-8-20 2-20 3-14 6-19 14-17 14-11 19-14 23-9 22-4V6C22 17 13 22 2 22-12 22-19 13-20-4Z', m) + T('M-9-13V-2M3-14V-3M14-11V-3', 1.8, INK, 0.7) + S('M-20 0C-10-4 3-2 5 3 7 9-2 11-8 9Z', m) + L('M-17-6C-17-10-14-11-12-10V-3Z', 0.5),
  jaws: (m: Paint) => S('M-24-5C-20-24-7-20 0-15 7-20 20-24 24-5 25 12 12 25 0 25S-25 12-24-5Z', m) + S('M-18-5C-13-14-6-11 0-9 6-11 13-14 18-5 18 8 9 17 0 17S-18 8-18-5Z', dark) + S('M-17-6C-13-13-6-11 0-9 6-11 13-13 17-6L13 5 8-5 4 2 0-6-4 2-8-5-13 5Z', cream) + S('M-13 11-9 3-5 11 0 6 5 11 9 3 13 11C9 17-9 17-13 11Z', cream),
  foot: (m: Paint) => S('M-13-23H6V-2C10 6 23 4 23 16H-14C-16 4-12-8-13-23Z', m) + S('M-16 15H24V22H-16Z', dark) + S('M-15-24H8V-17H-15Z', cream) + L('M-9-14H-4V6L-10 10Z', 0.4) + T('M4 1 9-2M7 6 13 2', 2, cream),
  horn: (m: Paint) => S('M-22 9C-2 11 14-2 21-25 27 0 12 24-14 23Z', cream) + T('M-9 9-4 22M2 5 9 17M11-3 18 7M17-13 22-6', 2, INK, 0.5) + S('M-23 6-12 7-11 25-22 22Z', m),
  feather: wing,
  sunrise: (m: Paint) => S('M-5 6-11 24-3 18 0 26 3 18 11 24 5 6Z', m) + S('M-3 2C-9-14-18-20-25-19-23-15-24-12-26-9-22-8-22-5-23-2-19-2-18 0-19 4-13 2-9 6-4 9ZM3 2C9-14 18-20 25-19 23-15 24-12 26-9 22-8 22-5 23-2 19-2 18 0 19 4 13 2 9 6 4 9Z', m) + S('M0-22C5-20 6-14 4-9 8-2 6 8 0 11-6 8-8-2-4-9-6-14-5-20 0-22Z', m) + S('M-1.500-22-5-28 0-25 5-28 1.500-22Z', gold) + O(0, -14, 1.6, dark),
  hands: (m: Paint) => heart(m) + G('translate(9 8) scale(.5)', heart(gold)),
  arrow: (m: Paint) => G('rotate(45)', B('M0 22V-10', 4, wood) + S('M0-27 10-9H-10Z', m) + S('M-2 12-9 18V26L-2 21ZM2 12 9 18V26L2 21Z', m)),
  crown: (m: Paint) => S('M-22 15-24-12-11-1 0-20 11-1 24-12 22 15Z', gold) + S('M-22 12H22V20H-22Z', gold) + O(0, 5, 4.6, m) + O(-24, -13, 3, m) + O(24, -13, 3, m) + O(0, -21, 3.2, m) + L('M-19-4-18 9-12 9-11 3Z', 0.6),
  target: (m: Paint) => O(0, 0, 22, m) + O(0, 0, 14.5, cream) + O(0, 0, 7.5, red) + T('M0-27V-17M0 17V27M-27 0H-17M17 0H27', 3.4) + L('M-17-6A18 18 0 0 1-5-17L-5-15A15 15 0 0 0-15-6Z', 0.6),
  eye: (m: Paint) => S('M-24 0C-13-17 13-17 24 0 13 17-13 17-24 0Z', cream) + O(0, 0, 11, m) + O(0, 0, 5, dark) + L('M-6-6A8 8 0 0 1 0-8L0-4A4 4 0 0 0-4-2Z', 0.95) + T('M-17-14-20-20M0-18V-25M17-14 20-20', 2.6),
  burr: (m: Paint) => S(star(14, 25, 14), m) + O(0, 0, 11, m) + L('M-7-2A7 7 0 0 1 0-7L0-4A4 4 0 0 0-4 0Z', 0.7),
  hammer: (m: Paint) => G('rotate(-38)', S('M-3.500-8H3.500V27H-3.500Z', wood) + S('M-17-22H12C18-22 21-18 21-12V-6H-17Z', steel) + S('M-10-22H-3V-6H-10Z', m) + L('M-15-19H12L-15-15Z', 0.7)),
  wrench: (m: Paint) => G('rotate(40)', S('M-4-4V20A5 5 0 0 0 6 20V-4C13-8 14-20 7-26V-14H-5V-26C-12-20-11-8-4-4Z', steel) + S('M-4 5H6V15H-4Z', m) + L('M-8-19C-8-12-5-9-2-7L-1 4H-2V-4C-7-7-10-13-8-19Z', 0.6)),
  magnet: (m: Paint) => S('M-20-20H-7V3A7 7 0 0 0 7 3V-20H20V3A20 20 0 0 1-20 3Z', red) + S('M-20-21H-7V-11H-20ZM7-21H20V-11H7Z', steel) + L('M-16-8V4C-16 10-13 14-9 17-11 12-12 8-12 3V-8Z', 0.45) + T('M-3-19 3-13M3-23-3-9', 2, m),
  bell: (m: Paint) => B('M0-26V-18', 3, gold) + S('M-19 13C-13 7-14-3-11-11-8-18 8-18 11-11 14-3 13 7 19 13Z', gold) + S('M-16 4C-6 8 6 8 16 4L19 13H-19Z', m) + O(0, 18, 4.6, dark) + L('M-7-12C-10-5-9 0-10 4L-5 5C-5-1-5-8-3-13Z', 0.7) + T('M-24-6C-26 0-26 5-24 10M24-6C26 0 26 5 24 10', 2, '#fff', 0.75),
  key: (m: Paint) => G('rotate(45)', S('M-3-2H3V25H12V18H9V14H3Z', gold) + O(0, -11, 13, gold) + O(0, -11, 6, m) + T('M-9-13A9 9 0 0 1-1-20', 2, '#fff', 0.8)),
  clock: (m: Paint) => S('M-17-14-22-20-15-26-9-20ZM17-14 22-20 15-26 9-20Z', m) + O(0, 1, 21, m) + O(0, 1, 15, cream) + T('M0-9V1L7 6', 3) + T('M0-12V-11M0 13V14M-12 1H-11M12 1H11', 2.4, INK, 0.6),
  broom: (m: Paint) => G('rotate(40)', S('M-2.500-28H2.500V4H-2.500Z', wood) + S('M-7 2H7L14 26C5 22-5 22-14 26Z', gold) + S('M-8 1H8V8H-8Z', m) + T('M-6 10-8 20M0 10V20M6 10 8 20', 1.6, INK, 0.5)),
  mushroom: (m: Paint) => S('M-7-2C-5 8-9 15-10 21H10C9 15 5 8 7-2Z', cream) + S('M-24 2C-24-14-12-23 0-23S24-14 24 2C10 7-10 7-24 2Z', m) + O(-9, -9, 4, cream) + O(7, -13, 3.4, cream) + O(14, -3, 3, cream) + L('M-20-3C-18-12-11-17-5-18-11-13-14-8-15-1Z', 0.4),
  acorn: (m: Paint) => S('M-15-4H15C15 11 6 19 0 24-6 19-15 11-15-4Z', wood) + S('M-19-4C-19-15-9-19 0-19S19-15 19-4C8 0-8 0-19-4Z', m) + B('M0-19C0-23 3-26 6-26', 2, wood) + L('M-10 0C-10 7-7 12-4 15-5 9-6 5-6 0Z', 0.5) + T('M-12-9-6-3M-3-15 6-3M6-15 14-6M12-9 6-3M3-15-6-3M-6-15-14-6', 1.3, INK, 0.4),
  cake: (m: Paint) => S('M-22 0 6-18C15-17 22-10 22-2V18H-22Z', cream) + S('M-22 0 6-18C15-17 22-10 22-2 8 2-8 3-22 0Z', m) + S('M-22 7H22V11H-22Z', red) + O(3, -17, 5, red) + L('M-14-1 4-13C-1-7-6-3-14-1Z', 0.5),
  sock: (m: Paint) => S('M-9-24H11V-1C10 7 0 10-4 18-9 26-24 21-21 12-19 5-10 4-9-2Z', m) + S('M-11-25H13V-16H-11Z', cream) + S('M-21 12C-20 7-16 5-13 4-8 8-5 13-5 19-10 25-23 21-21 12Z', cream) + T('M-9-9H11M-9-4H11', 2.4, INK, 0.45),
  pillow: (m: Paint) => S('M-23-15C-15-12 15-12 23-15 18-6 18 6 23 15 15 12-15 12-23 15-18 6-18-6-23-15Z', m) + L('M-16-9C-6-7 6-7 14-9 4-4-8-2-14 5-13-1-14-5-16-9Z', 0.6) + T('M-6-1C-3 1 3 1 6-1M0 0V6', 1.8, INK, 0.5),
  ball: (m: Paint) => O(-3, 5, 18, dark) + S('M5-14 13-10 9-3 2-8Z', steel) + B('M10-10C12-20 20-20 22-15', 2, wood) + G('translate(23 -17) scale(.34)', S(star(8, 24, 10), m)) + T('M-15 1A13 13 0 0 1-5-8', 3, '#fff', 0.7),
  match: (m: Paint) => G('rotate(24)', S('M-3-4H3V27H-3Z', wood) + G('translate(0 -10) scale(.68)', flame(m))),
  popcorn: (m: Paint) => O(-11, -10, 8, cream) + O(2, -16, 9, cream) + O(13, -8, 8, cream) + O(1, -6, 8, cream) + S('M-18-4H18L13 23H-13Z', red) + S('M-7-4H-1L-1 23H-5ZM8-4H13L9 23H5Z', cream) + G('translate(0 9) scale(.24)', S(star(5, 24, 10), m)),
  confetti: (m: Paint) => S('M-22 22-9-8 9 10Z', m) + `<ellipse cx="0" cy="1" rx="12.500" ry="5" transform="rotate(45)" fill="${dark}" stroke="${INK}" stroke-width="2.200"/>` + O(4, -17, 3, red) + O(19, -3, 3, gold) + S('M11-22 17-20 15-14 9-16Z', leafy) + S('M18-15 24-17 24-10Z', cream) + B('M4-6C8-12 12-8 16-14', 1.8, gold) + L('M-19 18-8-3-5 0Z', 0.5),
  lamp: (m: Paint) => B('M-9-17C-9-27 9-27 9-17', 2.4, steel) + S('M-13-17H13L9-11H-9Z', dark) + S('M-12-11H12V12H-12Z', m) + S('M-15 12H15V20H-15Z', dark) + G('translate(0 2) scale(.36)', flame('#fff3a8')) + L('M-10-9H-5V10H-10Z', 0.4),
  mirror: (m: Paint) => S('M-4 11H4V26H-4Z', gold) + `<ellipse cx="0" cy="-7" rx="17" ry="20" fill="${gold}" stroke="${INK}" stroke-width="2.4"/><ellipse cx="0" cy="-7" rx="11.500" ry="14.500" fill="${m}" stroke="${INK}" stroke-width="1.800"/>` + L('M-7-4 3-19 7-16-4 0ZM-1 2 8-11 9-7 2 4Z', 0.6),
  door: (m: Paint) => S('M-17 23V-12C-17-26 17-26 17-12V23Z', steel) + S('M-11 23V-10C-11-19 11-19 11-10V23Z', m) + T('M-4-16V23M4-16V23', 1.6, INK, 0.45) + O(6, 6, 2.6, gold) + L('M-9 20V-9C-9-13-7-15-5-16V20Z', 0.3),
  anchor: (m: Paint) => B('M0-23.500A5 5 0 1 1-.1-23.500', 3, steel) + T('M0-13V19M-10-7H10', 8) + T('M-19 5C-18 16-8 20 0 20S18 16 19 5', 8) + T('M0-13V19M-10-7H10', 3.8, steel) + T('M-19 5C-18 16-8 20 0 20S18 16 19 5', 3.8, m) + S('M-24 9-19-3-12 8ZM24 9 19-3 12 8Z', m),
  boat: (m: Paint) => S('M0-24 15 3H-15Z', cream) + L('M0-24V3H-15Z', 0.6) + S('M-25 2-11 5 0 1 11 5 25 2 14 19H-14Z', m) + T('M-23 23C-17 19-12 27-6 23S6 27 12 23 20 25 23 23', 2.4, '#fff', 0.7),
  coin: (m: Paint) => O(5, 7, 15, gold) + O(-5, -6, 17, gold) + O(-5, -6, 11.5, m) + G('translate(-5 -6) scale(.34)', S(star(5, 24, 10), gold)) + T('M-18-9A14 14 0 0 1-8-20', 2.2, '#fff', 0.8),
  rope: (m: Paint) => B('M-4 20C-24 18-26-8-6-14 14-20 26-4 17 7 9 16-8 13-10 3-11-6 2-10 8-3', 5.4, m) + B('M-4 20C6 21 14 18 22 23', 5.4, m) + S('M-9 15H1V26H-9Z', leafy) + T('M-18 12-13 8M-20 1-14 0M-15-9-11-5M-3-16-2-10M9-13 6-8M18-4 12-3M16 7 11 4M7 13 5 8M-4 11-2 6M10 23 12 17', 1.7, INK, 0.6),
  volcano: () => S('M-25 21-8-10H8L25 21Z', dark) + S('M-9-11C-5-7 5-7 9-11L15 2C11 0 10 8 6 9 4 4 1 4 0 14-4 14-3 3-6 4-9 6-10 1-14 1Z', red) + G('translate(0 -14) scale(.62)', flame(red)) + L('M-7-7-20 17-15 17-8 2Z', 0.25),
  battery: (m: Paint) => G('rotate(18)', S('M-5-26H5V-20H-5Z', steel) + S('M-13-21H13V23H-13Z', dark) + S('M-13-8H13V23H-13Z', m) + L('M-10-18H-5V20H-10Z', 0.35) + G('translate(0 7) scale(.48)', bolt(cream))),
  ring: (m: Paint) => B('M0-15.500A15.500 15.500 0 1 1-.1-15.500', 10, cream) + ['M-6-14.300A15.500 15.500 0 0 1 6-14.300', 'M14.300-6A15.500 15.500 0 0 1 14.300 6', 'M6 14.300A15.500 15.500 0 0 1-6 14.300', 'M-14.300 6A15.500 15.500 0 0 1-14.300-6'].map((d) => B(d, 9, m)).join(''),
  mountain: (m: Paint) => S('M4-1 13-12 26 20H0Z', m) + S('M-26 20-6-22 13 20Z', m) + S('M-13-7-6-22 1-7-3-10-6-5-10-10Z', cream) + D('M-6-22 13 20H-2Z', 0.22),
  moon: (m: Paint) => S('M6-23C-14-21-24-2-15 13-7 26 13 25 21 11 5 16-9-3 6-23Z', m) + L('M-3-17C-14-10-17 3-11 12-13 1-11-9-3-17Z', 0.6) + G('translate(14 -9) scale(.3)', S(star(5, 24, 10), gold)),
  sleep: (m: Paint) => B('M-20-3H-2L-20 18H-1', 5, m) + B('M5-21H18L5-6H19', 3.8, m),
  coil: (m: Paint) => B('M-12 13C16 20 18 8-12 8', 4.6, m) + B('M-12 3C16 10 18-2-12-2', 4.6, m) + B('M-12-7C16 0 18-12-12-12', 4.6, m) + S('M-18-24H18V-16H-18ZM-18 18H18V26H-18Z', steel),
  letter: (m: Paint) => S('M-23-15H23V16H-23Z', cream) + S('M-23-15 0 5 23-15Z', cream) + T('M-23 16-6 0M23 16 6 0', 1.6, INK, 0.5) + O(0, 4, 6.5, m) + G('translate(0 4) scale(.15)', heart(red)),
  hourglass: (m: Paint) => S('M-14-19H14C14-6 4-4 4 0S14 6 14 19H-14C-14 6-4 4-4 0S-14-6-14-19Z', steel) + S('M-9-9H9C7-4 2-3 0 2-2-3-7-4-9-9ZM-11 18C-9 9 9 9 11 18Z', m) + S('M-18-25H18V-18H-18ZM-18 18H18V25H-18Z', wood),
  gift: (m: Paint) => S('M-19-3H19V22H-19Z', m) + S('M-22-11H22V-2H-22Z', m) + S('M-4-11H4V22H-4Z', gold) + S('M0-11C-4-24-18-24-14-15-12-11-5-11 0-11ZM0-11C4-24 18-24 14-15 12-11 5-11 0-11Z', gold) + L('M-16 1H-8V19H-16Z', 0.35),
  trumpet: (m: Paint) => S('M-23-4H2C10-5 14-11 18-17H22V17H18C14 11 10 5 2 4H-23Z', gold) + S('M16-17H22V17H16C19 6 19-6 16-17Z', m) + S('M-12-10H-8V9H-12ZM-4-10H0V9H-4Z', steel) + L('M-20-2H3C8-3 11-6 14-10L13-6C10-1 6 0 2 0H-20Z', 0.6),
  note: (m: Paint) => B('M-9 13V-17L15-22V8', 3.6, m) + S('M-10-20 17-26V-17L-10-11Z', m) + `<ellipse cx="-14" cy="15" rx="8" ry="6" transform="rotate(-18 -14 15)" fill="${m}" stroke="${INK}" stroke-width="2.400"/><ellipse cx="10" cy="10" rx="8" ry="6" transform="rotate(-18 10 10)" fill="${m}" stroke="${INK}" stroke-width="2.400"/>`,
  bee: (m: Paint) => S('M-3-7C-14-26 2-28 3-9ZM4-9C10-28 24-20 9-6Z', cream) + S('M-22 5C-20-10 10-14 19 3 14 19-18 20-22 5Z', gold) + S('M-9-7C-6 0-6 9-9 15L-2 16C1 8 1-2-2-9ZM5-7C8 0 8 8 5 14L11 11C13 6 13 1 11-4Z', dark) + O(-16, 2, 2.4, dark) + G('translate(20 5) scale(.2)', S(star(6, 24, 9), m)),
  tooth: (m: Paint) => S('M-17-15C-10-23-4-16 0-16S10-23 17-15C23-6 15 2 13 11 11 22 5 24 3 13 2 7-2 7-3 13-5 24-11 22-13 11-15 2-23-6-17-15Z', cream) + L('M-14-11C-10-16-6-14-3-13-8-10-11-5-9 3-14-3-17-7-14-11Z', 0.8) + G('translate(15 -15) scale(.3)', S(star(8, 24, 10), m)),
  mug: pot,
  egg: (m: Paint) => S('M0-24C11-24 18-6 18 5A18 18 0 0 1-18 5C-18-6-11-24 0-24Z', cream) + S('M-18 2-11-4-6 3 0-4 6 3 11-4 18 2C18 16 9 23 0 23S-18 16-18 2Z', m) + L('M-8-15C-12-9-14-4-14 1L-10-2C-10-7-9-11-8-15Z', 0.8),
  smile: face(S('M-13 2H13C12 14-12 14-13 2Z', red) + S('M-11 3H11V6H-11Z', cream) + T('M-11-6C-9-10-6-10-4-6M4-6C6-10 9-10 11-6', 2.8)),
  tongue: face(O(-7, -6, 2.6, dark) + T('M4-6H12', 2.8) + T('M-11 3C-5 7 5 7 11 3', 2.6) + S('M-3 6H8V13C8 20-3 20-3 13Z', red)),
  dizzy: face(T('M-13-10-5-3M-5-10-13-3M5-10 13-3M13-10 5-3', 2.8) + T('M-10 10C-6 5-3 14 1 10S7 6 11 10', 2.8)),
  grim: face(T('M-14-10-4-6M14-10 4-6', 3) + O(-7, -2, 2.4, dark) + O(7, -2, 2.4, dark) + T('M-9 12C-5 6 5 6 9 12', 2.8)),
  cap: (m: Paint) => S('M-20 4C-20-12-12-19 0-19S20-12 20 4Z', m) + S('M-23 4H23V14H-23Z', cream) + O(0, -21, 5.5, cream) + T('M-15 4V14M-7 4V14M1 4V14M9 4V14M17 4V14', 1.6, INK, 0.4) + L('M-15-1C-14-9-9-14-4-15-8-10-9-5-9 0Z', 0.45),
  plate: (m: Paint) => O(0, 0, 23, steel) + O(0, 0, 15, m) + O(0, 0, 6, gold) + T('M-17-7A18 18 0 0 1-6-17', 3, '#fff', 0.8),
  bucket: (m: Paint) => T('M-17-10C-16-29 16-29 17-10', 6) + T('M-17-10C-16-29 16-29 17-10', 2.4, steel) + S('M-20-10H20L14 22H-14Z', steel) + `<ellipse cx="0" cy="-10" rx="20" ry="6" fill="${m}" stroke="${INK}" stroke-width="2.400"/>` + T('M-17 2H17', 2, INK, 0.45) + L('M-14-1-10 18H-6L-9 0Z', 0.6),
  branch: (m: Paint) => B('M-22 20C-8 12 4 0 20-20M-4 6C-4-4-10-10-12-16M4-2C12 0 17 4 20 10', 4, wood) + ['-12 -18 -30', '20 -21 40', '21 12 110', '3 -6 -20'].map((p) => { const [x, y, a] = p.split(' '); return G(`translate(${x} ${y}) rotate(${a}) scale(.36)`, leaf(m)); }).join(''),
  scarf: (m: Paint) => B('M-18-12C-6-2 8-2 18-12', 9, m) + S('M-2-4 9-6 16 23H3ZM-4-4-14-3-17 17H-6Z', m) + T('M5 16H15M4 11H13M-15 11H-6', 2.4, cream) + T('M-16-13C-8-6 2-5 10-8', 1.8, '#fff', 0.5),
};
export type Core = keyof typeof CORES;
