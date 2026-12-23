import * as THREE from 'three';
import { GROUND_NOISE } from '../../rendering/groundCover';
import { crystalCluster, iceMaterial } from '../isle/ice';
import { battlements, CLOTH, flag } from './castle';
import { lantern, seeded, V, type TownBuilder } from './craft';
import { MOLTEN } from './molten';
import { BOARDS, CASTLE, CLIFF, OAK, PLAIN, townLight } from './surfaces';

/**
 * What stands in the far east and in the marsh (computers only): boulders and lava of the pass, the
 * fallen star and its crystals, the champions' gate and stands, storm rods, the shrine's pillars and
 * the rope barriers of the story gates.
 */
type Tone = [number, number, number];
const BRONZE = { layer: PLAIN, tint: [0.40, 0.235, 0.085] as Tone, rough: 0.36, weather: 0.12 };
const IRON = { layer: PLAIN, tint: [0.075, 0.072, 0.070] as Tone, rough: 0.46, weather: 0.12 };
const GOLD = { layer: PLAIN, tint: [0.80, 0.47, 0.11] as Tone, rough: 0.24, weather: 0 };
const cut = (b: TownBuilder, tint: Tone, k = 1, weather = 0.42): void => { b.wear({ layer: CLIFF, metres: 3, tint: [tint[0] * k, tint[1] * k, tint[2] * k], weather }); };

// ---------- Broken rock ----------

interface Shape { dirs: THREE.Vector3[]; faces: number[] }
const balls = new Map<number, Shape>();
/** The corners of a finely divided ball, each once. */
function ball(detail: number): Shape {
  const hit = balls.get(detail);
  if (hit) return hit;
  const p = new THREE.IcosahedronGeometry(1, detail).attributes.position, seen = new Map<string, number>(), dirs: THREE.Vector3[] = [], faces: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const d = V(p.getX(i), p.getY(i), p.getZ(i)).normalize(), key = `${Math.round(d.x * 2e3)},${Math.round(d.y * 2e3)},${Math.round(d.z * 2e3)}`;
    let at = seen.get(key);
    if (at === undefined) { at = dirs.length; seen.set(key, at); dirs.push(d); }
    faces.push(at);
  }
  const shape = { dirs, faces };
  balls.set(detail, shape);
  return shape;
}

const wave = (d: THREE.Vector3, k: number, s: number): number => Math.sin(d.x * k + s) * Math.sin(d.y * k * 1.13 + s * 2.1) * Math.sin(d.z * k * 0.91 + s * 3.3);

interface Rock { p: THREE.Vector3[]; n: THREE.Vector3[]; faces: number[] }
const rocks = new Map<string, Rock>();
/** One of a few rocks, broken along flat planes; \`pits\` gives the thumb marks of a stone that fell from the sky. */
function rock(kind: number, detail: number, pits: number): Rock {
  const key = `${kind},${detail},${pits}`, hit = rocks.get(key);
  if (hit) return hit;
  const r = seeded(kind * 91 + 7), planes = Array.from({ length: 15 }, () => ({ n: V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(), h: 0.70 + r() * 0.30 })), s = r() * 9;
  const reach = (d: THREE.Vector3): number => {
    let q = 1.06;
    for (const f of planes) { const c = d.dot(f.n); if (c > 0.05) { const v = f.h / c; const t = Math.max(0.05 - Math.abs(q - v), 0) / 0.05; q = Math.min(q, v) - t * t * 0.0125; } }
    q *= 1 + 0.050 * wave(d, 5.3, s) + 0.028 * wave(d, 12.0, s + 4) + (detail > 5 ? 0.012 * wave(d, 29, s + 7) : 0);
    if (pits) q -= pits * Math.max(0, wave(d, 7.5, s + 2)) ** 0.7 * 0.6;
    return q;
  };
  const { dirs, faces } = ball(detail), p: THREE.Vector3[] = [], n: THREE.Vector3[] = [];
  for (const d of dirs) {
    const a = (Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).cross(d).normalize(), c = d.clone().cross(a), e = 0.035;
    const at = (x: number, y: number): THREE.Vector3 => { const q = d.clone().addScaledVector(a, x).addScaledVector(c, y).normalize(); return q.multiplyScalar(reach(q)); };
    const o = at(0, 0);
    p.push(o);
    n.push(at(e, 0).sub(at(-e, 0)).cross(at(0, e).sub(at(0, -e))).normalize());
  }
  const out = { p, n, faces };
  rocks.set(key, out);
  return out;
}

