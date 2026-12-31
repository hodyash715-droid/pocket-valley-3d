/* The frames: what a skill does, drawn behind and in front of the thing. `scale` and `at` place the thing itself. */
const TAU = Math.PI * 2;
const n = (v) => v.toFixed(1);
const ray = (a, r1, r2, w) =>
  `M${n(32 + Math.cos(a - w) * r1)} ${n(32 + Math.sin(a - w) * r1)}L${n(32 + Math.cos(a) * r2)} ${n(32 + Math.sin(a) * r2)}L${n(32 + Math.cos(a + w) * r1)} ${n(32 + Math.sin(a + w) * r1)}Z`;
const rays = (count, r1, r2, w, turn = 0) =>
  Array.from({ length: count }, (_, i) => ray((i / count) * TAU + turn, r1, i % 2 ? r2 : r2 * 0.88, w)).join('');
const arc = (r, from, to) =>
  `M${n(32 + Math.cos(from) * r)} ${n(32 + Math.sin(from) * r)}A${r} ${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${n(32 + Math.cos(to) * r)} ${n(32 + Math.sin(to) * r)}`;
const spark = (x, y, r) => `M${n(x)} ${n(y - r)}Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)}Q${n(x)} ${n(y)} ${n(x)} ${n(y + r)}Q${n(x)} ${n(y)} ${n(x - r)} ${n(y)}Q${n(x)} ${n(y)} ${n(x)} ${n(y - r)}Z`;


const light = '#light', mid = '#mid';
const line = (d, w, o = 1, c = light) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
const fill = (d, o = 1, c = light) => `<path d="${d}" fill="${c}" opacity="${o}"/>`;
const frameOf = (frame) => {
  switch (frame) {
    case 'shot': // it comes flying from the far corner
      return { back: fill('M4 4 46 20 20 46Z', 0.3, mid) + fill('M8 14 40 30 28 40Z', 0.45) + fill('M20 6 46 28 36 34Z', 0.35), scale: 0.88, at: [[35, 35]] };
    case 'blast':
      return { back: fill(rays(16, 20, 33, 0.1), 0.6) + line(arc(25, 0, TAU - 0.01), 2.4, 0.9, mid), scale: 0.8 };
    case 'blow': // three cuts under the hand that made them
      return { back: fill('M6 26Q30 18 60 4 40 28 6 26ZM4 44Q34 36 62 20 42 46 4 44ZM12 60Q38 54 60 38 44 62 12 60Z', 0.5), scale: 0.92 };
    case 'pull':
      return { back: [0, 1, 2].map((i) => line(arc(28 - i * 3, i * 2.1, i * 2.1 + 1.5), 4 - i * 0.6, 0.65, i % 2 ? light : mid)).join('') + fill([0, 1, 2].map((i) => ray(i * 2.1 + 0.5, 30, 20, 0.16)).join(''), 0.8), scale: 0.74 };
    case 'push':
      return { back: line('M8 18Q22 32 8 46M56 18Q42 32 56 46', 4, 0.75, mid) + line('M3 24Q11 32 3 40M61 24Q53 32 61 40', 3, 0.6), scale: 0.8 };
    case 'fan':
      return { back: fill('M32 64 2 20 14 8ZM32 64 24 0 40 0ZM32 64 50 8 62 20Z', 0.28), scale: 0.7, at: [[15, 24, 0.44], [49, 24, 0.44], [32, 37]] };
    case 'stun':
      return { back: fill(rays(10, 18, 31, 0.16, 0.2), 0.32), front: fill(spark(12, 14, 7) + spark(53, 20, 6) + spark(48, 53, 5), 1, '#fff3b0'), scale: 0.84 };
    case 'drain':
      return { back: line(arc(26, 0.3, 2.6) + arc(26, 3.4, 5.7), 3, 0.7, mid), front: `<g transform="translate(47 48) scale(.36)">HEART</g>`, scale: 0.84 };
    case 'boost':
      return { back: fill('M32 1 50 21H42V63H22V21H14Z', 0.3) + fill(rays(9, 14, 33, 0.1, -Math.PI / 2), 0.32, mid), front: line('M9 40V22M9 22 5 27M9 22 13 27M55 40V22M55 22 51 27M55 22 59 27', 2.6, 0.95), scale: 0.86 };
    case 'weaken':
      return { back: fill('M32 63 50 43H42V1H22V43H14Z', 0.26, '#d59bff'), front: line('M9 24V42M9 42 5 37M9 42 13 37M55 24V42M55 42 51 37M55 42 59 37', 2.6, 0.95, '#e3b6ff'), scale: 0.86 };
    case 'heal':
      return { back: fill(rays(12, 12, 32, 0.13), 0.28, '#b8ffcf'), front: fill('M48 6h5v5h5v5h-5v5h-5v-5h-5v-5h5zM8 42h4v4h4v4h-4v4H8v-4H4v-4h4z', 1, '#a7f7bf'), scale: 0.86 };
    case 'grow': // the first attack gets better
    case 'twin':
    case 'growfan':
      return { at: frame === 'twin' ? [[21, 24, 0.56], [36, 37, 0.66]] : frame === 'growfan' ? [[14, 34, 0.36], [22, 18, 0.36], [42, 18, 0.36], [50, 32, 0.36], [31, 40, 0.58]] : undefined, back: line(arc(26, 0, TAU - 0.01), 2, 0.6, mid) + fill(rays(8, 23, 30, 0.09, 0.39), 0.7), front: fill('M49 38l9 9h-5v10h-8V47h-5z', 1, '#ffe9a6') + line('M49 38l9 9h-5v10h-8V47h-5z', 1.4, 1, '#3a2408'), scale: 0.78 };
    case 'royal':
      return { back: fill(rays(20, 14, 38, 0.075), 0.5, '#ffe08a') + line(arc(24.5, 0, TAU - 0.01), 1.6, 0.8, '#ffe9b0'), front: fill(spark(10, 12, 6) + spark(54, 12, 6) + spark(32, 57, 5), 1, '#fff3c8'), scale: 0.86 };
    default: // carried all the time: a wreath
      return { back: [-1, 1].map((s) => Array.from({ length: 7 }, (_, i) => {
        const a = Math.PI / 2 + s * (0.35 + i * 0.36);
        return `<ellipse cx="${n(32 + Math.cos(a) * 26)}" cy="${n(32 + Math.sin(a) * 26)}" rx="5.2" ry="2.3" transform="rotate(${n((a * 180) / Math.PI + 90 - s * 32)} ${n(32 + Math.cos(a) * 26)} ${n(32 + Math.sin(a) * 26)})" fill="${i % 2 ? mid : light}" opacity=".75"/>`;
      }).join('')).join(''), scale: 0.78 };
  }
};

export const NAMES = ['shot', 'blast', 'blow', 'pull', 'push', 'fan', 'boost', 'weaken', 'heal', 'always', 'grow', 'twin', 'growfan', 'royal', 'drain', 'stun'];
export const FRAMES = Object.fromEntries(NAMES.map((n) => [n, frameOf(n)]));
