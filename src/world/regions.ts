import * as THREE from 'three';
import type { WorldTextureSet } from '../textures/proceduralTextures';
import { isGateOpen, STORY_GATES } from './terrain';

/*
 * Eastern regions added for the three-crest journey:
 * Lakeshore Trail -> Tidewater Town (Tide Crest) -> Ember Pass -> Ember Hall (Ember Crest) -> Cloud Summit.
 * Everything here is decoration; walkable areas, NPCs and grass live in worldLayout / terrain.
 */

export interface RegionsHandle {
  group: THREE.Group;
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

export function buildEasternRegions(textures: WorldTextureSet): RegionsHandle {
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

  // Lakeshore path into Tidewater
  flat(44, 4.2, dirt, 44, 0.03, -56);
  // Tidewater cobble plaza and north road
  disc(10, cobble, 82, 0.035, -58);
  flat(4.5, 14, dirt, 82, 0.03, -70);
  // Volcanic floor across the pass, the hall and the summit approach
  flat(44, 54, ash, 82, 0.018, -100);
  flat(4.5, 26, std(0x8a6f5a, { map: tex(textures.dirtTrail, 1, 6) }), 82, 0.03, -88);
  // Pale summit stone
  flat(26, 22, summitStone, 82, 0.04, -137);

  // ---------- Lakeshore lake ----------
  const water = track(
    new THREE.MeshStandardMaterial({ color: 0x3c9be0, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88, emissive: 0x0d3b66, emissiveIntensity: 0.2 })
  );
  const lake = new THREE.Mesh(track(new THREE.CircleGeometry(1, 48)), water);
  lake.rotation.x = -Math.PI / 2;
  lake.scale.set(17, 8, 1);
  lake.position.set(45, 0.05, -72);
  root.add(lake);
  const sand = new THREE.Mesh(track(new THREE.CircleGeometry(1, 48)), std(0xe8d7a8));
  sand.rotation.x = -Math.PI / 2;
  sand.scale.set(18.5, 9.4, 1);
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
    const r = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.05, 1 + rand() * 0.8, 5)), reed);
    r.position.set(x, 0.5, z);
    r.rotation.z = (rand() - 0.5) * 0.3;
    root.add(r);
  }
  for (let i = 0; i < 12; i++) {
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
  root.add(dock);

  // ---------- Tidewater Hall (round pool arena) ----------
  const hallX = 86;
  const hallZ = -50;
  const rim = std(0xe6eef2, { map: tex(textures.gymStone, 4, 4) });
  const ring = new THREE.Mesh(track(new THREE.CylinderGeometry(7.2, 7.4, 0.18, 48)), rim);
  ring.position.set(hallX, 0.09, hallZ);
  ring.receiveShadow = true;
  root.add(ring);
  const poolMat = track(new THREE.MeshStandardMaterial({ color: 0x48cae4, emissive: 0x0096c7, emissiveIntensity: 0.35, roughness: 0.1, transparent: true, opacity: 0.85 }));
  const pool = new THREE.Mesh(track(new THREE.RingGeometry(5.6, 6.8, 48)), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(hallX, 0.2, hallZ);
  root.add(pool);
  const centerMat = std(0xf8fbfc, { map: tex(textures.cobblestone, 3, 3) });
  disc(5.6, centerMat, hallX, 0.19, hallZ);
  const waveEmblem = glowMat(0x00b4d8, 0.9);
  const emblem = new THREE.Mesh(track(new THREE.TorusGeometry(1.6, 0.14, 8, 40, Math.PI * 1.4)), waveEmblem);
  emblem.rotation.x = -Math.PI / 2;
  emblem.position.set(hallX, 0.22, hallZ);
  root.add(emblem);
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
    root.add(pillar);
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
    (x > 69 && x < 95 && z > -101 && z < -75) || (x > 67 && x < 97 && z > -125 && z < -99) || (x > 71 && x < 93 && z > -147 && z < -127) || (x > 77 && x < 87);
  for (let i = 0; i < 160; i++) {
    const x = 60 + rand() * 46;
    const z = -150 + rand() * 76;
    if (inPlay(x, z)) continue;
    const s = 0.9 + rand() * 2.4;
    const r = new THREE.Mesh(rockGeo, rockMats[i % 3]);
    r.position.set(x, s * 0.35, z);
    r.scale.set(s, s * (0.7 + rand() * 0.8), s);
    r.rotation.set(rand(), rand() * 3, rand());
    r.castShadow = true;
    root.add(r);
  }
  // Tall basalt columns framing the pass
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const z = -76 - (i >> 1) * 3.7;
    const x = 82 + side * (13.5 + rand() * 2);
    const h = 3 + rand() * 5;
    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.9, 1.1, h, 6)), rockMats[i % 3]);
    col.position.set(x, h / 2, z);
    col.castShadow = true;
    root.add(col);
  }
  for (const [x, z, w, d, rot] of [
    [66, -90, 2.4, 18, 0.2],
    [98, -86, 2, 14, -0.15],
    [64, -112, 2.6, 16, 0.1],
    [100, -116, 2.2, 18, -0.1],
  ] as const) {
    flat(w, d, lavaMat, x, 0.05, z, rot);
  }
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
  root.add(dais);
  const lavaRing = new THREE.Mesh(track(new THREE.RingGeometry(7.2, 7.9, 48)), lavaMat);
  lavaRing.rotation.x = -Math.PI / 2;
  lavaRing.position.set(ehX, 0.22, ehZ);
  root.add(lavaRing);
  const sunEmblem = glowMat(0xffb703, 1.1);
  const sun = new THREE.Mesh(track(new THREE.RingGeometry(1.0, 1.5, 24)), sunEmblem);
  sun.rotation.x = -Math.PI / 2;
  sun.position.set(ehX, 0.23, ehZ);
  root.add(sun);
  for (let i = 0; i < 8; i++) {
    const ray = new THREE.Mesh(track(new THREE.ConeGeometry(0.3, 1.2, 4)), sunEmblem);
    const a = (i / 8) * Math.PI * 2;
    ray.position.set(ehX + Math.cos(a) * 2.2, 0.24, ehZ + Math.sin(a) * 2.2);
    ray.rotation.set(-Math.PI / 2, 0, -a + Math.PI / 2);
    root.add(ray);
  }
  const braziers: THREE.Mesh[] = [];
  const brazierBowl = std(0x3d3330, { metalness: 0.4, roughness: 0.5 });
  const fireMat = glowMat(0xff8c1a, 2.2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bx = ehX + Math.cos(a) * 9.6;
    const bz = ehZ + Math.sin(a) * 9.6;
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
  root.add(shrineBase);
  const skyGlow = glowMat(0xffd6f6, 1.2);
  const halo = new THREE.Mesh(track(new THREE.TorusGeometry(2.6, 0.12, 10, 48)), skyGlow);
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(shrineX, 0.55, shrineZ);
  root.add(halo);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.34, 3.2, 10)), shrineStone);
    p.position.set(shrineX + Math.cos(a) * 4.6, 1.6, shrineZ + Math.sin(a) * 4.6);
    p.castShadow = true;
    root.add(p);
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
  animated.push((t) => {
    clouds.forEach((c, i) => {
      const a = c.a + t * 0.02 * (i % 2 ? 1 : -1);
      c.m.position.set(82 + Math.cos(a) * c.r, c.y, -137 + Math.sin(a) * c.r * 0.75);
    });
    skyGlow.emissiveIntensity = 1.0 + Math.sin(t * 1.3) * 0.3;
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
    update(_dt, elapsed, _crests) {
      for (const b of barriers) b.grp.visible = !isGateOpen(b.id);
      for (const a of animated) a(elapsed);
    },
    dispose() {
      root.removeFromParent();
      for (const d of disposables) d.dispose();
    },
  };
}