/** Lays rock \`kind\` down at x, y, z with the given half sizes; wears whatever the builder wears. */
function lay(b: TownBuilder, kind: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, turn: number, detail: number, pits = 0): void {
  const { p, n, faces } = rock(kind, b.fine ? detail : Math.min(2, detail), pits);
  b.within(new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z), () => {
    const P = p.map((q) => V(q.x * sx, q.y * sy, q.z * sz)), M = n.map((q) => V(q.x / sx, q.y / sy, q.z / sz).normalize());
    for (let i = 0; i < faces.length; i += 3) {
      const t = [faces[i], faces[i + 1], faces[i + 2]], m = M[t[0]].clone().add(M[t[1]]).add(M[t[2]]), ax = Math.abs(m.x), ay = Math.abs(m.y), az = Math.abs(m.z);
      for (const q of t) {
        const w = P[q], u = ay > ax && ay > az ? w.x : ax > az ? w.z : w.x, v = ay > ax && ay > az ? w.z : w.y;
        b.vertex(w, M[q], u + kind, v + kind * 1.7, 0.80 + 0.20 * Math.min(1, Math.max(0, (w.y / sy + 1) * 0.6)));
      }
    }
  });
}

/** A dark volcanic boulder of size s, stretched \`tall\`, with what broke off lying round it. */
export function boulder(b: TownBuilder, s: number, tall: number): void {
  const wear = (): void => { const v = 0.78 + b.rnd() * 0.44; b.wear({ layer: CLIFF, metres: 4.4, tint: [0.44 * v, 0.375 * v, 0.33 * v], weather: 0.30 }); };
  wear();
  lay(b, Math.floor(b.rnd() * 7), 0, s * 0.30, 0, s * 1.06, s * tall, s * (0.85 + b.rnd() * 0.25), b.rnd() * 6.28, s > 1.6 ? 9 : 7);
  if (!b.fine) return;
  for (let i = 0; i < 4; i++) { const a = b.rnd() * 6.28, q = s * (0.92 + b.rnd() * 0.25), k = 0.12 + b.rnd() * 0.26; wear(); lay(b, Math.floor(b.rnd() * 7), Math.cos(a) * q, k * 0.35, Math.sin(a) * q, k * 1.2, k * 0.8, k, b.rnd() * 6.28, 2); }
}

// ---------- Lava ----------

/** A strip w across and d long. Streams fill it; a crack only splits the ground along its middle. */
export interface LavaSpot { x: number; y: number; z: number; w: number; d: number; turn: number; crack?: boolean }

export function lavaFields(spots: LavaSpot[]): THREE.Mesh {
  const pos: number[] = [], strip: number[] = [], index: number[] = [];
  spots.forEach((s, i) => {
    const c = Math.cos(s.turn), k = Math.sin(s.turn);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = u * s.w * 0.5, z = v * s.d * 0.5; pos.push(s.x + x * c + z * k, s.y, s.z - x * k + z * c); strip.push(u * s.w * 0.5, v * s.d * 0.5, s.crack ? -s.w : s.w, s.d); }
    index.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('aStrip', new THREE.Float32BufferAttribute(strip, 4));
  geo.setIndex(index);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: townLight.time, uGlow: townLight.glow });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aStrip; varying vec4 vStrip; varying vec2 vLava;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStrip = aStrip; vLava = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vStrip; varying vec2 vLava; uniform float uTime; uniform float uGlow; vec3 lavaLight = vec3(0.0);\n${GROUND_NOISE}\n${MOLTEN}`)
      .replace('#include <map_fragment>', `
        {
          vec2 p = vLava, s = vStrip.xy; bool crack = vStrip.z < 0.0; float w = abs(vStrip.z), end = 1.0 - pow(abs(s.y) / (vStrip.w * 0.5), 3.0), edge;
          float n = groundNoise(p * 1.7) * 0.6 + groundNoise(p * 5.0) * 0.4;
          if (crack) {
            float jag = (groundNoise(vec2(s.y * 1.1, p.x * 0.05 + 3.0)) - 0.5) * 1.3 + (abs(fract(s.y * 0.9 + 0.3 * groundNoise(p * 2.0)) - 0.5) - 0.25) * 0.55;
            float side = (groundNoise(vec2(s.y * 1.6 + 40.0, 1.0)) - 0.5) * 1.8 + s.y * 0.35;
            float a = abs(s.x - jag) - (0.10 + 0.17 * n) * end, c = abs(s.x - side) - (0.055 + 0.09 * n) * end * end; c += smoothstep(0.0, 1.6, s.y) * 0.4;
            edge = min(a, c) + (1.0 - smoothstep(0.0, 0.25, end)) * 0.4;
          } else edge = abs(s.x) - w * 0.5 + 0.35 + (n - 0.5) * 0.7 + (1.0 - smoothstep(0.0, 0.2, end)) * 0.8;
          vec3 crust; vec4 m = molten(p, crack ? vec2(0.02, 0.05) : vec2(0.03, 0.16), uTime, crust);
          float in0 = smoothstep(0.02, -0.03, edge), char0 = smoothstep(crack ? 0.62 : 0.45, 0.0, edge + (n - 0.5) * 0.3);
          diffuseColor = vec4(mix(vec3(0.030, 0.024, 0.021) * (0.7 + 0.6 * groundNoise(p * 14.0)), crust, in0), max(in0, char0 * 0.90));
          float beat = 0.8 + 0.2 * sin(uTime * 0.8 + groundNoise(p * 0.5) * 8.0);
          lavaLight = (mix(vec3(1.0, 0.17, 0.004) * exp(-max(edge, 0.0) * 9.0) * 0.42, m.rgb + (crack ? vec3(0.85, 0.20, 0.006) * 0.5 : vec3(0.0)), in0)) * beat * (1.0 - 0.45 * uGlow);
        }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lavaLight;');
  };
  mat.customProgramCacheKey = () => 'pv-lava-1';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'lava';
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

