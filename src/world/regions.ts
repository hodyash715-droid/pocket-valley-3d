import * as THREE from 'three';
import type { WorldTextureSet } from '../textures/proceduralTextures';
import { createTrophyModel } from '../models/trophy';
import { buildFeatheredPathRibbon } from './environment';
import { createCloudBank, type CloudBank, type CloudSpot } from './cloudBank';
import { isGateOpen, STORY_GATES } from './terrain';
import type { Town } from './realisticTown';
import { groundPhotosReady } from '../rendering/pbrSurfaces';
import { meadowState } from './meadowState';
import { shoreSand } from './shoreSand';
import { REALISTIC } from '../rendering/quality';
import { createRealisticWaterMaterial, registerWaterArea } from '../rendering/realisticWater';
import { seatAudience } from './town/audienceSeats';
import { boulder, championsGate, cupStand, fallenStar, lavaFields, ropeBarrier, shrinePillar, stands, starCrystals, starHeart, type CrystalSpot } from './town/farlands';
import { basalt, brazier, deck, tidePillar } from './town/props';
import { PASS_MOUTH } from '../data/volcano';

/*
 * Eastern regions added for the three-crest journey:
 * Lakeshore Trail -> Tidewater Town (Tide Crest) -> Ember Pass -> Ember Hall (Ember Crest) -> Cloud Summit.
 * Everything here is decoration; walkable areas, NPCs and grass live in worldLayout / terrain.
 */

export interface RegionsHandle {
  group: THREE.Group;
  /** Computers: real clouds round the summit; the caller tells them where the eye is. */
  clouds: CloudBank | null;
  update(dt: number, elapsed: number, crests: readonly string[]): void;
  dispose(): void;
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

export function buildEasternRegions(textures: WorldTextureSet, town: Town | null = null): RegionsHandle {
  const root = new THREE.Group();
  root.name = 'EasternRegions';
  const rand = rng(4242);
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };
  const animated: ((elapsed: number) => void)[] = [];

