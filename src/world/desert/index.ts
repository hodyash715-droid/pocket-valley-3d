import * as THREE from 'three';
import { DESERT_HALL, DESERT_HOUSES, DESERT_LAMPS, DESERT_ROCKS, DESERT_SIGNS, DESERT_STALLS, DESERT_WAGON, OASIS, SUN_PILLARS, CARAVAN_CAMP } from '../../data/desert';
import type { NightLamp } from '../../rendering/nightLight';
import { REALISTIC } from '../../rendering/quality';
import { createRealisticWaterMaterial, registerWaterArea } from '../../rendering/realisticWater';
import type { AtmosphereState } from '../atmosphere';
import type { TownBuilder } from '../town/craft';
import { townLight, townPhotosReady } from '../town/surfaces';
import { Yard } from '../yard';
import { DESERT_PATCHES } from '../../data/desert';
import { createTufts } from '../tufts';
import { createDesertGround, desertFeet } from './ground';
import { awayFromPaths, desertHeight, fbm, layAt, LAND, noise, seeded, X } from './land';
import { agave, barrelCactus, desertLamp, earthHouse, hallGate, marker, palm, reeds, saguaro, scrub, signOfTheHealer, stall, stone, sunGate, sunPillar, wagon } from './structures';

/**
 * Sunwell: the oasis, the Amber Dunes, Echo Canyon and the Hall of the Sun. Built once, when the caravan
 * first leaves for it (or when a saved game wakes up there), so it costs nothing before that. Phones and
 * the classic look get the same places with fewer corners and plain colours; computers with the
 * realistic picture get photographed stone, earth and wood.
 */

export interface DesertActors {
  hero: { x: number; z: number };
  roamers: readonly THREE.Vector3[];
  people: readonly { x: number; z: number }[];
  fight: { x: number; z: number } | null;
  ally: { x: number; z: number } | null;
  foe: { x: number; z: number } | null;
}

export interface Desert {
  group: THREE.Group;
  /** Builds it, once. Never rejects. */
  prepare(): Promise<void>;
  readonly ready: boolean;
  readonly lamps: readonly THREE.Vector3[];
  readonly windows: readonly NightLamp[];
  show(on: boolean): void;
  applyAtmosphere(a: AtmosphereState): void;
  update(elapsed: number, actors: DesertActors): void;
  prepareFrame(eye: THREE.Vector3): void;
  dispose(): void;
}