// ---------- Star crystals ----------

/** What each colour swallows on its way through the crystal, and what it gives off at night. */
const HUES: { drink: Tone; give: Tone }[] = [
  { drink: [1.05, 2.70, 0.42], give: [0.30, 0.07, 0.80] },
  { drink: [3.00, 0.70, 0.34], give: [0.03, 0.42, 0.80] },
  { drink: [0.36, 1.30, 3.60], give: [0.85, 0.36, 0.03] },
];

export interface CrystalSpot { x: number; y: number; z: number; tall: number; wide: number; count: number; hue: number }

function starMaterial(glow: number, day: number): THREE.MeshStandardMaterial {
  const mat = iceMaterial({ glow, snow: 0, thick: 0.85 });
  const ice = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    ice(shader, renderer);
    shader.uniforms.uIsleGlow = townLight.glow;
    shader.uniforms.uIsleTime = townLight.time;
    shader.uniforms.uAurora = { value: new THREE.Color(0) };
    shader.vertexShader = shader.vertexShader.replace('varying vec3 vIceAt;', 'attribute vec3 aDrink; attribute vec3 aGive; varying vec3 vDrink; varying vec3 vGive;\nvarying vec3 vIceAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDrink = aDrink; vGive = aGive;');
    shader.fragmentShader = shader.fragmentShader
      .replace('varying vec3 vIceAt;', 'varying vec3 vDrink; varying vec3 vGive;\nvarying vec3 vIceAt;')
      .replace('exp(-depth * vec3(1.55, 0.50, 0.24))', 'exp(-depth * vDrink)')
      .replace('mix(vec3(0.02, 0.20, 0.62), vec3(0.10, 0.62, 0.85), foot * 0.6 + iceFog * 0.4)', 'vGive')
      .replace('(0.05 + 0.50 * uIsleGlow)', `(${day.toFixed(2)} + 0.50 * uIsleGlow)`)
      .replace('vec3(0.30, 0.78, 1.0) * iceVein', 'vGive * 1.5 * iceVein')
      .replace('mix(mix(vec3(0.05, 0.14, 0.20), vec3(0.34, 0.49, 0.58),', 'mix(mix(vGive * 0.05, vGive * 0.32 + 0.02,');
  };
  mat.customProgramCacheKey = () => `pv-star-${day}`;
  return mat;
}

function hued(g: THREE.BufferGeometry, hue: number): THREE.BufferGeometry {
  const n = g.attributes.position.count, h = HUES[hue];
  for (const [name, c] of [['aDrink', h.drink], ['aGive', h.give]] as const) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => c[i % 3]), 3));
  return g;
}

export function starCrystals(spots: CrystalSpot[]): THREE.Mesh[] {
  const mat = starMaterial(0.75, 0.22);
  return spots.map((s, i) => {
    const m = new THREE.Mesh(hued(crystalCluster(i * 31 + 5, s.count, s.tall, s.wide), s.hue), mat);
    m.position.set(s.x, s.y, s.z);
    m.name = 'star-crystals';
    m.castShadow = m.receiveShadow = true;
    return m;
  });
}

