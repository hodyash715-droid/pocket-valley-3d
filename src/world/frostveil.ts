import * as THREE from 'three';
import type { WorldTextureSet } from '../textures/proceduralTextures';
import { isWithinWalkableZones } from './terrain';
import { REALISTIC } from '../rendering/quality';
import { createRealisticWaterMaterial, registerWaterArea } from '../rendering/realisticWater';

/*
 * Frostveil Isle: a snowy island far north across the sea, reached only on Captain Merrow's ferry
 * from Tidewater once a rematch journey has begun. Harbor with two cabins at the pier, the Wilds
 * with the strongest wild creatures, and Frostveil Hall with Warden Isolde at the southern end.
 * Everything here is decoration; walkable areas, people and grass live in worldLayout / terrain.
 */

export interface FrostveilHandle {
  group: THREE.Group;
  update(elapsed: number): void;
  /** The island is only drawn while the player is on it (and the valley is not drawn from there). */
  setPlayer(x: number, z: number): void;
  dispose(): void;
}

/** Island centre, and the line south of which the player counts as "on the island". */
export const FROSTVEIL_CENTER = { x: 0, z: 410 };
export function isOnFrostveil(_x: number, z: number): boolean {
  return z > 300;
}

/** Where the ferry lands and where it brings the player back to. */
export const FROSTVEIL_ARRIVAL = { x: 2, z: 374, facing: 0 };
export const TIDEWATER_DOCK = { x: 68.6, z: -48.4, facing: -Math.PI / 2 };

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HALL = { x: 0, z: 441 };
const PILLARS: readonly [number, number][] = [
  [-10, 434],
  [10, 434],
  [-10, 448],
  [10, 448],
];

