import * as THREE from 'three';
import type { WorldTextureSet } from '../textures/proceduralTextures';
import { WORLD_LAYOUT } from '../data/worldLayout';
import { REALISTIC } from '../rendering/quality';
import type { Town } from './realisticTown';
import { groundPhotosReady } from '../rendering/pbrSurfaces';
import { meadowState } from './meadowState';
import { mushroomShapes, mushroomSkin, stormRod, walkEdge } from './town/farlands';
import { deck } from './town/props';
import { createRealisticWaterMaterial, registerWaterArea } from '../rendering/realisticWater';

/*
 * Mistfen Marsh and Stormspire Hall, north of Sunlit Forest (open with the Ember Crest).
 * A boardwalk crosses the marsh between dark pools and glowing mushrooms up to the storm warden's hall,
 * where four lightning rods stand round the arena and arc to each other now and then.
 * Everything here is decoration; walkable areas, people and grass live in worldLayout / terrain.
 */

export interface MistfenHandle {
  group: THREE.Group;
  update(elapsed: number): void;
  /** The marsh is only drawn while the player is in or next to it (Sunlit Forest, the marsh, the hall). */
  setPlayer(x: number, z: number): void;
  dispose(): void;
}

/** Sunlit Forest and everything north of it: the only places the marsh can be seen from. */
export function isNearMistfen(x: number, z: number): boolean {
  return x < -18 && z < -38;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Arena centre of Stormspire Hall. */
const HALL_X = -39;
const HALL_Z = -115;
/** Lightning rods round the arena (matching colliders in WORLD_LAYOUT.colliders). */
const RODS: readonly [number, number][] = [
  [-46.5, -109],
  [-31.5, -109],
  [-46.5, -121],
  [-31.5, -121],
];
/** Marsh pools: the two ponds added after the older ones in WORLD_LAYOUT.ponds. */
const POOLS = WORLD_LAYOUT.ponds.filter((p) => p.x < -26 && p.z < -72);

export function buildMistfen(textures: WorldTextureSet, town: Town | null = null): MistfenHandle {
  const root = new THREE.Group();
  root.name = 'MistfenMarsh';
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };
  const animated: ((elapsed: number) => void)[] = [];
  const rand = rng(9119);
  const tex = (t: THREE.Texture, rx: number, ry: number) => {
    const c = track(t.clone());
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    c.repeat.set(rx, ry);
    c.needsUpdate = true;
    return c;
  };
  const std = (color: number, opts: THREE.MeshStandardMaterialParameters = {}) =>
    track(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts }));
  const glowMat = (color: number, k = 1.6) =>
    track(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.35 }));
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    root.add(m);
    return m;
  };
  const flat = (w: number, d: number, mat: THREE.Material, x: number, y: number, z: number, rotY = 0) => {
    const m = add(track(new THREE.PlaneGeometry(w, d)), mat, x, y, z);
    m.rotation.set(-Math.PI / 2, 0, rotY);
    m.receiveShadow = true;
    return m;
  };

  // ---------- Marsh ground and boardwalk ----------
  const bog = std(0x8aa184, { map: tex(textures.forestGrass, 7, 8), roughness: 0.95 });
  flat(30, 34, bog, -39, 0.022, -85);
  const mud = std(0x5a4a38, { map: tex(textures.dirtTrail, 3, 3), roughness: 0.98 });
  const planks = std(0xa07a52, { map: tex(textures.woodPlanks, 1, 14) });
  if (town) for (let i = 0; i < 5; i++) {
    const z = -84.6 + (i - 2) * 7.5;
    town.craft(-39, 0, z, 0, (b) => deck(b, 3.2, 7.48, 0.07));
    for (const x of [-40.7, -37.3]) for (const s of [-1, 1]) town.craft(x, 0, z + s * 1.875, 0, (b) => walkEdge(b, 3.75));
  } else flat(3.2, 37.5, planks, -39, 0.05, -84.6);
  const beam = std(0x6b4a2e);
  const beamGeo = track(new THREE.BoxGeometry(0.16, 0.14, 37.5));
  if (!town) for (const x of [-40.62, -37.38]) add(beamGeo, beam, x, 0.07, -84.6);
  // stubby posts along the outer side of the beams (outside the walking line of the planks)
  const postGeo = track(new THREE.CylinderGeometry(0.09, 0.11, 0.55, 6));
  if (!town) for (let z = -68; z >= -102; z -= 3.4) {
    for (const x of [-40.8, -37.2]) add(postGeo, beam, x, 0.27, z);
  }

  // ---------- Pools with lily pads and reeds ----------
  // computers with the realistic picture: dark still marsh water that mirrors reeds and sky
  const water: THREE.Material = track(
    REALISTIC
      ? createRealisticWaterMaterial(new THREE.Vector3(0.4, 0.8, 0.3), 'marsh')
      : new THREE.MeshStandardMaterial({ color: 0x2f6a63, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.9, emissive: 0x0b2f33, emissiveIntensity: 0.3 })
  );
  if (REALISTIC && POOLS.length) {
    const box = new THREE.Box3();
    for (const p of POOLS) box.expandByPoint(new THREE.Vector3(p.x - p.w, -0.2, p.z - p.d)).expandByPoint(new THREE.Vector3(p.x + p.w, 0.2, p.z + p.d));
    registerWaterArea({ box, mat: water });
  }
  const padMat = std(0x4c9a47);
  const reedMat = std(0x6f8f3a);
  const cattailMat = std(0x6b4423);
  const lotusMat = std(0xf7d6e6);
  const circle = track(new THREE.CircleGeometry(1, 40));
  const padGeo = track(new THREE.CircleGeometry(1, 14, 0.35, Math.PI * 2 - 0.5));
  const reedGeo = track(new THREE.CylinderGeometry(0.03, 0.05, 1, 5));
  const tailGeo = track(new THREE.CapsuleGeometry(0.07, 0.22, 2, 6));
  const lotusGeo = track(new THREE.ConeGeometry(0.16, 0.18, 7));
  const grown = groundPhotosReady(); // computers: real reeds and lilies grow there instead (waterside.ts)
  for (const p of POOLS) {
    const rim = add(circle, mud, p.x, 0.03, p.z);
    rim.rotation.x = -Math.PI / 2;
    rim.scale.set(p.w * 0.56, p.d * 0.6, 1);
    const pool = add(circle, water, p.x, 0.06, p.z);
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(p.w * 0.48, p.d * 0.5, 1);
    for (let i = 0; i < 6; i++) {
      const a = rand() * Math.PI * 2;
      const r = rand() * 0.75;
      const s = 0.32 + rand() * 0.22;
      if (grown) {
        rand();
        meadowState.pads.push({ x: p.x + Math.cos(a) * r * p.w * 0.4, y: 0.066, z: p.z + Math.sin(a) * r * p.d * 0.4, bloom: i % 3 === 0 });
        continue;
      }
      const pad = add(padGeo, padMat, p.x + Math.cos(a) * r * p.w * 0.4, 0.075, p.z + Math.sin(a) * r * p.d * 0.4);
      pad.rotation.set(-Math.PI / 2, 0, rand() * 6);
      pad.scale.setScalar(s);
      if (i % 3 === 0) add(lotusGeo, lotusMat, pad.position.x, 0.16, pad.position.z);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rand() * 0.3;
      const x = p.x + Math.cos(a) * p.w * 0.5;
      const z = p.z + Math.sin(a) * p.d * 0.52;
      const h = 0.9 + rand() * 0.8;
      if (grown) {
        rand();
        meadowState.reeds.push({ x: p.x + Math.cos(a) * p.w * 0.47, y: 0.02, z: p.z + Math.sin(a) * p.d * 0.49, r: 0.34 });
        continue;
      }
      const reed = add(reedGeo, reedMat, x, h / 2, z);
      reed.scale.y = h;
      reed.rotation.z = (rand() - 0.5) * 0.25;
      if (i % 2 === 0) add(tailGeo, cattailMat, x, h - 0.05, z);
    }
  }

  // ---------- Glowing storm mushrooms along the marsh edges ----------
  const stemMat = std(0xeee3cc);
  const capMat = glowMat(0x4a5bd6, 0.55);
  const spotMat = glowMat(0xffe14a, 1.3);
  const real = town ? mushroomShapes() : null;
  if (town) {
    mushroomSkin(capMat);
    stemMat.color.setHex(0xb9ad95);
  }
  const stemGeo = track(real?.stem ?? new THREE.CylinderGeometry(0.07, 0.11, 1, 7));
  const capGeo = track(real?.cap ?? new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2));
  const spotGeo = track(new THREE.SphereGeometry(0.05, 6, 4));
  const spots: [number, number][] = [
    [-50.8, -73.6], [-50.6, -81.6], [-50.9, -90.2], [-50.4, -97.2], [-27.2, -73.6], [-27.0, -85.0],
    [-27.4, -94.8], [-34.6, -96.8], [-43.6, -82.6], [-34.4, -76.0], [-44.0, -97.6], [-28.6, -97.4],
  ];
  for (const [cx, cz] of spots) {
    town?.shine(cx, 0.7, cz, 0x7a8cff, 4, 5);
    const n = 2 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) {
      const x = cx + (rand() - 0.5) * 1.1;
      const z = cz + (rand() - 0.5) * 1.1;
      const h = 0.35 + rand() * 0.55;
      const r = 0.18 + h * 0.32;
      const stem = add(stemGeo, stemMat, x, h / 2, z);
      stem.scale.y = h;
      const cap = add(capGeo, capMat, x, h - 0.02, z);
      cap.scale.set(r, r * 0.6, r);
      if (town) {
        cap.rotation.set(Math.sin(x * 9) * 0.16, z * 5, Math.sin(z * 7) * 0.16);
        continue;
      }
      add(spotGeo, spotMat, x + r * 0.35, h + r * 0.42, z - r * 0.2);
      add(spotGeo, spotMat, x - r * 0.3, h + r * 0.45, z + r * 0.25);
    }
  }
  animated.push((t) => {
    capMat.emissiveIntensity = 0.5 + Math.sin(t * 0.9) * 0.18;
    spotMat.emissiveIntensity = 1.2 + Math.sin(t * 1.7) * 0.35;
  });

  // ---------- Stormspire Hall plaza and arena ----------
  const slate = std(0x8d96b3, { map: tex(textures.gymStone, 6, 6), roughness: 0.8 });
  flat(26, 28, slate, HALL_X, 0.03, -115);
  const darkStone = std(0x2c3150, { map: tex(textures.gymStone, 4, 4), roughness: 0.45, metalness: 0.2 });
  const dais = add(track(new THREE.CylinderGeometry(7.2, 7.5, 0.2, 48)), darkStone, HALL_X, 0.1, HALL_Z);
  dais.receiveShadow = true;
  if (town) root.remove(dais);
  town?.arena('storm', HALL_X, 0, HALL_Z, 0.06);
  const voltMat = glowMat(0xffd23a, 1.2);
  const ring = add(track(new THREE.RingGeometry(6.3, 6.8, 48)), voltMat, HALL_X, 0.215, HALL_Z);
  ring.rotation.x = -Math.PI / 2;
  if (town) root.remove(ring);
  // the storm emblem: a bolt inside a circle
  const bolt = new THREE.Shape();
  bolt.moveTo(0.35, 2.0);
  bolt.lineTo(-0.9, -0.15);
  bolt.lineTo(-0.05, -0.15);
  bolt.lineTo(-0.45, -2.0);
  bolt.lineTo(0.95, 0.35);
  bolt.lineTo(0.08, 0.35);
  bolt.closePath();
  const emblem = add(track(new THREE.ShapeGeometry(bolt)), voltMat, HALL_X, 0.22, HALL_Z);
  emblem.rotation.x = -Math.PI / 2;
  if (town) root.remove(emblem);
  const emblemRing = add(track(new THREE.RingGeometry(2.5, 2.8, 40)), voltMat, HALL_X, 0.22, HALL_Z);
  emblemRing.rotation.x = -Math.PI / 2;
  if (town) root.remove(emblemRing);
  animated.push((t) => {
    voltMat.emissiveIntensity = 1.0 + Math.max(0, Math.sin(t * 2.3)) * 0.5;
  });

  // ---------- Lightning rods and the arcs between them ----------
  const metal = std(0x6c7690, { metalness: 0.7, roughness: 0.35 });
  const baseMat = std(0x3a4060, { map: tex(textures.gymStone, 1, 1) });
  const orbMat = glowMat(0x7fe8ff, 2.0);
  const tops: THREE.Vector3[] = [];
  for (const [x, z] of RODS) {
    tops.push(new THREE.Vector3(x, 6.1, z));
    if (town) {
      town.craft(x, 0, z, 0, stormRod);
      town.shine(x, 6.1, z, 0x9be4ff, 60, 17);
      add(track(new THREE.SphereGeometry(0.33, 24, 16)), orbMat, x, 6.12, z);
      continue;
    }
    add(track(new THREE.BoxGeometry(1.1, 0.5, 1.1)), baseMat, x, 0.25, z).castShadow = true;
    const pole = add(track(new THREE.CylinderGeometry(0.09, 0.16, 5.4, 8)), metal, x, 3.2, z);
    pole.castShadow = true;
    for (const y of [1.6, 2.6, 3.6]) {
      const coil = add(track(new THREE.TorusGeometry(0.28, 0.05, 6, 16)), metal, x, y, z);
      coil.rotation.x = Math.PI / 2;
    }
    add(track(new THREE.SphereGeometry(0.34, 14, 10)), orbMat, x, 6.1, z);
  }
  // Arcs: thin zig-zag tubes that flash for a moment, one pair at a time.
  const arcMat = track(new THREE.MeshBasicMaterial({ color: 0xcff6ff, toneMapped: false }));
  const pairs: [number, number][] = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
  const arcs = pairs.map(([a, b], i) => {
    const from = tops[a];
    const to = tops[b];
    const pts: THREE.Vector3[] = [];
    const steps = 9;
    const arcRand = rng(300 + i);
    for (let k = 0; k <= steps; k++) {
      const p = from.clone().lerp(to, k / steps);
      if (k > 0 && k < steps) {
        p.y += Math.sin((k / steps) * Math.PI) * 1.1 + (arcRand() - 0.5) * 0.7;
        p.x += (arcRand() - 0.5) * 0.6;
        p.z += (arcRand() - 0.5) * 0.6;
      }
      pts.push(p);
    }
    const geo = track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 40, 0.05, 4, false));
    const arc = new THREE.Mesh(geo, arcMat);
    arc.visible = false;
    arc.userData.dynamic = true; // flashes on and off: never static-batch it
    arc.userData.noShadow = true;
    arc.castShadow = false;
    root.add(arc);
    return arc;
  });
  animated.push((t) => {
    // every 2.6 s one pair arcs for about a fifth of a second, flickering
    const slot = Math.floor(t / 2.6);
    const phase = t - slot * 2.6;
    const which = slot % arcs.length;
    const on = phase < 0.22 && Math.sin(phase * 90) > -0.3;
    for (let i = 0; i < arcs.length; i++) arcs[i].visible = on && i === which;
    orbMat.emissiveIntensity = on ? 3.2 : 1.8 + Math.sin(t * 3) * 0.25;
  });

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && o.userData.noShadow === undefined) mesh.receiveShadow = true;
  });

  return {
    group: root,
    update(elapsed) {
      for (const a of animated) a(elapsed);
    },
    setPlayer(x, z) {
      root.visible = isNearMistfen(x, z);
    },
    dispose() {
      root.removeFromParent();
      for (const d of disposables) d.dispose();
    },
  };
}