/** The heart of the fallen star: one long crystal, pointed at both ends. */
export function starHeart(): { geometry: THREE.BufferGeometry; material: THREE.Material } {
  const r = seeded(3), pos: number[] = [], n = 6, ring = Array.from({ length: n }, (_, i) => { const a = ((i + (r() - 0.5) * 0.3) / n) * Math.PI * 2, q = 0.25 + r() * 0.07; return [Math.cos(a) * q, Math.sin(a) * q, 0.24 + r() * 0.16, -0.16 - r() * 0.12]; });
  for (let i = 0; i < n; i++) {
    const [ax, az, au, al] = ring[i], [bx, bz, bu, bl] = ring[(i + 1) % n];
    pos.push(ax, au, az, 0.03, 1.12, -0.02, bx, bu, bz, ax, al, az, ax, au, az, bx, bl, bz, bx, bl, bz, ax, au, az, bx, bu, bz, ax, al, az, bx, bl, bz, -0.02, -0.82, 0.03);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return { geometry: hued(g, 1), material: starMaterial(1.6, 0.5) };
}

/** The star itself, a pitted lump of iron in the hole it made. */
export function fallenStar(b: TownBuilder): void {
  b.wear({ layer: PLAIN, tint: [0.115, 0.105, 0.110], rough: 0.40, weather: 0 });
  lay(b, 3, 0, 0.62, 0, 1.52, 1.18, 1.36, 0.7, 10, 0.16);
  // turned-up soil, stones thrown outwards
  const n = b.fine ? 56 : 20, m = b.fine ? 9 : 5, lump = seeded(12), h = Array.from({ length: n }, () => 0.75 + lump() * 0.5);
  b.wear({ layer: CLIFF, metres: 5, tint: [0.40, 0.31, 0.22], weather: 0.34 });
  b.skin(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => {
    const a = -(i % n) / n * Math.PI * 2, t = j / m, q = 3.35 - t * 2.2, k = h[i % n] * 0.5 + h[(i + 1) % n] * 0.5;
    const y = t < 0.45 ? 0.40 * k * Math.sin((t / 0.45) * Math.PI * 0.5) ** 2 : 0.40 * k * Math.cos(((t - 0.45) / 0.55) * Math.PI * 0.5) ** 1.5 + 0.02;
    return V(Math.cos(a) * q * (0.94 + 0.06 * k), y - (t === 0 ? 0.05 : 0), Math.sin(a) * q * (0.94 + 0.06 * k));
  })), 0.36, 0.3);
  for (let i = 0; i < (b.fine ? 34 : 10); i++) {
    const a = b.rnd() * 6.28, q = 1.9 + b.rnd() * 1.9, k = 0.07 + b.rnd() ** 2 * 0.28, v = 0.8 + b.rnd() * 0.4;
    b.wear({ layer: CLIFF, metres: 4.4, tint: [0.62 * v, 0.56 * v, 0.50 * v], weather: 0.45 });
    lay(b, i % 7, Math.cos(a) * q, (q < 2.9 ? 0.28 : 0.04) + k * 0.2, Math.sin(a) * q, k * 1.3, k * 0.85, k, b.rnd() * 6.28, k > 0.2 ? 5 : 2);
  }
}

// ---------- The champions' arena ----------

const SAND: Tone = [1.16, 1.02, 0.76];
const course = (b: TownBuilder): void => { b.wear({ layer: CASTLE, tint: [1.12, 1.0, 0.80], weather: 0.38 }); };