  const flat = (w: number, d: number, mat: THREE.Material, x: number, y: number, z: number, rotY = 0) => {
    const m = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), mat);
    m.rotation.set(-Math.PI / 2, 0, rotY);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const disc = (r: number, mat: THREE.Material, x: number, y: number, z: number, seg = 48) => {
    const m = new THREE.Mesh(track(new THREE.CircleGeometry(r, seg)), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const tex = (t: THREE.Texture, rx: number, ry: number) => {
    const c = track(t.clone());
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    c.repeat.set(rx, ry);
    c.needsUpdate = true;
    return c;
  };
  const std = (color: number, opts: THREE.MeshStandardMaterialParameters = {}) =>
    track(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts }));
  const glowMat = (color: number, k = 1.8) =>
    track(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.3 }));

  // ---------- Ground layers ----------
  const dirt = std(0xffffff, { map: tex(textures.dirtTrail, 6, 1), transparent: true, opacity: 0.95 });
  const cobble = std(0xffffff, { map: tex(textures.cobblestone, 6, 6), bumpMap: tex(textures.cobbleBump, 6, 6), bumpScale: 0.04 });
  const ash = std(0x6e5a4f, { map: tex(textures.dirtTrail, 8, 12), roughness: 0.95 });
  const summitStone = std(0xd9dee6, { map: tex(textures.gymStone, 6, 6), roughness: 0.8 });

  // Computers: paths with worn, uneven sides, like those of the valley
  const trail = town ? track(new THREE.MeshStandardMaterial({ color: 0xe0d3bd, map: tex(textures.dirtTrail, 1, 1), vertexColors: true, transparent: true, roughness: 0.9, depthWrite: false })) : null;
  const path = (pts: [number, number][], half: number, y: number): boolean => {
    if (!trail) return false;
    const m = new THREE.Mesh(track(buildFeatheredPathRibbon(pts, half, 0.72, y, pts.length * 7)), trail);
    m.receiveShadow = true;
    root.add(m);
    return true;
  };

  // Lakeshore path into Tidewater
  path([[22, -56], [30, -56.2], [38, -55.8], [46, -56.1], [54, -55.9], [66, -56]], 1.9, 0.03) || flat(44, 4.2, dirt, 44, 0.03, -56);
  // Tidewater cobble plaza and north road
  disc(10, cobble, 82, 0.035, -58);
  path([[82, -62.5], [81.9, -68], [82.1, -73], [82, -77.4]], 2.0, 0.03) || flat(4.5, 14, dirt, 82, 0.03, -70);
  // Volcanic floor across the pass, the hall and the summit approach
  flat(44, 54, ash, 82, 0.018, -100);
  flat(4.5, 26, std(0x8a6f5a, { map: tex(textures.dirtTrail, 1, 6) }), 82, 0.03, -88);
  // Pale summit stone
  flat(26, 22, summitStone, 82, 0.04, -137);

  // ---------- Lakeshore lake ----------
  const water = track(
    new THREE.MeshStandardMaterial({ color: 0x3c9be0, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88, emissive: 0x0d3b66, emissiveIntensity: 0.2 })
  );
  const grown = groundPhotosReady(); // computers: real sand, reeds and lilies (shoreSand.ts, waterside.ts)
  // computers: water that mirrors the mill, the trees and the sky
  const mere = REALISTIC ? track(createRealisticWaterMaterial(new THREE.Vector3(0.4, 0.8, 0.3), 'mere')) : null;
  if (mere) registerWaterArea({ box: new THREE.Box3(new THREE.Vector3(28, -0.2, -80), new THREE.Vector3(62, 0.2, -64)), mat: mere });
  const lake = new THREE.Mesh(track(new THREE.CircleGeometry(1, REALISTIC ? 96 : 48)), mere ?? water);
  lake.rotation.x = -Math.PI / 2;
  lake.scale.set(17, 8, 1);
  lake.position.set(45, 0.05, -72);
  root.add(lake);
  const inOval = (a: number, b: number): string => `(length((w - vec2(45.0, -72.0)) / vec2(${a.toFixed(2)}, ${b.toFixed(2)})) - 1.0)`;
  const sand = new THREE.Mesh(track(new THREE.CircleGeometry(1, grown ? 96 : 48)), grown ? track(shoreSand(`${inOval(17, 8)} * 9.5`, `-${inOval(19, 9.9)} * 11.5`)) : std(0xe8d7a8));
  sand.rotation.x = -Math.PI / 2;
  sand.scale.set(grown ? 19 : 18.5, grown ? 9.9 : 9.4, 1);
  if (grown) sand.receiveShadow = true;
  sand.position.set(45, 0.04, -72);
  root.add(sand);
  // reeds and lily pads
  const reed = std(0x5c8a3a);
  const pad = std(0x4caf50);
  for (let i = 0; i < 36; i++) {
    const a = rand() * Math.PI * 2;
    const x = 45 + Math.cos(a) * 17.5;
    const z = -72 + Math.sin(a) * 8.6;
    if (z > -64.2) continue;
    if (grown) {
      rand(), rand();
      meadowState.reeds.push({ x: 45 + (x - 45) * 0.955, y: 0.02, z: -72 + (z + 72) * 0.93, r: 0.5 });
      continue;
    }
    const r = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.05, 1 + rand() * 0.8, 5)), reed);
    r.position.set(x, 0.5, z);
    r.rotation.z = (rand() - 0.5) * 0.3;
    root.add(r);
  }
  for (let i = 0; i < 12; i++) {
    if (grown) {
      rand();
      meadowState.pads.push({ x: 36 + rand() * 18, y: 0.06, z: -76 + rand() * 7, bloom: i % 2 === 0 });
      continue;
    }
    const p = new THREE.Mesh(track(new THREE.CircleGeometry(0.5 + rand() * 0.4, 12)), pad);
    p.rotation.x = -Math.PI / 2;
    p.position.set(36 + rand() * 18, 0.07, -76 + rand() * 7);
    root.add(p);
  }
  animated.push((t) => {
    water.emissiveIntensity = 0.18 + Math.sin(t * 0.8) * 0.05;
  });

  // Little wooden dock with a ferry boat at Tidewater's lake edge
  const wood = std(0x9c6b43, { map: tex(textures.woodPlanks, 1, 2) });
  const dock = new THREE.Mesh(track(new THREE.BoxGeometry(3, 0.2, 7)), wood);
  dock.position.set(62, 0.15, -69);
  if (town) town.craft(62, 0, -69, 0, (b) => deck(b, 3, 7, 0.25));
  else root.add(dock);

  // ---------- Tidewater Hall (round pool arena) ----------
  const hallX = 86;
  const hallZ = -50;
  const rim = std(0xe6eef2, { map: tex(textures.gymStone, 4, 4) });
  const ring = new THREE.Mesh(track(new THREE.CylinderGeometry(7.2, 7.4, 0.18, 48)), rim);
  ring.position.set(hallX, 0.09, hallZ);
  ring.receiveShadow = true;
  if (!town) root.add(ring);
  const poolMat = track(new THREE.MeshStandardMaterial({ color: 0x48cae4, emissive: 0x0096c7, emissiveIntensity: 0.35, roughness: 0.1, transparent: true, opacity: 0.85 }));
  const pool = new THREE.Mesh(track(new THREE.RingGeometry(5.6, 6.8, 48)), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(hallX, 0.2, hallZ);
  if (!town) root.add(pool);
  const centerMat = std(0xf8fbfc, { map: tex(textures.cobblestone, 3, 3) });
  if (!town) disc(5.6, centerMat, hallX, 0.19, hallZ);
  town?.arena('tide', hallX, 0, hallZ, 0.06);
  const waveEmblem = glowMat(0x00b4d8, 0.9);
  const emblem = new THREE.Mesh(track(new THREE.TorusGeometry(1.6, 0.14, 8, 40, Math.PI * 1.4)), waveEmblem);
  emblem.rotation.x = -Math.PI / 2;
  emblem.position.set(hallX, 0.22, hallZ);
  if (!town) root.add(emblem);
  const pillarMat = std(0xdfe7ea);
  const orbMat = glowMat(0x90e0ef, 1.6);
  const tideOrbs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = hallX + Math.cos(a) * 7.9;
    const pz = hallZ + Math.sin(a) * 7.9;
    const pillar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.4, 2.6, 10)), pillarMat);
    pillar.position.set(px, 1.3, pz);
    pillar.castShadow = true;
    if (town) {
      town.craft(px, 0, pz, 0, tidePillar);
      town.shine(px, 2.9, pz, 0x9adcf4, 24, 12);
    } else root.add(pillar);
    const orb = new THREE.Mesh(track(new THREE.SphereGeometry(0.34, 16, 12)), orbMat);
    orb.position.set(px, 2.9, pz);
    root.add(orb);
    tideOrbs.push(orb);
  }
  animated.push((t) => {
    poolMat.emissiveIntensity = 0.3 + Math.sin(t * 1.4) * 0.1;
    tideOrbs.forEach((o, i) => (o.position.y = 2.9 + Math.sin(t * 1.6 + i) * 0.12));
  });

  // ---------- Volcanic decoration (rocks, lava streams, steam) ----------
  const rockMats = [std(0x5b4a42, { flatShading: true }), std(0x6d5a50, { flatShading: true }), std(0x4a3c36, { flatShading: true })];
  const rockGeo = track(new THREE.DodecahedronGeometry(1, 0));
  const lavaMat = glowMat(0xff6b1a, 1.6);
  const inPlay = (x: number, z: number) =>
    (x > 69 && x < 95 && z > -101 && z < -75) || (x > 67 && x < 97 && z > -125 && z < -99) || (x > 71 && x < 93 && z > -147 && z < -127) || (x > 77 && x < 87) ||
    // Starfall Plateau, its gate from the summit, and Crown Arena
    (x < 67.4 && z < -124.5) || (x > 65 && x < 73 && z > -142.5 && z < -131.5) || (x < 66.2 && z > -127.5 && z < -98);
  // the mouth of Bruna's lava tube, and a few steps of open ground in front of it
  const atTube = (x: number, z: number) => x > PASS_MOUTH.x - 4 && x < PASS_MOUTH.x + 10 && Math.abs(z - PASS_MOUTH.z) < 7.4;
  for (let i = 0; i < 160; i++) {
    const x = 60 + rand() * 46;
    const z = -150 + rand() * 76;
    if (inPlay(x, z)) continue;
    const s = 0.9 + rand() * 2.4;
    const r = new THREE.Mesh(rockGeo, rockMats[i % 3]);
    r.position.set(x, s * 0.35, z);
    r.scale.set(s, s * (0.7 + rand() * 0.8), s);
    r.rotation.set(rand(), rand() * 3, rand());
    if (atTube(x, z)) continue;
    r.castShadow = true;
    if (town) town.craft(x, 0, z, i * 1.7, (b) => boulder(b, s, r.scale.y / s));
    else root.add(r);
  }
  // Tall basalt columns framing the pass
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const z = -76 - (i >> 1) * 3.7;
    const x = 82 + side * (13.5 + rand() * 2);
    const h = 3 + rand() * 5;
    if (atTube(x, z)) continue;
    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.9, 1.1, h, 6)), rockMats[i % 3]);
    col.position.set(x, h / 2, z);
    col.castShadow = true;
    if (town) town.craft(x, 0, z, i, (b) => basalt(b, h));
    else root.add(col);
  }
  const streams = [
    [66, -90, 2.4, 18, 0.2],
    [98.6, -101, 2, 13, -0.15],
    [66.9, -112, 1.6, 15, 0.04],
    [100, -116, 2.2, 18, -0.1],
  ] as const;
  if (town) {
    const lava = lavaFields([
      ...streams.map(([x, z, w, d, turn]) => ({ x, y: 0.05, z, w: w + 1.6, d, turn })),
      // the ground of the pass has split here and there, beside the road
      ...([[73.4, -83.2, 0.5], [90.6, -86.6, -0.7], [74.6, -93.6, -0.35], [90.2, -95.4, 0.9], [71.4, -104.4, 0.2], [92.8, -106.8, -0.3], [71.6, -118.6, -0.6], [92.4, -119.6, 0.7]] as const).map(([x, z, turn]) => ({ x, y: 0.045, z, w: 3.2, d: 5.6, turn, crack: true })),
    ]);
    track(lava.geometry);
    track(lava.material as THREE.Material);
    root.add(lava);
    // the melt lights its banks from below
    for (const [x, z, w, d, turn] of streams) for (let k = -Math.floor(d / 5) / 2; k <= Math.floor(d / 5) / 2; k++) town.shine(x + Math.sin(turn) * k * 5, 0.5, z + Math.cos(turn) * k * 5, 0xff6a22, 1 + w * 0.7, 6.5, 0.35);
  } else for (const [x, z, w, d, rot] of streams) flat(w, d, lavaMat, x, 0.05, z, rot);
  animated.push((t) => {
    lavaMat.emissiveIntensity = 1.4 + Math.sin(t * 2.2) * 0.35;
  });

  // ---------- Ember Hall (obsidian arena with lava ring) ----------
  const ehX = 82;
  const ehZ = -112;
  const obsidian = std(0x2b2523, { roughness: 0.4, metalness: 0.2, map: tex(textures.gymStone, 4, 4) });
  const dais = new THREE.Mesh(track(new THREE.CylinderGeometry(8.4, 8.8, 0.2, 48)), obsidian);
  dais.position.set(ehX, 0.1, ehZ);
  dais.receiveShadow = true;
  if (!town) root.add(dais);
  town?.arena('ember', ehX, 0, ehZ, 0.06);
  if (town) for (let i = 0; i < 8; i++) town.shine(ehX + Math.cos((i / 8) * 6.283) * 7.4, 0.4, ehZ + Math.sin((i / 8) * 6.283) * 7.4, 0xff6a22, 2.4, 6.5, 0.35);
  const lavaRing = new THREE.Mesh(track(new THREE.RingGeometry(7.2, 7.9, 48)), lavaMat);
  lavaRing.rotation.x = -Math.PI / 2;
  lavaRing.position.set(ehX, 0.22, ehZ);
  if (!town) root.add(lavaRing);
  const sunEmblem = glowMat(0xffb703, 1.1);
  const sun = new THREE.Mesh(track(new THREE.RingGeometry(1.0, 1.5, 24)), sunEmblem);
  sun.rotation.x = -Math.PI / 2;
  sun.position.set(ehX, 0.23, ehZ);
  if (!town) root.add(sun);
  for (let i = 0; i < 8; i++) {
    const ray = new THREE.Mesh(track(new THREE.ConeGeometry(0.3, 1.2, 4)), sunEmblem);
    const a = (i / 8) * Math.PI * 2;
    ray.position.set(ehX + Math.cos(a) * 2.2, 0.24, ehZ + Math.sin(a) * 2.2);
    ray.rotation.set(-Math.PI / 2, 0, -a + Math.PI / 2);
    if (!town) root.add(ray);
  }
  const braziers: THREE.Mesh[] = [];
  const brazierBowl = std(0x3d3330, { metalness: 0.4, roughness: 0.5 });
  const fireMat = glowMat(0xff8c1a, 2.2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bx = ehX + Math.cos(a) * 9.6;
    const bz = ehZ + Math.sin(a) * 9.6;
    if (town) {
      town.craft(bx, 0, bz, 0, brazier);
      town.fire(bx, 1.32, bz, 0.8);
      continue;
    }
    const stand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.4, 1.6, 8)), brazierBowl);
    stand.position.set(bx, 0.8, bz);
    root.add(stand);
    const bowl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.7, 0.4, 0.4, 12)), brazierBowl);
    bowl.position.set(bx, 1.75, bz);
    root.add(bowl);
    const fire = new THREE.Mesh(track(new THREE.ConeGeometry(0.45, 1.3, 10)), fireMat);
    fire.position.set(bx, 2.5, bz);
    root.add(fire);
    braziers.push(fire);
  }
  animated.push((t) => {
    braziers.forEach((f, i) => {
      const k = 1 + Math.sin(t * 11 + i * 1.7) * 0.12;
      f.scale.set(1 / k, k, 1 / k);
    });
  });

  // ---------- Cloud Summit shrine ----------
  const shrineX = 82;
  const shrineZ = -142;
  const shrineStone = std(0xf1f4f8, { map: tex(textures.gymStone, 2, 2) });
  const shrineBase = new THREE.Mesh(track(new THREE.CylinderGeometry(3.4, 3.8, 0.5, 32)), shrineStone);
  shrineBase.position.set(shrineX, 0.25, shrineZ);
  if (!town) root.add(shrineBase);
  town?.arena('sky', shrineX, 0, shrineZ, 0.5);
  const skyGlow = glowMat(0xffd6f6, 1.2);
  const halo = new THREE.Mesh(track(new THREE.TorusGeometry(2.6, 0.12, 10, 48)), skyGlow);
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(shrineX, 0.55, shrineZ);
  if (!town) root.add(halo);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.34, 3.2, 10)), shrineStone);
    p.position.set(shrineX + Math.cos(a) * 4.6, 1.6, shrineZ + Math.sin(a) * 4.6);
    p.castShadow = true;
    if (town) town.craft(p.position.x, 0, p.position.z, a, shrinePillar);
    else root.add(p);
    const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.3, 12, 8)), skyGlow);
    cap.position.set(p.position.x, 3.35, p.position.z);
    root.add(cap);
  }
  // Clouds drifting around the summit edge
  const cloudMat = std(0xffffff, { roughness: 1, transparent: true, opacity: 0.92 });
  const cloudGeo = track(new THREE.SphereGeometry(1, 14, 10));
  const clouds: { m: THREE.Mesh; a: number; r: number; y: number }[] = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    const s = 1.6 + rand() * 2.4;
    m.scale.set(s * 1.6, s * 0.7, s);
    const entry = { m, a: rand() * Math.PI * 2, r: 15 + rand() * 6, y: -0.5 + rand() * 2 };
    clouds.push(entry);
    root.add(m);
  }
  const cloudSpots: CloudSpot[] = [];
  animated.push((t) => {
    clouds.forEach((c, i) => {
      const a = c.a + t * 0.02 * (i % 2 ? 1 : -1);
      const lift = Math.max(0, -Math.cos(a) - 0.35) * 14; // clear the road to Starfall Plateau
      c.m.position.set(82 + Math.cos(a) * c.r, c.y + lift, -137 + Math.sin(a) * c.r * 0.75);
    });
    skyGlow.emissiveIntensity = 1.0 + Math.sin(t * 1.3) * 0.3;
  });

  // ---------- Starfall Plateau (wild high country west of the summit) ----------
  const turf = std(0x86c7d6, { map: tex(textures.grass, 9, 6), bumpMap: tex(textures.grassBump, 9, 6), bumpScale: 0.03, roughness: 0.95 });
  flat(34.5, 24, turf, 52.6, 0.043, -136.5);
  const plateauPath = std(0xd8cdb8, { map: tex(textures.dirtTrail, 4, 1), transparent: true, opacity: 0.95 });
  path([[69.4, -135.2], [64, -135.4], [58.5, -135], [52.2, -135.3], [50.6, -135.2]], 1.25, 0.052) || flat(17, 2.8, plateauPath, 60.5, 0.052, -135.2);
  path([[52, -125], [52.2, -129], [51.8, -132], [52, -135.6]], 1.25, 0.053) || flat(2.8, 10.6, std(0xd8cdb8, { map: tex(textures.dirtTrail, 1, 3), transparent: true, opacity: 0.95 }), 52, 0.052, -130.6);

  if (town) town.craft(53.5, 0, -139.5, 0, fallenStar);
  // The fallen star: a dark, cracked stone in a shallow crater, still glowing.
  const starX = 53.5;
  const starZ = -139.5;
  const craterRim = new THREE.Mesh(track(new THREE.TorusGeometry(2.3, 0.42, 8, 28)), std(0x8d8577, { flatShading: true }));
  craterRim.rotation.x = -Math.PI / 2;
  craterRim.scale.set(1, 1, 0.55);
  craterRim.position.set(starX, 0.05, starZ);
  if (!town) root.add(craterRim);
  if (!town) disc(2.2, std(0x4a4652), starX, 0.055, starZ, 24);
  const starRock = new THREE.Mesh(track(new THREE.IcosahedronGeometry(1.35, 0)), std(0x2f2b3a, { flatShading: true, roughness: 0.6, metalness: 0.25 }));
  starRock.position.set(starX, 0.75, starZ);
  starRock.rotation.set(0.4, 0.7, 0.2);
  starRock.scale.set(1.1, 0.95, 1);
  starRock.castShadow = true;
  if (!town) root.add(starRock);
  const starGlow = glowMat(0x8fe9ff, 2.2);
  const starCore: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.62, 0)), starGlow);
  starCore.position.set(starX + 0.15, 1.85, starZ + 0.1);
  starCore.scale.set(0.8, 1.5, 0.8);
  starCore.userData.dynamic = true;
  town?.shine(starX + 0.15, 1.85, starZ + 0.1, 0xa8d8ff, 26, 13);
  if (town) {
    const heart = starHeart();
    starCore.geometry = track(heart.geometry);
    starCore.material = track(heart.material);
    starCore.scale.setScalar(1);
  }
  root.add(starCore);
  const crystals: CrystalSpot[] = [];
  const shardGeo = track(new THREE.OctahedronGeometry(0.3, 0));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const d = 1.25 + (i % 3) * 0.28;
    const shard = new THREE.Mesh(shardGeo, starGlow);
    shard.position.set(starX + Math.cos(a) * d, 0.35 + (i % 2) * 0.35, starZ + Math.sin(a) * d * 0.85);
    shard.scale.set(0.5, 1.2 + (i % 3) * 0.5, 0.5);
    shard.rotation.set(Math.cos(a) * 0.5, a, Math.sin(a) * 0.5);
    if (town) crystals.push({ x: starX + Math.cos(a) * (d + 0.25), y: 0.12, z: starZ + Math.sin(a) * (d + 0.25) * 0.9, tall: 0.55 + (i % 3) * 0.28, wide: 0.10 + (i % 2) * 0.04, count: 4, hue: i % 4 === 3 ? 0 : 1 });
    else root.add(shard);
  }

  // Star crystals growing along the plateau's rim.
  const crystalMats = [glowMat(0xb79bff, 1.3), glowMat(0x7fe7ff, 1.3), glowMat(0xffe08a, 1.1)];
  const crystalGeo = track(new THREE.ConeGeometry(0.34, 1.6, 5));
  const crystalSpots: [number, number][] = [
    [39, -147.2], [44.5, -147.6], [51, -147.3], [57, -147.7], [63.5, -147.2], [67.2, -144.6],
    [36.9, -143], [36.7, -137.5], [36.9, -128.5], [67.4, -130], [67.2, -127.2], [45.5, -127.2], [58.6, -127.3],
  ];
  crystalSpots.forEach(([cx, cz], i) => {
    const n = 3 + (i % 3);
    for (let k = 0; k < n; k++) {
      const c = new THREE.Mesh(crystalGeo, crystalMats[(i + k) % 3]);
      const s = 0.7 + rand() * 1.1;
      c.scale.set(s, s * (0.9 + rand() * 0.9), s);
      c.position.set(cx + (rand() - 0.5) * 1.3, c.scale.y * 0.7, cz + (rand() - 0.5) * 1.0);
      c.rotation.set((rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7);
      c.castShadow = true;
      if (!town) root.add(c);
    }
    town?.shine(cx, 1.1, cz, [0xa889ff, 0x7fe7ff, 0xffd27a][i % 3], 9, 8);
    if (town) crystals.push({ x: cx, y: 0, z: cz, tall: 1.9 + ((i * 5) % 4) * 0.42, wide: 0.24 + (i % 3) * 0.05, count: 7 + (i % 3) * 2, hue: i % 3 });
  });
  for (const m of town ? starCrystals(crystals) : []) { track(m.geometry); track(m.material as THREE.Material); root.add(m); }

  // Cloud sea along the plateau's north and west edges.
  const bankClouds: { m: THREE.Mesh; x: number; y: number; z: number; p: number }[] = [];
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    const s = 1.8 + rand() * 2.6;
    m.scale.set(s * 1.7, s * 0.65, s);
    const north = i % 2 === 0;
    const x = north ? 34 + rand() * 36 : 30 + rand() * 4;
    const z = north ? -152.5 - rand() * 4 : -150 + rand() * 24;
    bankClouds.push({ m, x, y: 0.2 + rand() * 1.6, z, p: rand() * 6 });
    root.add(m);
  }

  // The Long Stair to Loftwhistle climbs into a cloud of its own.
  const stairClouds: { m: THREE.Mesh; i: number }[] = [[0.4, 3.0, 0, 2.3], [-0.9, 3.4, 1.7, 1.5], [-0.8, 3.5, -1.7, 1.6], [1.6, 4.9, 0.6, 1.7], [0.6, 5.4, -0.9, 1.4], [2.2, 2.6, -1.8, 1.7]].map(([dx, y, dz, s], i) => {
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    m.scale.set(s, s * 0.8, s);
    m.position.set(98.6 + dx, y, -138.6 + dz);
    root.add(m);
    return { m, i };
  });

  // Computers: volumes of cloud drift along the same ways, and a sea of larger ones lies further out.
  let cloudBank: CloudBank | null = null;
  if (town) {
    clouds.forEach((c, i) => cloudSpots.push({
      size: c.m.scale.z * 0.95, shape: [5, 2, 7, 5, 0, 7][i % 6],
      at: (t, out) => {
        const a = c.a + t * 0.02 * (i % 2 ? 1 : -1), lift = Math.max(0, -Math.cos(a) - 0.35) * 14;
        out.set(82 + Math.cos(a) * (c.r + 2), Math.max(c.y, 0) * 0.5 - 0.5 + lift, -137 + Math.sin(a) * c.r * 0.78);
      },
    }));
    bankClouds.forEach((c, i) => cloudSpots.push({
      size: c.m.scale.z * 1.05, shape: [2, 7, 0, 5, 3, 7][i % 6],
      at: (t, out) => { out.set(c.x + Math.sin(t * 0.05 + c.p) * 1.6, c.y * 0.5 - 0.6 + Math.sin(t * 0.3 + c.p) * 0.12, c.z); },
    }));
    const far = rng(77);
    for (let i = 0; i < 26; i++) {
      const u = i / 25, x = 28 + u * 84 + (far() - 0.5) * 5, z = -160 - far() * 16 + Math.max(0, u - 0.8) * 90, size = 4 + far() * 4.5, p = far() * 6;
      cloudSpots.push({ size, shape: [0, 2, 1, 3, 6, 4, 2][i % 7], at: (t, out) => { out.set(x + Math.sin(t * 0.012 + p) * 5, -1.2 + Math.sin(t * 0.07 + p) * 0.3, z); } });
    }
    for (const { m, i } of stairClouds) { const at0 = m.position.clone(); cloudSpots.push({ size: m.scale.z * 1.25, shape: [0, 5, 2, 3, 6, 4][i % 6], at: (_t, out) => { out.copy(at0); } }); }
    cloudBank = createCloudBank(cloudSpots);
    if (cloudBank) {
      for (const c of [...clouds, ...bankClouds, ...stairClouds]) root.remove(c.m);
      root.add(cloudBank.mesh);
    }
  }

  // Falling stars streaking across the sky above the plateau.
  const streakMat = track(new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.9, fog: false }));
  const streakGeo = track(new THREE.CylinderGeometry(0.03, 0.14, 5.5, 6));
  const streaks = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(streakGeo, streakMat);
    m.rotation.set(0, 0, -1.02);
    m.userData.dynamic = true;
    m.userData.noShadow = true;
    root.add(m);
    return { m, offset: i * 2.9, x: 40 + i * 11, z: -150 - i * 3 };
  });

  animated.push((t) => {
    starGlow.emissiveIntensity = 1.9 + Math.sin(t * 1.7) * 0.5;
    starCore.position.y = 1.85 + Math.sin(t * 1.1) * 0.12;
    starCore.rotation.y = t * 0.5;
    crystalMats.forEach((m, i) => (m.emissiveIntensity = 1.15 + Math.sin(t * 1.3 + i * 2.1) * 0.3));
    for (const c of bankClouds) c.m.position.set(c.x + Math.sin(t * 0.05 + c.p) * 1.6, c.y + Math.sin(t * 0.3 + c.p) * 0.15, c.z);
    for (const sk of streaks) {
      const k = ((t + sk.offset) % 8.7) / 1.5; // one fall every 8.7 s, lasting 1.5 s
      sk.m.visible = k < 1;
      if (k < 1) sk.m.position.set(sk.x + k * 16, 24 - k * 10, sk.z);
    }
  });

  // ---------- Crown Arena (home of the Champions' Cup) ----------
  const arX = 52;
  const arZ = -113.5;
  const plaza = std(0xe9d9b6, { map: tex(textures.cobblestone, 7, 7), bumpMap: tex(textures.cobbleBump, 7, 7), bumpScale: 0.03 });
  flat(27.4, 28.4, plaza, arX, 0.046, arZ);
  const ringSand = std(0xf0deb0, { map: tex(textures.dirtTrail, 3, 3), roughness: 1 });
  if (!town) disc(8.2, ringSand, arX, 0.058, arZ, 56);
  town?.arena('crown', arX, 0, arZ, 0.058);
  const goldStone = std(0xd9a441, { roughness: 0.45, metalness: 0.35 });
  const ringEdge = new THREE.Mesh(track(new THREE.RingGeometry(8.2, 8.75, 56)), goldStone);
  ringEdge.rotation.x = -Math.PI / 2;
  ringEdge.position.set(arX, 0.062, arZ);
  if (!town) root.add(ringEdge);
  const midLine = flat(0.22, 16.2, std(0xffffff, { roughness: 0.9 }), arX, 0.064, arZ, Math.PI / 2);
  midLine.receiveShadow = false;
  if (town) root.remove(midLine);
  // Crown emblem in the middle of the ring
  const crownGlow = glowMat(0xffc94a, 0.9);
  const crownRing = new THREE.Mesh(track(new THREE.RingGeometry(1.45, 1.8, 40)), crownGlow);
  crownRing.rotation.x = -Math.PI / 2;
  crownRing.position.set(arX, 0.066, arZ);
  if (!town) root.add(crownRing);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const point = new THREE.Mesh(track(new THREE.CircleGeometry(0.5, 3)), crownGlow);
    point.rotation.set(-Math.PI / 2, 0, -a - Math.PI / 2);
    point.position.set(arX + Math.cos(a) * 2.45, 0.066, arZ + Math.sin(a) * 2.45);
    if (!town) root.add(point);
  }

  // Stepped stands on both sides, with a cheering crowd.
  const standStone = std(0xcbbd9c, { map: tex(textures.gymStone, 6, 1) });
  const crowdSpots: { x: number; y: number; z: number; face: number; p: number }[] = [];
  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 3; tier++) {
      const h = 0.55 * (tier + 1);
      const sx = arX + side * (10.75 + tier * 1.3);
      const stepBox = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, h, 18.4)), standStone);
      stepBox.position.set(sx, h / 2, arZ);
      stepBox.castShadow = true;
      if (!town) root.add(stepBox);
      for (let k = 0; k < 12; k++) {
        if ((k * 7 + tier * 3 + (side > 0 ? 1 : 0)) % 6 === 0) continue; // a few empty seats
        crowdSpots.push({ x: sx, y: h, z: arZ - 8.2 + k * 1.49 + (tier % 2) * 0.5, face: side > 0 ? -Math.PI / 2 : Math.PI / 2, p: rand() * 6.28 });
      }
    }
    // Back wall with banners in the colours of the three crests and the Cup
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 2.6, 18.8)), standStone);
    wall.position.set(arX + side * 14.3, 1.3, arZ);
    wall.castShadow = true;
    if (town) town.craft(arX + side * 10.1, 0, arZ, side > 0 ? 0 : Math.PI, stands);
    else root.add(wall);
    const bannerColors = [0xb08968, 0x48cae4, 0xff6b1a, 0xf2c14e];
    if (!town) bannerColors.forEach((color, i) => {
      const bz = arZ - 6.6 + i * 4.4;
      const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.09, 5.2, 6)), std(0x6b4a2f));
      pole.position.set(arX + side * 14.3, 2.6 + 2.4, bz);
      root.add(pole);
      const cloth = new THREE.Mesh(track(new THREE.PlaneGeometry(1.3, 2.3)), std(color, { side: THREE.DoubleSide, roughness: 0.9 }));
      cloth.position.set(arX + side * 14.3, 6.2, bz + 0.72);
      cloth.rotation.y = Math.PI / 2;
      cloth.userData.dynamic = true;
      root.add(cloth);
      animated.push((t) => {
        cloth.rotation.y = Math.PI / 2 + Math.sin(t * 1.8 + i + side) * 0.16;
      });
    });
    // Braziers at both ends of each stand
    for (const bz of [arZ - 8.75, arZ + 8.75]) {
      if (town) {
        town.craft(arX + side * 10.4, 0, bz, 0, brazier);
        town.fire(arX + side * 10.4, 1.32, bz, 0.8);
        continue;
      }
      const stand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.36, 1.5, 8)), brazierBowl);
      stand.position.set(arX + side * 10.4, 0.75, bz);
      root.add(stand);
      const bowl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.62, 0.36, 0.36, 12)), brazierBowl);
      bowl.position.set(arX + side * 10.4, 1.66, bz);
      root.add(bowl);
      const fire = new THREE.Mesh(track(new THREE.ConeGeometry(0.4, 1.15, 10)), fireMat);
      fire.position.set(arX + side * 10.4, 2.35, bz);
      root.add(fire);
      braziers.push(fire);
    }
  }
  // Crowd: instanced little spectators that bounce in their seats.
  const crowdBody = new THREE.InstancedMesh(track(new THREE.CapsuleGeometry(0.2, 0.34, 3, 8)), std(0xffffff, { roughness: 0.9 }), crowdSpots.length);
  const crowdHead = new THREE.InstancedMesh(track(new THREE.SphereGeometry(0.17, 10, 8)), std(0xffffff, { roughness: 0.8 }), crowdSpots.length);
  const shirtColors = [0xe76f51, 0x2a9d8f, 0xe9c46a, 0x457b9d, 0xb5179e, 0xf4a261, 0x8ecae6, 0x90be6d, 0xffffff, 0xd62828];
  const skinColors = [0xf2c9a0, 0xd9a273, 0xa9714b, 0x7a4f32, 0xffdfc4];
  const tint = new THREE.Color();
  crowdSpots.forEach((_, i) => {
    crowdBody.setColorAt(i, tint.setHex(shirtColors[Math.floor(rand() * shirtColors.length)]));
    crowdHead.setColorAt(i, tint.setHex(skinColors[Math.floor(rand() * skinColors.length)]));
  });
  crowdBody.frustumCulled = false;
  crowdHead.frustumCulled = false;
  crowdBody.castShadow = true;
  const crowd = town ? seatAudience(root, crowdSpots, arX, track) : null;
  if (!crowd) root.add(crowdBody, crowdHead);
  const seat = new THREE.Object3D();
  animated.push((t) => {
    if (crowd) { crowd.update(t); return; }
    crowdSpots.forEach((c, i) => {
      const hop = Math.max(0, Math.sin(t * 5.2 + c.p)) ** 3 * 0.22;
      seat.position.set(c.x, c.y + 0.37 + hop, c.z);
      seat.rotation.set(0, c.face, 0);
      seat.updateMatrix();
      crowdBody.setMatrixAt(i, seat.matrix);
      seat.position.y += 0.47;
      seat.updateMatrix();
      crowdHead.setMatrixAt(i, seat.matrix);
    });
    crowdBody.instanceMatrix.needsUpdate = true;
    crowdHead.instanceMatrix.needsUpdate = true;
  });

  // Gate wall between the plateau and the arena, with a crowned arch.
  const wallStone = std(0xbfb49a, { map: tex(textures.gymStone, 3, 1) });
  for (const wx of [43.2, 60.8]) {
    const seg = new THREE.Mesh(track(new THREE.BoxGeometry(8.6, 2.6, 1.3)), wallStone);
    seg.position.set(wx, 1.3, -126);
    seg.castShadow = true;
    if (town) continue;
    root.add(seg);
    for (let i = 0; i < 5; i++) {
      const merlon = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.55, 1.3)), wallStone);
      merlon.position.set(wx - 3.5 + i * 1.75, 2.87, -126);
      root.add(merlon);
    }
  }
  for (const px of [47.9, 56.1]) {
    const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 4.6, 1.7)), wallStone);
    pillar.position.set(px, 2.3, -126);
    pillar.castShadow = true;
    if (town) continue;
    root.add(pillar);
    const cap = new THREE.Mesh(track(new THREE.ConeGeometry(1.2, 1.1, 4)), goldStone);
    cap.position.set(px, 5.15, -126);
    cap.rotation.y = Math.PI / 4;
    root.add(cap);
  }
  const lintel = new THREE.Mesh(track(new THREE.BoxGeometry(9.7, 0.7, 1.2)), wallStone);
  lintel.position.set(52, 4.45, -126);
  lintel.castShadow = true;
  if (town) town.craft(52, 0, -126, 0, championsGate);
  else root.add(lintel);
  const archCrown = new THREE.Mesh(track(new THREE.TorusGeometry(0.7, 0.13, 8, 24)), crownGlow);
  archCrown.position.set(52, 5.6, -126);
  if (!town) root.add(archCrown);
  for (let i = -1; i <= 1; i++) {
    const tip = new THREE.Mesh(track(new THREE.ConeGeometry(0.2, 0.6, 4)), crownGlow);
    tip.position.set(52 + i * 0.55, 6.45 + (i === 0 ? 0.15 : 0), -126);
    if (!town) root.add(tip);
  }

  // The Cup itself, turning slowly on its pedestal inside the gate.
  const pedestal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.62, 0.75, 1.0, 8)), wallStone);
  pedestal.position.set(52, 0.5, -121.2);
  pedestal.castShadow = true;
  if (town) town.craft(52, 0, -121.2, 0, cupStand);
  else root.add(pedestal);
  const cupModel = createTrophyModel();
  cupModel.position.set(52, 1.0, -121.2);
  cupModel.scale.setScalar(0.95);
  cupModel.userData.dynamic = true;
  cupModel.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      track(mesh.geometry);
      track(mesh.material as THREE.Material);
    }
  });
  root.add(cupModel);
  animated.push((t) => {
    cupModel.rotation.y = t * 0.6;
    crownGlow.emissiveIntensity = 0.85 + Math.sin(t * 2) * 0.2;
  });

  // ---------- Story gate barriers ----------
  const fenceMat = std(0x8a5a35, { map: tex(textures.woodPlanks, 1, 1) });
  const ropeMat = std(0xd9c49a);
  const barriers = STORY_GATES.map((g) => {
    const grp = new THREE.Group();
    const horizontal = g.maxX - g.minX > g.maxZ - g.minZ;
    const cx = (g.minX + g.maxX) / 2;
    const cz = (g.minZ + g.maxZ) / 2;
    const span = horizontal ? g.maxX - g.minX : g.maxZ - g.minZ;
    grp.position.set(cx, 0, cz);
    if (!horizontal) grp.rotation.y = Math.PI / 2;
    if (town) {
      grp.add(...town.piece((b) => ropeBarrier(b, span)));
      root.add(grp);
      grp.userData.dynamic = true;
      return { id: g.id, grp };
    }
    for (let i = 0; i <= 4; i++) {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.14, 1.3, 8)), fenceMat);
      post.position.set(-span / 2 + (span * i) / 4, 0.65, 0);
      post.castShadow = true;
      grp.add(post);
    }
    for (const y of [0.55, 1.0]) {
      const rope = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, span, 6)), ropeMat);
      rope.rotation.z = Math.PI / 2;
      rope.position.set(0, y, 0);
      grp.add(rope);
    }
    const signBoard = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.7, 0.1)), fenceMat);
    signBoard.position.set(0, 1.0, 0.08);
    grp.add(signBoard);
    root.add(grp);
    grp.userData.dynamic = true; // toggled when the crest gate opens: never static-batch it
    return { id: g.id, grp };
  });

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.userData.noShadow === undefined && !(o as THREE.Mesh).receiveShadow) {
      (o as THREE.Mesh).receiveShadow = true;
    }
  });

  return {
    group: root,
    clouds: cloudBank,
    update(_dt, elapsed, _crests) {
      for (const b of barriers) b.grp.visible = !isGateOpen(b.id);
      for (const a of animated) a(elapsed);
    },
    dispose() {
      root.removeFromParent();
      cloudBank?.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