export function buildFrostveil(textures: WorldTextureSet): FrostveilHandle {
  const root = new THREE.Group();
  root.name = 'FrostveilIsle';
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };
  const animated: ((elapsed: number) => void)[] = [];
  const rand = rng(40417);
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
    track(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3 }));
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
  const { x: CX, z: CZ } = FROSTVEIL_CENTER;

  // ---------- Sea, shore and snow ----------
  // computers with the realistic picture: open sea with swell, mirror image and surf on the shore
  let sea: THREE.Material = std(0x2d6b93, { roughness: 0.18, metalness: 0.25 });
  if (REALISTIC) {
    const seaMat = createRealisticWaterMaterial(new THREE.Vector3(0.4, 0.8, 0.3), 'sea');
    seaMat.uniforms.uCenter.value.set(CX, CZ);
    sea = track(seaMat);
    registerWaterArea({ box: new THREE.Box3(new THREE.Vector3(CX - 260, -0.2, CZ - 260), new THREE.Vector3(CX + 260, 0.2, CZ + 260)), mat: seaMat });
  }
  const seaMesh = REALISTIC
    ? add(track(new THREE.PlaneGeometry(520, 520, 104, 104)), sea, CX, -0.06, CZ)
    : flat(520, 520, sea, CX, -0.06, CZ);
  if (REALISTIC) seaMesh.rotation.set(-Math.PI / 2, 0, 0);
  const disc = track(new THREE.CircleGeometry(1, 72));
  const shore = add(disc, std(0x9fb2bd, { map: tex(textures.dirtTrail, 14, 14), roughness: 0.95 }), CX, -0.03, CZ);
  shore.rotation.x = -Math.PI / 2;
  shore.scale.set(58, 56, 1);
  const snow = std(0xeef3f8, { bumpMap: tex(textures.grassBump, 22, 22), bumpScale: 0.05, roughness: 0.9 });
  const ground = add(disc, snow, CX, 0.004, CZ + 2);
  ground.rotation.x = -Math.PI / 2;
  ground.scale.set(56, 54, 1);

  // Packed-snow road from the pier to the hall
  const road = std(0xc9d3da, { map: tex(textures.cobblestone, 2, 22), roughness: 0.9 });
  flat(4.2, 84, road, 0, 0.02, 410);
  flat(28, 3.2, road, -25, 0.021, 410.5);
  flat(30, 3.2, road, 26, 0.021, 413);

  // ---------- Pier and the ferry ----------
  const planks = std(0x9a7650, { map: tex(textures.woodPlanks, 1, 9) });
  flat(7, 20, planks, 2, 0.08, 360);
  const beam = std(0x5c3f27);
  const postGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 1.6, 7));
  for (let z = 351; z <= 369; z += 3) for (const x of [-1.6, 5.6]) add(postGeo, beam, x, 0.1, z);
  // Captain Merrow's ship, moored on the east side of the pier
  const hullMat = std(0x7b3b2a, { map: tex(textures.woodPlanks, 1, 4) });
  const trimMat = std(0xe8e2d0);
  const hull = add(track(new THREE.BoxGeometry(3.4, 1.6, 9)), hullMat, 8.4, 0.35, 349);
  hull.castShadow = true;
  const bow = add(track(new THREE.CylinderGeometry(0.01, 1.7, 3.2, 4, 1)), hullMat, 8.4, 0.35, 343.5);
  bow.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
  bow.scale.set(1, 1, 0.47);
  add(track(new THREE.BoxGeometry(3.5, 0.18, 9.1)), trimMat, 8.4, 1.2, 349);
  add(track(new THREE.BoxGeometry(2.2, 1.3, 2.4)), std(0xd9cfb8), 8.4, 1.9, 351.1).castShadow = true;
  const mast = add(track(new THREE.CylinderGeometry(0.1, 0.13, 7.5, 8)), beam, 8.4, 4.8, 348.1);
  mast.castShadow = true;
  const sail = add(track(new THREE.PlaneGeometry(3.2, 4.2)), std(0xf4efe2, { side: THREE.DoubleSide }), 8.4, 5.2, 348.25);
  sail.rotation.y = Math.PI / 2;
  sail.castShadow = true;
  add(track(new THREE.BoxGeometry(0.6, 0.35, 0.02)), glowMat(0x5ec8ff, 0.6), 8.4, 8.4, 348.1); // pennant

  // ---------- Harbor cabins (medic and trader) ----------
  const wall = std(0xb48a5e, { map: tex(textures.woodPlanks, 2, 1) });
  const roof = std(0x4b5f78, { map: tex(textures.roofSlateLab, 2, 2) });
  const snowRoof = std(0xf6f9fc);
  const windowMat = glowMat(0xffd27a, 0.9);
  const roofGeo = track(new THREE.CylinderGeometry(1, 1, 1, 3, 1));
  for (const [x, sign] of [[-11, 0xe53935], [11, 0x2563eb]] as const) {
    const z = 374.4;
    add(track(new THREE.BoxGeometry(6, 3, 4.8)), wall, x, 1.5, z).castShadow = true;
    const r = add(roofGeo, roof, x, 3.75, z);
    r.rotation.set(0, 0, Math.PI / 2);
    r.rotation.order = 'ZYX';
    r.scale.set(1.8, 6.6, 3.1);
    r.castShadow = true;
    const cap = add(roofGeo, snowRoof, x, 4.05, z);
    cap.rotation.copy(r.rotation);
    cap.scale.set(1.25, 6.7, 2.2);
    add(track(new THREE.BoxGeometry(1.2, 2, 0.12)), std(0x5c3f27), x, 1, z + 2.42);
    for (const dx of [-1.9, 1.9]) add(track(new THREE.BoxGeometry(0.9, 0.8, 0.1)), windowMat, x + dx, 1.8, z + 2.43);
    const plate = add(track(new THREE.BoxGeometry(1.4, 0.7, 0.1)), std(sign), x, 2.75, z + 2.46);
    plate.castShadow = false;
    add(track(new THREE.CylinderGeometry(0.22, 0.26, 1.4, 8)), std(0x6d6d6d), x + 1.8, 4.3, z - 0.8); // chimney
  }

  // ---------- Frostveil Hall ----------
  const iceStone = std(0xcfe2ef, { map: tex(textures.gymStone, 6, 6), roughness: 0.55, metalness: 0.08 });
  flat(30, 26, iceStone, HALL.x, 0.03, HALL.z);
  const iceDark = std(0x8fbcd8, { map: tex(textures.gymStone, 4, 4), roughness: 0.25, metalness: 0.25 });
  const dais = add(track(new THREE.CylinderGeometry(7.2, 7.5, 0.2, 48)), iceDark, HALL.x, 0.1, HALL.z);
  dais.receiveShadow = true;
  const frostGlow = glowMat(0x8be3ff, 1.1);
  const ring = add(track(new THREE.RingGeometry(6.3, 6.8, 48)), frostGlow, HALL.x, 0.215, HALL.z);
  ring.rotation.x = -Math.PI / 2;
  // snowflake emblem: six arms with little branches
  const armGeo = track(new THREE.BoxGeometry(0.28, 0.02, 4.6));
  const twigGeo = track(new THREE.BoxGeometry(0.2, 0.02, 1.1));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    const arm = add(armGeo, frostGlow, HALL.x, 0.22, HALL.z);
    arm.rotation.y = a;
    for (const side of [-1, 1]) {
      for (const d of [1.3, -1.3]) {
        const twig = add(twigGeo, frostGlow, HALL.x + Math.sin(a) * d, 0.222, HALL.z + Math.cos(a) * d);
        twig.rotation.y = a + side * 0.75;
        twig.translateZ(Math.sign(d) * 0.4);
      }
    }
  }
  animated.push((t) => {
    frostGlow.emissiveIntensity = 0.9 + Math.max(0, Math.sin(t * 1.6)) * 0.45;
  });
  // ice pillars with a crystal on top
  const pillarMat = std(0xb8e2f6, { roughness: 0.15, metalness: 0.1, emissive: 0x2a6a8a, emissiveIntensity: 0.25 });
  const crystalMat = glowMat(0xbaf2ff, 1.4);
  const crystalGeo = track(new THREE.OctahedronGeometry(0.7, 0));
  for (const [x, z] of PILLARS) {
    add(track(new THREE.BoxGeometry(1.6, 0.5, 1.6)), iceDark, x, 0.25, z).castShadow = true;
    const p = add(track(new THREE.CylinderGeometry(0.55, 0.7, 5.6, 6)), pillarMat, x, 3.3, z);
    p.castShadow = true;
    const c = add(crystalGeo, crystalMat, x, 6.8, z);
    c.scale.set(0.8, 1.4, 0.8);
  }
  animated.push((t) => {
    crystalMat.emissiveIntensity = 1.2 + Math.sin(t * 1.2) * 0.35;
  });
  // a crown of ice shards behind the Warden
  const shardMat = std(0xd8f1fb, { roughness: 0.12, metalness: 0.05, emissive: 0x3b88b0, emissiveIntensity: 0.3 });
  const shardGeo = track(new THREE.ConeGeometry(1, 1, 5));
  for (let i = 0; i < 15; i++) {
    const a = -1.15 + (i / 14) * 2.3;
    const r = 13 + rand() * 1.5;
    const h = 3 + Math.cos(a) * 4.5 + rand() * 1.5;
    const s = add(shardGeo, shardMat, HALL.x + Math.sin(a) * r, h / 2, HALL.z + 1 + Math.cos(a) * r);
    s.scale.set(1 + rand() * 0.6, h, 1 + rand() * 0.6);
    s.rotation.set((rand() - 0.5) * 0.2, rand() * 3, (rand() - 0.5) * 0.2);
    s.castShadow = true;
  }

  // ---------- Snowy pines, rocks and ice crystals around the walkable land ----------
  const pineMat = std(0x2f5d46);
  const pineSnow = std(0xf4f8fb);
  const trunkMat = std(0x5b4130, { map: tex(textures.treeBark, 1, 2) });
  const coneGeo = track(new THREE.ConeGeometry(1, 1, 8));
  const trunkGeo = track(new THREE.CylinderGeometry(0.16, 0.22, 1, 6));
  const rockGeo = track(new THREE.DodecahedronGeometry(1, 0));
  const rockMat = std(0x8a949c, { map: tex(textures.gymStone, 1, 1) });
  const crystalCluster = glowMat(0x7fe0ff, 0.8);
  const free = (x: number, z: number, margin: number) => {
    for (const [dx, dz] of [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin], [margin, margin], [-margin, -margin], [margin, -margin], [-margin, margin]]) {
      if (isWithinWalkableZones(x + dx, z + dz)) return false;
    }
    return true;
  };
  const onLand = (x: number, z: number) =>
    ((x - CX) / 53) ** 2 + ((z - CZ - 2) / 51) ** 2 < 1 && !(x > -4 && x < 13 && z < 372); // keep the pier and ship clear
  let pines = 0;
  for (let i = 0; i < 900 && pines < 120; i++) {
    const x = CX + (rand() - 0.5) * 108;
    const z = CZ + (rand() - 0.5) * 104;
    if (!onLand(x, z) || !free(x, z, 1.6) || z < 372) continue;
    pines++;
    const h = 3.2 + rand() * 2.6;
    const tr = add(trunkGeo, trunkMat, x, 0.45, z);
    tr.scale.y = 0.9;
    for (const [k, y, w] of [[0, 0.95, 1.35], [1, 1.75, 1.0], [2, 2.45, 0.66]] as const) {
      const c = add(coneGeo, pineMat, x, y * (h / 3.4) + 0.4, z);
      c.scale.set(w * (h / 3.6), 1.4 * (h / 3.6), w * (h / 3.6));
      c.castShadow = k === 0;
      const sc = add(coneGeo, pineSnow, x, y * (h / 3.4) + 0.62, z);
      sc.scale.set(w * 0.62 * (h / 3.6), 0.7 * (h / 3.6), w * 0.62 * (h / 3.6));
    }
  }
  for (let i = 0; i < 400; i++) {
    const x = CX + (rand() - 0.5) * 108;
    const z = CZ + (rand() - 0.5) * 104;
    if (!onLand(x, z) || !free(x, z, 0.9)) continue;
    if (rand() < 0.55) {
      const r = 0.5 + rand() * 1.1;
      const rock = add(rockGeo, rockMat, x, r * 0.45, z);
      rock.scale.set(r, r * 0.75, r * (0.8 + rand() * 0.4));
      rock.rotation.set(rand(), rand() * 6, rand());
      rock.castShadow = r > 0.9;
      const cap = add(rockGeo, pineSnow, x, r * 0.86, z);
      cap.scale.set(r * 0.78, r * 0.25, r * 0.7);
    } else if (rand() < 0.5) {
      for (let k = 0; k < 3; k++) {
        const c = add(crystalGeo, crystalCluster, x + (rand() - 0.5) * 0.9, 0.35, z + (rand() - 0.5) * 0.9);
        c.scale.set(0.35 + rand() * 0.2, 0.7 + rand() * 0.7, 0.35 + rand() * 0.2);
        c.rotation.set((rand() - 0.5) * 0.6, rand() * 3, (rand() - 0.5) * 0.6);
      }
    }
  }
  animated.push((t) => {
    crystalCluster.emissiveIntensity = 0.65 + Math.sin(t * 0.8) * 0.2;
  });

  // ---------- Glacier peaks on the horizon all round the island ----------
  const peakMat = std(0x9fb4c6, { roughness: 0.9 });
  const peakSnow = std(0xf3f7fb, { roughness: 0.85 });
  const peakGeo = track(new THREE.ConeGeometry(1, 1, 7));
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rand() * 0.15;
    // keep the view to the north (the way home) a little more open
    const north = Math.sin(a) < -0.6;
    const d = (north ? 150 : 95) + rand() * 30;
    const x = CX + Math.cos(a) * d;
    const z = CZ + Math.sin(a) * d;
    const h = 26 + rand() * 30;
    const r = 18 + rand() * 14;
    const p = add(peakGeo, peakMat, x, h / 2 - 2, z);
    p.scale.set(r, h, r);
    const cap = add(peakGeo, peakSnow, x, h - 2 - h * 0.18, z);
    cap.scale.set(r * 0.38, h * 0.36, r * 0.38);
    p.userData.noShadow = true;
    cap.userData.noShadow = true;
  }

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
      root.visible = isOnFrostveil(x, z);
    },
    dispose() {
      root.removeFromParent();
      for (const d of disposables) d.dispose();
    },
  };
}