/** The wall between the plateau and the arena, centred on its arch; runs along x. */
export function championsGate(b: TownBuilder): void {
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -13.1 : 4.8, x1 = x0 + 8.3;
    cut(b, SAND, 0.9, 0.5); b.box((x0 + x1) / 2, 0.14, 0, 8.4, 0.34, 1.62);
    course(b); b.masonry(x0, x1, 0.3, 2.5, -0.62, 0.62, 0.06, false);
    cut(b, SAND, 1); b.box((x0 + x1) / 2, 2.56, 0, 8.4, 0.14, 1.52);
    course(b); battlements(b, x0, 0.55, x1, 0.55, 2.62, V(0, 0, 1));
    // the gate's towers
    const t = s * 4.1;
    cut(b, SAND, 0.88, 0.5); b.box(t, 0.20, 0, 1.98, 0.52, 2.14);
    course(b); b.masonry(t - 0.82, t + 0.82, 0.45, 5.1, -0.9, 0.9, 0.05, false);
    for (const y of [2.62, 5.14]) { cut(b, SAND, 1.04); b.box(t, y, 0, 1.94, 0.18, 2.10); }
    cut(b, SAND, 0.96); b.box(t, 5.34, 0, 1.76, 0.24, 1.92);
    b.wear({ layer: PLAIN, tint: [0.20, 0.30, 0.24], rough: 0.55, weather: 0.1 }); // a copper roof, long since green
    b.within(new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(t, 0, 0), () => { b.lathe(0, 0, [[1.36, 5.40], [1.40, 5.47], [0.78, 5.95], [0.36, 6.55], [0.07, 7.15]], 4, { smooth: false }); });
    b.wear(GOLD).lathe(t, 0, [[0.05, 7.05], [0.12, 7.16], [0.05, 7.26], [0.025, 7.55], [0.001, 7.7]], 10);
    for (const f of [-1, 1]) b.within(new THREE.Matrix4().makeRotationY(f > 0 ? 0 : Math.PI).setPosition(t, 0, 0), () => {
      cut(b, SAND, 1.1); b.box(0, 3.62, 0.91, 0.66, 1.2, 0.09);
      b.wear({ layer: PLAIN, tint: [0.02, 0.02, 0.022], rough: 0.9, weather: 0 }).box(0, 3.62, 0.945, 0.20, 0.86, 0.04);
      lantern(b, 0, 2.05, 1.28, 0.38);
    });
  }
  // the arch: stones cut to a wedge, a moulding over them
  const R = 5.2, cy = 0.05, a0 = 0.92, n = b.fine ? 21 : 9;
  for (let i = 0; i < n; i++) {
    const a = -a0 + ((i + 0.5) / n) * a0 * 2, w = (2 * a0 * (R + 0.3)) / n - 0.012, key = i === (n - 1) / 2;
    if (Math.abs(Math.sin(a) * R) > 3.75) continue;
    cut(b, SAND, 0.86 + b.rnd() * 0.24);
    b.timber(V(Math.sin(a) * (R - 0.28), cy + Math.cos(a) * (R - 0.28), 0), V(Math.sin(a) * (R + (key ? 0.62 : 0.42)), cy + Math.cos(a) * (R + (key ? 0.62 : 0.42)), 0), V(0, 0, 1), w, key ? 1.34 : 1.16);
  }
  // the crown over the keystone
  const y = 5.86;
  b.wear(GOLD).lathe(0, 0, [[0.62, y], [0.66, y + 0.05], [0.63, y + 0.12], [0.65, y + 0.30], [0.69, y + 0.36], [0.66, y + 0.42]], 30).lathe(0, 0, [[0.60, y + 0.42], [0.58, y + 0.02]].reverse() as [number, number][], 30, { inside: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.2832, out = V(Math.sin(a), 0, Math.cos(a)), top = i % 2 ? 0.78 : 0.98;
    b.wear(GOLD).timber(V(out.x * 0.64, y + 0.36, out.z * 0.64), V(out.x * 0.74, y + top, out.z * 0.74), out, 0.16, 0.035).lathe(out.x * 0.75, out.z * 0.75, [[0.001, y + top - 0.02], [0.055, y + top + 0.04], [0.001, y + top + 0.10]], 8);
    b.wear({ layer: PLAIN, tint: i % 2 ? [0.42, 0.02, 0.03] : [0.03, 0.10, 0.42], rough: 0.12, weather: 0 }).lathe(out.x * 0.655, out.z * 0.655, [[0.001, y + 0.13], [0.05, y + 0.21], [0.001, y + 0.29]], 6);
  }
}

/** Where the Cup turns: a drum of stone on two steps, bound with gold. */
export function cupStand(b: TownBuilder): void {
  cut(b, SAND, 0.9, 0.3); b.lathe(0, 0, [[1.02, -0.05], [1.02, 0.14], [0.96, 0.18], [0.82, 0.18]], 8, { smooth: false });
  cut(b, SAND, 1, 0.2); b.lathe(0, 0, [[0.80, 0.17], [0.80, 0.32], [0.62, 0.36], [0.54, 0.44], [0.54, 0.80], [0.60, 0.88], [0.68, 0.92], [0.68, 0.985], [0.001, 0.99]], 8, { smooth: false });
  b.wear(GOLD).lathe(0, 0, [[0.545, 0.56], [0.565, 0.59], [0.565, 0.65], [0.545, 0.68]], 8, { smooth: false });
}