/** The bridge of stone over the cleft: a bent beam of the same beds as the walls beside it. */
function arch(material: THREE.Material): THREE.Mesh {
  const at = X + 23;
  const line = new THREE.CatmullRomCurve3([[-17.5, 2.6], [-15.6, 6.2], [-12.6, 8.3], [-9.6, 8.9], [-6.8, 8.1], [-4.0, 5.9], [-2.2, 2.4]].map(([z, y]) => new THREE.Vector3(at + z * 0.10 + 1, y, z)));
  const g = new THREE.TubeGeometry(line, 40, 1.7, 22, false).toNonIndexed();
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = noise(x * 0.8 + y * 0.6, z * 0.8) - 0.5, bed = Math.sin(y * 3.4) * 0.10;
    p.setXYZ(i, x + t * 1.1 + Math.sign(x - at) * bed, y + (noise(z * 0.7, x * 0.7) - 0.5) * 0.7 + (y > 8 ? 0.4 : 0), z + t * 0.5);
  }
  // corners at one place share a normal
  g.computeVertexNormals();
  const n = g.attributes.normal as THREE.BufferAttribute, sum = new Map<string, THREE.Vector3>(), key = (i: number): string => `${Math.round(p.getX(i) * 300)},${Math.round(p.getY(i) * 300)},${Math.round(p.getZ(i) * 300)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) ?? new THREE.Vector3(); sum.set(k, v.add(new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)))); }
  for (let i = 0; i < p.count; i++) { const v = sum.get(key(i))!.clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  const lay = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) lay.set([1, n.getY(i) < -0.2 ? 0.55 : 0.95, 0, 0], i * 4);
  g.setAttribute('aLay', new THREE.BufferAttribute(lay, 4));
  g.deleteAttribute('uv');
  const m = new THREE.Mesh(g, material);
  m.name = 'DesertArch';
  m.castShadow = m.receiveShadow = true;
  return m;
}

interface Built { yard: Yard; update: Desert['update']; prepareFrame(eye: THREE.Vector3): void; dispose(): void }

function build(group: THREE.Group, phone: boolean): Built {
  const fine = REALISTIC && townPhotosReady();
  const ground = createDesertGround(phone);
  group.add(ground.group, arch(ground.material));

  // ---- the pool
  let water: THREE.Material;
  if (fine) {
    const mat = createRealisticWaterMaterial(new THREE.Vector3(0.4, 0.8, 0.3), 'mere');
    mat.uniforms.uCenter.value.set(OASIS.x, OASIS.z);
    registerWaterArea({ box: new THREE.Box3(new THREE.Vector3(OASIS.x - OASIS.w / 2, -0.4, OASIS.z - OASIS.d / 2), new THREE.Vector3(OASIS.x + OASIS.w / 2, 0.2, OASIS.z + OASIS.d / 2)), mat });
    water = mat;
  } else water = new THREE.MeshStandardMaterial({ color: 0x2f9aa6, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.86 });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 48), water);
  pool.name = 'Oasis';
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(OASIS.w * 0.56, OASIS.d * 0.56, 1);
  pool.position.set(OASIS.x, -0.12, OASIS.z);
  pool.receiveShadow = true;
  group.add(pool);

  // ---- what people built
  const yard = new Yard('Desert');
  DESERT_HOUSES.forEach((h, i) => yard.raise([{ x: h.x, z: h.z, fn: (b) => earthHouse(b, h, i) }]));
  const healer = DESERT_HOUSES[0];
  yard.raise([
    ...DESERT_STALLS.map((s, i) => ({ x: s.x, z: s.z, fn: (b: TownBuilder) => stall(b, 2.6, 1.7, s.cloth, i) })),
    { x: DESERT_WAGON.x + 0.2, z: DESERT_WAGON.z, fn: (b) => wagon(b) },
    { x: healer.x + healer.w / 2 + 0.75, z: healer.z + healer.d / 2 + 0.2, fn: signOfTheHealer },
  ]);
  yard.raise([{ x: X, z: -30.4, fn: hallGate }]);
  yard.raise([{ x: X, z: -62.2, fn: sunGate }]);
  yard.raise(SUN_PILLARS.map(([x, z]) => ({ x, z, fn: (b: TownBuilder) => sunPillar(b, Math.atan2(DESERT_HALL.x - x, DESERT_HALL.z - z)) })));
  for (const part of [DESERT_LAMPS.slice(0, 3), DESERT_LAMPS.slice(3, 6), DESERT_LAMPS.slice(6)]) yard.raise(part.map(([x, z]) => ({ x, z, turn: x > X ? -Math.PI / 2 : Math.PI / 2, fn: desertLamp })));
  yard.raise(DESERT_SIGNS.slice(0, 2).map((s) => ({ x: s.x, z: s.z, turn: 0.35, fn: marker })));
  yard.raise(DESERT_SIGNS.slice(2).map((s) => ({ x: s.x, z: s.z, turn: s.x > X + 10 ? -0.5 : -0.2, fn: marker })));
  for (const r of DESERT_ROCKS) if (r.h < 6) yard.raise([{ x: r.x, z: r.z, fn: (b) => stone(b, r.w * 0.56, (r.h / (r.w * 0.56)) * 0.72) }]);

  // ---- what grows. The corners of the pool are closed to walkers, so palms can stand there
  const r = seeded(2024);
  const [w, d] = [OASIS.w / 2, OASIS.d / 2];
  const palms: { x: number; y: number; z: number; fn: (b: TownBuilder) => void }[] = [];
  const plant = (x: number, z: number, high: number): void => { palms.push({ x, y: desertHeight(x, z), z, fn: (b) => palm(b, high) }); };
  for (const [a, b, h] of [[-0.93, -0.86, 6.8], [-0.80, -0.97, 5.2], [0.93, -0.88, 6.1], [-0.95, 0.86, 5.6], [0.92, 0.9, 7.2], [0.80, 0.98, 4.9]]) plant(OASIS.x + a * w, OASIS.z + b * d, h);
  for (const [x, z, h] of [[X - 23.6, 27, 6.5], [X - 24.8, 33, 7.4], [X - 23.4, 36.5, 5.4], [X + 23.8, 35.6, 6.8], [X + 24.6, 25, 7.2], [X - 6, 48.2, 6.4], [X + 5.5, 48.8, 7.3], [X + 12, 48, 5.6], [X - 23.8, 16.6, 6]]) plant(x, z, h);
  for (let i = 0; i < palms.length; i += 5) yard.raise(palms.slice(i, i + 5));
  const rim: typeof palms = [];
  for (let i = 0; i < 30; i++) {
    const a = r() * 6.283, x = OASIS.x + Math.sin(a) * w * 0.93, z = OASIS.z + Math.cos(a) * d * 0.93;
    if (Math.sin(a) > 0.86) continue; // the side people drink from
    rim.push({ x, y: Math.max(-0.2, desertHeight(x, z)), z, fn: (b) => reeds(b, 0.7 + r() * 0.5) });
  }
  yard.raise(rim, 70);

  const cells = new Map<string, typeof palms>();
  const wild = (count: number, low: number, high: number, fn: () => (b: TownBuilder) => void, onStone = false): void => {
    for (let i = 0, done = 0; i < count * 14 && done < count; i++) {
      const x = LAND.minX + r() * (LAND.maxX - LAND.minX), z = LAND.minZ + r() * (LAND.maxZ - LAND.minZ), away = awayFromPaths(x, z);
      if (away < low || away > high) continue;
      if (x > X - 9 && x < X + 9 && z < -61 && z > -70) continue; // in front of the gate
      const y = desertHeight(x, z), lies = Math.max(Math.abs(desertHeight(x + 0.7, z) - y), Math.abs(desertHeight(x, z + 0.7) - y));
      if (lies > 0.42 || (layAt(x, z).rock > 0.5) !== onStone) continue;
      const key = `${Math.floor(x / 26)},${Math.floor(z / 26)}`, of = cells.get(key) ?? [];
      cells.set(key, of);
      of.push({ x, y: y - 0.05, z, fn: fn() });
      done++;
    }
  };
  const k = phone ? 0.55 : 1;
  wild(40 * k, 1.3, 34, () => { const h = 2.6 + r() * 3; return (b) => saguaro(b, h); });
  wild(42 * k, 0.6, 18, () => { const s = 0.5 + r() * 0.5; return (b) => barrelCactus(b, s); });
  wild(46 * k, 0.6, 22, () => { const s = 0.7 + r() * 0.5; return (b) => agave(b, s); });
  wild(120 * k, 0.4, 32, () => { const s = 0.5 + r() * 0.55; return (b) => scrub(b, s); });
  wild(80 * k, 0.9, 34, () => { const s = 0.35 + r() ** 2 * 1.5; return (b) => stone(b, s); });
  wild(70 * k, 1.5, 30, () => { const s = 0.5 + r() * 0.5; return (b) => scrub(b, s); }, true);
  for (const list of cells.values()) yard.raise(list, phone ? 75 : 170);
  group.add(yard.group);

  const grass = createTufts({
    name: 'desert', fine, phone, patches: DESERT_PATCHES, height: desertHeight, seed: 77, plumes: true,
    root: fine ? 'vec3(0.130, 0.080, 0.022)' : 'vec3(0.34, 0.20, 0.045)', tip: fine ? 'vec3(0.430, 0.255, 0.058)' : 'vec3(0.80, 0.50, 0.115)', plume: fine ? 'vec3(0.50, 0.335, 0.150)' : 'vec3(0.86, 0.62, 0.30)',
    loose: {
      count: fine ? 9000 : phone ? 1500 : 3000, land: LAND, size: [0.32, 0.42],
      grows(x, z) {
        if (z < -30 && awayFromPaths(x, z) < 2) return false; // the court is swept
        if (awayFromPaths(x, z) > 34 || layAt(x, z).rock > 0.5 || fbm(x * 0.13 + 70, z * 0.13) < 0.56) return false;
        return !(Math.abs(x - 420) < 2.4 && z > -30 && z < 46);
      },
    },
  });
  group.add(grass.group);
  group.updateMatrixWorld(true);
  group.traverse((o) => { o.matrixAutoUpdate = false; });

  let last = 0;
  return {
    yard,
    update(elapsed, actors) {
      const dt = Math.min(0.1, Math.max(0, elapsed - last));
      last = elapsed;
      if (!fine) townLight.time.value = elapsed;
      const pressing: { x: number; z: number }[] = actors.fight ? [] : [actors.hero];
      for (const p of [actors.ally, actors.foe, ...actors.roamers]) if (p && pressing.length < 6) pressing.push(p);
      grass.press(elapsed, pressing, actors.fight, dt);
      if (fine) desertFeet.value.forEach((v, i) => {
        const p = i < pressing.length ? pressing[i] : actors.people[i - pressing.length];
        if (p) v.set(p.x, p.z, actors.fight && i < 2 ? 0.75 : 0.42);
        else v.set(1e4, 1e4, 0.4);
      });
    },
    prepareFrame(eye) {
      yard.look(eye);
      grass.prepare(eye);
    },
    dispose() {
      ground.dispose();
      yard.dispose();
      grass.dispose();
      water.dispose();
      pool.geometry.dispose();
    },
  };
}

export function createDesert(phone: boolean): Desert {
  const group = new THREE.Group();
  group.name = 'Desert';
  group.visible = false;
  group.userData.noGrassBake = true;
  let built: Built | null = null, job: Promise<void> | null = null, gone = false;
  return {
    group,
    get ready() { return built !== null; },
    get lamps() { return built?.yard.lights ?? []; },
    get windows() { return built?.yard.windows ?? []; },
    prepare() {
      job ??= Promise.resolve().then(() => { if (!gone) built = build(group, phone); }).catch((err) => { console.error('The desert could not be built.', err); });
      return job;
    },
    show(on) { group.visible = on; },
    applyAtmosphere(a) { if (group.visible) townLight.glow.value = a.lamps; },
    update(elapsed, actors) { if (group.visible) built?.update(elapsed, actors); },
    prepareFrame(eye) { if (group.visible) built?.prepareFrame(eye); },
    dispose() {
      gone = true;
      built?.dispose();
      built = null;
      group.removeFromParent();
    },
  };
}

/** Nima's wagon where it waits in Crossroads Town. */
export function createCaravan(): { group: THREE.Group; look(eye: THREE.Vector3): void; dispose(): void } {
  const yard = new Yard('Desert');
  yard.raise([{ x: CARAVAN_CAMP.x, z: CARAVAN_CAMP.z, turn: CARAVAN_CAMP.turn, fn: (b) => wagon(b) }], 90);
  yard.group.name = 'Caravan';
  return { group: yard.group, look: (eye) => yard.look(eye), dispose: () => { yard.group.removeFromParent(); yard.dispose(); } };
}