/** Three tiers of seats along z, rising towards +x; x = 0 is the front. The heights are those the crowd sits at. */
export function stands(b: TownBuilder): void {
  const L = 18.4;
  for (let t = 0; t < 3; t++) {
    const x = t * 1.3, h = 0.55 * (t + 1), n = b.fine ? 12 : 4;
    course(b); b.panel(0, 0, 0, 0);
    b.quad(V(x, h - 0.6, -L / 2), V(x, h - 0.6, L / 2), V(x, h - 0.1, L / 2), V(x, h - 0.1, -L / 2), 0, t);
    for (let i = 0; i < n; i++) { // treads, a little worn and uneven
      const z = -L / 2 + ((i + 0.5) * L) / n; cut(b, SAND, 0.84 + b.rnd() * 0.24, 0.4); b.box(x + 0.62, h - 0.055 + (b.fine ? (b.rnd() - 0.5) * 0.012 : 0), z, 1.38, 0.11, L / n - 0.012);
    }
    for (const s of [-1, 1]) { course(b); b.quad(...(s > 0 ? [V(x, -0.1, L / 2), V(x + 1.3, -0.1, L / 2), V(x + 1.3, h - 0.1, L / 2), V(x, h - 0.1, L / 2)] : [V(x + 1.3, -0.1, -L / 2), V(x, -0.1, -L / 2), V(x, h - 0.1, -L / 2), V(x + 1.3, h - 0.1, -L / 2)]) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], x, 0); }
  }
  // the wall behind, its coping, and a flag for each crest
  course(b); b.masonry(3.32, 3.80, -0.1, 2.5, -9.4, 9.4, 0.02, false);
  cut(b, SAND, 1); b.box(3.56, 2.57, 0, 0.72, 0.16, 18.96);
  const colours: Tone[] = [[0.36, 0.20, 0.09], [0.05, 0.27, 0.42], [0.52, 0.12, 0.02], CLOTH.yellow];
  colours.forEach((c, i) => {
    const z = -6.6 + i * 4.4;
    cut(b, SAND, 1.05); b.box(3.56, 2.74, z, 0.62, 0.22, 0.62);
    b.within(new THREE.Matrix4().makeRotationY(-0.55).setPosition(3.56, 0, z), () => { flag(b, 0, 2.8, 0, 4.6, c, 2.3, 1.25); });
  });
}

// ---------- Marsh and summit ----------

/** A lightning rod: glazed insulators and a bronze coil on a tapering iron mast. The light on top is the caller's. */
export function stormRod(b: TownBuilder): void {
  const slate: Tone = [0.46, 0.50, 0.66];
  cut(b, slate, 0.9, 0.5); b.box(0, 0.10, 0, 1.44, 0.30, 1.44);
  cut(b, slate, 1.05); b.masonry(-0.52, 0.52, 0.25, 0.62, -0.52, 0.52, 0.06);
  for (const i of [-1, 1]) for (const j of [-1, 1]) b.wear(IRON).lathe(i * 0.36, j * 0.36, [[0.06, 0.60], [0.06, 0.67], [0.001, 0.69]], 6);
  b.wear(BRONZE).lathe(0, 0, [[0.34, 0.61], [0.36, 0.67], [0.24, 0.74], [0.15, 0.84], [0.14, 0.98]], 18);
  b.wear(IRON).pole(V(0, 0.9, 0), V(0, 5.72, 0), 0.085, 0.05, 10);
  for (const y of [1.35, 2.35, 3.35]) for (let k = 0; k < 4; k++) b.wear({ layer: PLAIN, tint: k % 2 ? [0.30, 0.115, 0.045] : [0.36, 0.15, 0.06], rough: 0.13, weather: 0 }).lathe(0, 0, [[0.08, y + k * 0.105], [0.235 - k * 0.012, y + 0.018 + k * 0.105], [0.215 - k * 0.012, y + 0.05 + k * 0.105], [0.08, y + 0.095 + k * 0.105]], 18);
  if (b.fine) { // the coil
    let last = V(0.17, 4.1, 0);
    for (let i = 1; i <= 108; i++) { const a = i * 0.42, p = V(Math.cos(a) * 0.17, 4.1 + i * 0.0105, Math.sin(a) * 0.17); b.wear(BRONZE).pole(last, p, 0.02, 0.02, 5, false); last = p; }
  } else b.wear(BRONZE).lathe(0, 0, [[0.18, 4.1], [0.18, 5.25]], 8);
  // four fingers hold the light
  b.wear(BRONZE).lathe(0, 0, [[0.06, 5.50], [0.20, 5.60], [0.22, 5.68], [0.08, 5.72]], 14);
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785, o = V(Math.cos(a), 0, Math.sin(a)); let p = o.clone().multiplyScalar(0.19).setY(5.64); for (const [r, y] of [[0.36, 5.82], [0.415, 6.08], [0.33, 6.34], [0.22, 6.46]]) { const q = o.clone().multiplyScalar(r).setY(y); b.wear(BRONZE).pole(p, q, 0.024, 0.02, 6); p = q; } }
}

/** A pillar of the summit shrine; its light sits in a bronze cup. */
export function shrinePillar(b: TownBuilder): void {
  const white: Tone = [1.26, 1.27, 1.30];
  cut(b, white, 0.9, 0.4); b.box(0, 0.08, 0, 0.94, 0.26, 0.94);
  cut(b, white, 1, 0.3); b.lathe(0, 0, [[0.42, 0.20], [0.44, 0.27], [0.36, 0.33], [0.37, 0.40], [0.30, 0.47]], 20);
  const n = b.fine ? 16 : 8;
  b.skin(Array.from({ length: n * 2 + 1 }, (_, i) => [[1, 0.45], [0.985, 1.2], [0.93, 2.0], [0.84, 2.78]].map(([q, y]) => { const a = ((i % (n * 2)) / (n * 2)) * 6.2832, r = 0.30 * q * (i % 2 ? 0.93 : 1); return V(Math.sin(a) * r, y, Math.cos(a) * r); })), 0.06, 0.6);
  cut(b, white, 1, 0.3); b.lathe(0, 0, [[0.25, 2.76], [0.34, 2.88], [0.36, 2.96]], 20); b.box(0, 3.0, 0, 0.78, 0.10, 0.78);
  b.wear(BRONZE).lathe(0, 0, [[0.12, 3.04], [0.16, 3.10], [0.31, 3.22], [0.325, 3.28], [0.29, 3.27]], 18);
}

/** A rope barrier across a road that is still closed; \`span\` metres along x. */
export function ropeBarrier(b: TownBuilder, span: number): void {
  const at = (i: number): number => -span / 2 + (span * i) / 4;
  for (let i = 0; i <= 4; i++) {
    const x = at(i), v = 0.8 + b.rnd() * 0.3, lean = (b.rnd() - 0.5) * 0.05;
    b.wear({ layer: OAK, tint: [0.86 * v, 0.70 * v, 0.56 * v], weather: 0.4 }).pole(V(x, -0.2, 0), V(x + lean, 1.34, lean), 0.105, 0.09, 10);
    b.wear(IRON).lathe(x + lean, lean, [[0.10, 1.30], [0.105, 1.36], [0.05, 1.41], [0.001, 1.42]], 10);
    for (const y of [0.58, 1.04]) b.wear({ layer: PLAIN, tint: [0.34, 0.25, 0.14], rough: 0.95, weather: 0 }).lathe(x + lean * 0.6, lean * 0.6, [[0.105, y - 0.05], [0.13, y], [0.105, y + 0.05]], 9);
    if (i === 4) continue;
    for (const y of [0.58, 1.04]) { // hemp, hanging in its own weight
      const m = b.fine ? 8 : 3; let p = V(x, y, 0);
      for (let k = 1; k <= m; k++) { const t = k / m, q = V(x + (span / 4) * t, y - 0.13 * 4 * t * (1 - t), 0); b.wear({ layer: PLAIN, tint: [0.40, 0.30, 0.17], rough: 0.96, weather: 0 }).pole(p, q, 0.026, 0.026, 6, false); p = q; }
    }
  }
  for (let i = 0; i < 3; i++) { const v = 0.85 + b.rnd() * 0.25; b.wear({ layer: BOARDS, metres: 1.6, tint: [1.35 * v, 1.10 * v, 0.86 * v], weather: 0.3 }).box((b.rnd() - 0.5) * 0.05, 0.76 + i * 0.235, 0.15, 1.46, 0.225, 0.045); }
  for (const x of [-0.52, 0.52]) { b.wear({ layer: OAK, tint: [0.8, 0.65, 0.52], weather: 0.3 }).timber(V(x, 0.62, 0.115), V(x, 1.38, 0.115), V(0, 0, 1), 0.08, 0.04); for (const y of [0.76, 0.995, 1.23]) b.wear(IRON).lathe(x, 0.178, [[0.014, y - 0.012], [0.014, y + 0.012]], 6); }
  // painted: closed
  b.wear({ layer: PLAIN, tint: [0.42, 0.035, 0.025], rough: 0.8, weather: 0 }).timber(V(-0.24, 0.78, 0.178), V(0.24, 1.21, 0.178), V(0, 0, 1), 0.075, 0.006).timber(V(0.24, 0.78, 0.18), V(-0.24, 1.21, 0.18), V(0, 0, 1), 0.075, 0.006);
}

/** One bay of the marsh boardwalk's edge: a kerb beam and a stub post, along z. */
export function walkEdge(b: TownBuilder, long: number): void {
  b.wear({ layer: OAK, tint: [0.62, 0.52, 0.43], weather: 0.5 }).timber(V(0, 0.10, -long / 2 + 0.01), V(0, 0.10, long / 2 - 0.01), V(0, 1, 0), 0.17, 0.15);
  const l = (b.rnd() - 0.5) * 0.06;
  b.wear({ layer: OAK, tint: [0.70, 0.58, 0.47], weather: 0.5 }).pole(V(0, -0.3, 0), V(l, 0.60 + b.rnd() * 0.08, l), 0.10, 0.09, 9);
}

/** Cap and stem of a storm mushroom, one metre across and one high; the profile runs from under the cap to its top. */
export function mushroomShapes(): { cap: THREE.BufferGeometry; stem: THREE.BufferGeometry } {
  const cap = new THREE.LatheGeometry([[0.10, 0.30], [0.45, 0.16], [0.80, 0.02], [0.96, -0.10], [1.0, -0.06], [0.99, 0.06], [0.90, 0.30], [0.72, 0.56], [0.48, 0.78], [0.22, 0.93], [0.001, 0.97]].map(([r, y]) => new THREE.Vector2(r, y)), 26);
  const stem = new THREE.LatheGeometry([[0.13, -0.56], [0.155, -0.46], [0.12, -0.30], [0.085, -0.05], [0.075, 0.18], [0.16, 0.16], [0.165, 0.185], [0.08, 0.25], [0.075, 0.42], [0.10, 0.56]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  return { cap, stem };
}

/** Indigo skin with pale warts and wet shine; underneath, gills that glow at night. Its emissive strength stays the caller's. */
export function mushroomSkin(mat: THREE.MeshStandardMaterial): void {
  mat.roughness = 0.34;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = townLight.glow;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCap; varying vec3 vCapAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCap = uv; vCapAt = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vCap; varying vec3 vCapAt; uniform float uGlow; float capLight = 0.0; float capWart = 0.0;\n${GROUND_NOISE}`)
      .replace('#include <map_fragment>', `
        {
          float under = 1.0 - step(0.36, vCap.y), t = (vCap.y - 0.4) / 0.6, gill = 0.5 + 0.5 * sin(vCap.x * 6.2831853 * 46.0);
          vec2 q = vec2(vCap.x * 13.0, t * 5.0), c = floor(q) + 0.5; c += (vec2(groundHash(c), groundHash(c + 9.0)) - 0.5) * 0.7;
          capWart = under > 0.5 ? 0.0 : smoothstep(0.27, 0.17, length((q - c) * vec2(max(1.0 - t, 0.15) * 1.3, 1.0))) * step(0.70, groundHash(c + 3.0)) * step(t, 0.92);
          vec3 skin = mix(vec3(0.115, 0.150, 0.420), vec3(0.030, 0.034, 0.140), smoothstep(0.0, 0.75, t)) * (0.75 + 0.5 * groundNoise(vCapAt.xz * 26.0));
          skin *= 0.86 + 0.14 * sin(vCap.x * 6.2831853 * 60.0) * smoothstep(0.4, 0.0, t);
          diffuseColor.rgb = under > 0.5 ? mix(vec3(0.10, 0.12, 0.24), vec3(0.34, 0.38, 0.52), gill) : mix(skin, vec3(0.50, 0.50, 0.46), capWart);
          capLight = (under > 0.5 ? 0.35 + 0.95 * gill : 0.10 + 0.45 * smoothstep(0.18, 0.0, t)) * (0.10 + 1.25 * uGlow);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.9, capWart);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= capLight;');
  };
  mat.customProgramCacheKey = () => 'pv-mushroom-1';
}
