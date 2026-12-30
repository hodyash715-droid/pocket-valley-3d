import * as THREE from 'three';
import { getCragRockBumpTexture } from '../models/materials';
import { REALISTIC } from '../rendering/quality';
import type { ElementType, VfxType } from '../types/game';
import { playCharge, playEvolutionBurst, playEvolutionCharge, playSignature, playTypeImpact } from './signature';
import type { BattleVfxController } from '../types/modules';
import { getGroundHeight } from '../world/terrain';
import { EffectCards, type EffectCard } from './effectCards';
import { EffectSolids, type EffectSolid } from './effectSolids';
import { dressEnergy, Energy, energyCard, energyFor, energyMaterial, isFire, isGreen, isWater, setEnergyClock } from './realEnergy';
import { brokenStones, dressLeaf, dressRock, dustCard, rootThorn } from './realMatter';

export interface ActiveParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  lifetime: number;
  gravity: number;
  drag: number;
  bounceY: number | null;
  scaleStart: number;
  scaleEnd: number;
  baseOpacity: number;
  baseEmissiveIntensity: number;
  /** Per-axis multiplier applied on top of the uniform scale (tall pillars, flat discs). */
  stretch?: THREE.Vector3;
  customUpdate?: (p: ActiveParticle, t: number, dt: number, elapsed: number) => void;
  /** Real flight in metres per second, for streaks and flames (computers only). */
  along?: THREE.Vector3;
  /** Drawn together with all others of its kind instead of by itself (computers only). */
  card?: EffectCard;
  /** A leaf or a splinter, drawn together with those of its shape (computers only). */
  solid?: EffectSolid;
}

interface ActiveEffect {
  root: THREE.Group;
  age: number;
  duration: number;
  resolved: boolean;
  resolve?: () => void;
  lights: THREE.Light[];
  ownedGeometries: THREE.BufferGeometry[];
  ownedMaterials: THREE.Material[];
  /** Pieces that are drawn together with all others of their shape (computers only). */
  solids?: EffectSolid[];
  onUpdate: (t: number, dt: number, elapsed: number) => void;
}

/** Build a crisp 4-point 3D celebration star geometry */
/** Radius of the cogwheel below. */
const COG_RADIUS = 0.5;
/** A cogwheel with twelve teeth and five spokes, looking along z. */
function createCogGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape(), teeth = 12, TAU = Math.PI * 2;
  for (let i = 0; i < teeth; i++) for (const [at, r] of [[0.0, 0.41], [0.22, 0.41], [0.32, COG_RADIUS], [0.68, COG_RADIUS], [0.78, 0.41]] as const) {
    const a = ((i + at) / teeth) * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0 && at === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  for (let i = 0; i < 5; i++) {
    const hole = new THREE.Path(), a0 = ((i + 0.12) / 5) * TAU, a1 = ((i + 0.88) / 5) * TAU;
    hole.absarc(0, 0, 0.32, a0, a1, false);
    hole.absarc(0, 0, 0.14, a1 - 0.12, a0 + 0.12, true);
    hole.closePath();
    shape.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.11, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1, curveSegments: 4 });
  geo.translate(0, 0, -0.055);
  return geo;
}

function createStarGeometry(outerR = 0.22, innerR = 0.08, depth = 0.05): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 4;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.3,
    bevelSize: depth * 0.22,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/** Build a sharp razor-leaf blade geometry for Leafstorm */
function createRazorLeafGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.18);
  shape.quadraticCurveTo(0.145, 0, 0, 0.25);
  shape.quadraticCurveTo(-0.145, 0, 0, -0.18);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.009);
  return geo;
}

/** Build a sleek crescent wind-blade geometry for Windslash */
function createCrescentBladeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.56, -Math.PI * 0.44, Math.PI * 0.44, false);
  shape.absarc(-0.19, 0, 0.47, Math.PI * 0.37, -Math.PI * 0.37, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 1,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.018);
  return geo;
}

/** Build a crisp downward chevron arrow geometry for Debuff */
function createChevronGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.18, 0.08);
  shape.lineTo(0, -0.11);
  shape.lineTo(0.18, 0.08);
  shape.lineTo(0.12, 0.14);
  shape.lineTo(0, 0.02);
  shape.lineTo(-0.12, 0.14);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -0.016);
  return geo;
}

/** Create an HDR emissive material calibrated to bloom softly above UnrealBloomPass threshold 0.94 */
function createHdrVfxMat(
  emissiveColor: number,
  emissiveIntensity: number,
  opts: {
    color?: number;
    opacity?: number;
    additive?: boolean;
    side?: THREE.Side;
    depthWrite?: boolean;
  } = {}
): THREE.MeshStandardMaterial {
  const additive = opts.additive ?? false;
  return inOneGo(new THREE.MeshStandardMaterial({
    color: opts.color ?? emissiveColor,
    roughness: 0.35,
    metalness: 0.02,
    emissive: new THREE.Color(emissiveColor),
    emissiveIntensity,
    transparent: true,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: opts.depthWrite ?? !additive,
  }));
}

/**
 * Computers: three.js draws a see-through surface with two sides twice, back and front, and works its program out anew
 * for each of the two, in every picture. For a splinter that flies for half a second one time is enough.
 */
function inOneGo<M extends THREE.Material>(mat: M): M {
  if (REALISTIC) mat.forceSinglePass = true;
  return mat;
}

/** Half the width of a cloud of dust at scale 1. */
const DUST_HALF = 0.396;

export class BattleVfxManager implements BattleVfxController {
  private readonly scene: THREE.Scene;
  private readonly root: THREE.Group;
  private readonly particles: ActiveParticle[] = [];
  private readonly effects: ActiveEffect[] = [];

  // Shared immutable unit geometries (never disposed on clear())
  public readonly sphereGeo: THREE.SphereGeometry;
  public readonly octaGeo: THREE.OctahedronGeometry;
  public readonly boulderGeo: THREE.DodecahedronGeometry;
  public readonly ringGeo: THREE.TorusGeometry;
  public readonly streakGeo: THREE.CylinderGeometry;
  public readonly ribbonGeo: THREE.PlaneGeometry;
  public readonly starGeo: THREE.ExtrudeGeometry;
  public readonly leafGeo: THREE.ExtrudeGeometry;
  public readonly crescentGeo: THREE.ExtrudeGeometry;
  public readonly cogGeo: THREE.ExtrudeGeometry;
  public readonly chevronGeo: THREE.ExtrudeGeometry;
  /** Flat unit disc (lying on the ground) for scorch marks and puddles, and an open unit column for pillars. */
  public readonly discGeo: THREE.CircleGeometry;
  public readonly pillarGeo: THREE.CylinderGeometry;

  /** Delayed callbacks on the effect clock, so multi-beat effects follow battle slow motion. */
  private readonly timers: { at: number; fn: () => void }[] = [];
  private time = 0;
  private readonly before = new THREE.Vector3();

  /** Computers with the realistic picture: broken stones and rolling dust (realMatter.ts). */
  private readonly stones: THREE.BufferGeometry[] = REALISTIC ? brokenStones() : [];
  private readonly dust: THREE.BufferGeometry | null = REALISTIC ? dustCard(DUST_HALF / 2.2) : null;
  private readonly cards = REALISTIC ? new EffectCards() : null;
  private readonly solids = REALISTIC ? new EffectSolids() : null;
  private readonly shard: THREE.BufferGeometry = REALISTIC ? this.stones[1].clone().scale(0.5, 0.56, 0.5) : this.stones[0];
  private readonly thorn: THREE.BufferGeometry | null = REALISTIC ? rootThorn() : null;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'battle-vfx-root';
    this.scene.add(this.root);
    if (this.cards && this.solids) this.root.add(this.solids.group, this.cards.mesh);

    this.sphereGeo = new THREE.SphereGeometry(0.18, 12, 10);
    this.octaGeo = new THREE.OctahedronGeometry(0.14, 0);
    this.boulderGeo = new THREE.DodecahedronGeometry(0.28, 0);
    this.ringGeo = new THREE.TorusGeometry(0.55, 0.055, 10, 28);
    this.streakGeo = new THREE.CylinderGeometry(0.024, 0.052, 0.78, 8);
    this.ribbonGeo = new THREE.PlaneGeometry(0.16, 0.56);
    this.starGeo = createStarGeometry();
    this.leafGeo = createRazorLeafGeometry();
    this.crescentGeo = createCrescentBladeGeometry();
    this.cogGeo = createCogGeometry();
    this.chevronGeo = createChevronGeometry();
    this.discGeo = new THREE.CircleGeometry(1, 28);
    this.discGeo.rotateX(-Math.PI / 2);
    this.pillarGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true);
    this.pillarGeo.translate(0, 0.5, 0);
    if (REALISTIC) this.prepare();
  }

  /** One speck of every material goes through the first picture, so that no blow has to wait for its shaders. */
  private prepare(): void {
    if (this.solids) {
      this.solids.add('leaf', this.leafGeo);
      this.solids.add('metal', this.cogGeo);
      for (const shape of [...this.stones, this.shard, this.thorn]) if (shape) this.solids.add('rock', shape);
    }
    const speck = { pos: new THREE.Vector3(0, -40, 0), lifetime: 0.4, scaleStart: 0.001, scaleEnd: 0.001 };
    this.spawnParticle({ ...speck, geo: this.sphereGeo, color: 0xff8a2a, additive: true });
    this.spawnParticle({ ...speck, geo: this.sphereGeo, color: 0xa89878 });
    this.spawnParticle({ ...speck, geo: this.boulderGeo, color: 0x7a6e5c, standard: true });
    this.spawnParticle({ ...speck, geo: this.leafGeo, color: 0x4d8a3a, standard: true });
    this.spawnParticle({ ...speck, geo: this.leafGeo, color: 0x4d8a3a, standard: true, flatShading: true });
    this.spawnParticle({ ...speck, geo: this.starGeo, color: 0xffe066, standard: true });
    this.spawnParticle({ ...speck, geo: this.cogGeo, color: 0xc89a4a, standard: true });
    // the great cogwheels are bare metal
    const cog = this.spawnParticle({ ...speck, geo: this.crescentGeo, color: 0xc89a4a, standard: true });
    Object.assign(cog.mat, { transparent: false, side: THREE.FrontSide, metalness: 0.82, roughness: 0.3 });
    // the boulders of the great rock attacks are solid: another program than the splinters
    const boulder = this.spawnParticle({ ...speck, geo: this.boulderGeo, color: 0x8c8376, standard: true });
    Object.assign(boulder.mat, { transparent: false, side: THREE.FrontSide });
    if (boulder.solid) {
      boulder.solid = undefined;
      this.root.add(boulder.mesh);
    }
    // what keeps the shape of its mesh is still drawn by itself (columns, blades, halos, the marks of the fighters)
    this.spawnParticle({ ...speck, geo: this.pillarGeo, color: 0xff8a2a, additive: true });
    for (const p of this.particles) p.mesh.frustumCulled = false;
    this.layCards();
  }

  /** Runs fn after `delay` seconds of effect time. */
  public later(delay: number, fn: () => void): void {
    this.timers.push({ at: this.time + Math.max(0, delay), fn });
  }

  /** Ensure airborne projectile endpoints sit cleanly at creature torso height even if ground coords passed */
  public liftAimPoint(v: THREE.Vector3): THREE.Vector3 {
    const out = v.clone();
    if (out.y < 0.25) out.y = 0.8;
    return out;
  }

  public getGroundPos(v: THREE.Vector3, yOffset = 0.08): THREE.Vector3 {
    return new THREE.Vector3(v.x, Math.max(0.05, v.y - 0.78) + yOffset, v.z);
  }

  public spawnParticle(opts: {
    geo: THREE.BufferGeometry;
    color: number;
    pos: THREE.Vector3;
    vel?: THREE.Vector3;
    rot?: THREE.Euler;
    rotVel?: THREE.Vector3;
    lifetime: number;
    scaleStart?: number;
    scaleEnd?: number;
    opacity?: number;
    gravity?: number;
    drag?: number;
    bounceY?: number | null;
    additive?: boolean;
    standard?: boolean;
    emissive?: number;
    emissiveIntensity?: number;
    flatShading?: boolean;
    bumpMap?: THREE.Texture;
    clearcoat?: number;
    stretch?: THREE.Vector3;
    /** Keep a non-additive particle out of the depth buffer (ground marks). */
    noDepthWrite?: boolean;
    customUpdate?: (p: ActiveParticle, t: number, dt: number, elapsed: number) => void;
  }): ActiveParticle {
    const baseOpacity = opts.opacity ?? 1;
    const emissiveIntensity = opts.emissiveIntensity ?? 0;
    const useStandard = opts.standard || emissiveIntensity > 0 || opts.clearcoat !== undefined;
    const energy = REALISTIC ? this.realEnergy(opts, emissiveIntensity) : null;
    const along = energy ? (energy.along = (opts.vel ?? new THREE.Vector3()).clone()) : undefined;

    let mat: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
    const onCard = energy !== null && opts.geo !== this.pillarGeo && opts.geo !== this.crescentGeo;
    if (energy && onCard) {
      mat = new THREE.MeshBasicMaterial({ color: energy.tint ?? opts.color, opacity: baseOpacity }); // only carries colour and cover
    } else if (energy) {
      mat = dressEnergy(new THREE.MeshBasicMaterial({ color: energy.tint ?? opts.color, opacity: baseOpacity }), energy);
    } else if (opts.clearcoat !== undefined) {
      mat = new THREE.MeshPhysicalMaterial({
        color: opts.color,
        roughness: 0.18,
        metalness: 0.06,
        clearcoat: opts.clearcoat,
        clearcoatRoughness: 0.08,
        emissive: new THREE.Color(opts.emissive ?? 0x000000),
        emissiveIntensity,
        transparent: true,
        opacity: baseOpacity,
        side: THREE.DoubleSide,
      });
    } else if (useStandard) {
      mat = new THREE.MeshStandardMaterial({
        color: opts.color,
        roughness: 0.44,
        metalness: 0.06,
        emissive:
          opts.emissive !== undefined
            ? new THREE.Color(opts.emissive)
            : new THREE.Color(emissiveIntensity > 0 ? opts.color : 0x000000),
        emissiveIntensity,
        flatShading: opts.flatShading ?? false,
        bumpMap: opts.bumpMap ?? null,
        bumpScale: opts.bumpMap ? 0.04 : 0,
        transparent: true,
        opacity: baseOpacity,
        side: THREE.DoubleSide,
        blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: !opts.additive,
      });
    } else {
      mat = new THREE.MeshBasicMaterial({
        color: opts.color,
        transparent: true,
        opacity: baseOpacity,
        side: THREE.DoubleSide,
        blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: !opts.additive,
      });
    }

    inOneGo(mat);

    let geo = opts.geo;
    if (energy) {
      if (onCard) geo = energyCard;
    } else if (this.stones.length && geo === this.boulderGeo && mat instanceof THREE.MeshStandardMaterial && !opts.additive) {
      geo = this.stones[Math.floor(Math.random() * this.stones.length)];
      dressRock(mat);
    } else if (this.thorn && geo === this.octaGeo && opts.standard && !opts.additive && mat instanceof THREE.MeshStandardMaterial) {
      // what breaks out of the ground: roots for the green ones, splinters of rock for the others
      const root = isGreen(opts.color);
      geo = root ? this.thorn : this.shard;
      dressRock(mat);
      if (root) mat.color.setHex(0x4e3d28);
      mat.emissive.setHex(0x000000);
    } else if (this.dust && geo === this.sphereGeo && mat instanceof THREE.MeshBasicMaterial && !opts.additive) {
      geo = this.dust;
    } else if (REALISTIC && geo === this.leafGeo && mat instanceof THREE.MeshStandardMaterial) dressLeaf(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(opts.pos);
    // the marks on the ground are flat cards here: they have to be laid down
    if (energy && opts.geo === this.discGeo) mesh.rotation.x = -Math.PI / 2;
    if (opts.rot) mesh.rotation.copy(opts.rot);
    const scaleStart = opts.scaleStart ?? 1;
    mesh.scale.setScalar(scaleStart);
    // cards are not things of the scene: all of them go into one draw
    const card: EffectCard | undefined =
      this.cards && (onCard || (this.dust && geo === this.dust)) ? { mesh, mat: mat as THREE.MeshBasicMaterial, look: energy, seed: Math.random(), size: DUST_HALF } : undefined;
    const solid: EffectSolid | undefined =
      mat instanceof THREE.MeshStandardMaterial && this.solids?.has(geo) && (geo === this.leafGeo || !opts.additive) ? { mesh, mat } : undefined;
    if (!card && !solid) this.root.add(mesh);

    const p: ActiveParticle = {
      mesh,
      mat,
      vel: opts.vel ? opts.vel.clone() : new THREE.Vector3(),
      rotVel: opts.rotVel ? opts.rotVel.clone() : new THREE.Vector3(),
      age: 0,
      lifetime: Math.max(0.05, opts.lifetime),
      gravity: opts.gravity ?? 0,
      drag: opts.drag ?? 0,
      bounceY: opts.bounceY ?? null,
      scaleStart,
      scaleEnd: opts.scaleEnd ?? 0.05,
      baseOpacity,
      baseEmissiveIntensity: emissiveIntensity,
      // cards that face the camera know their own shape
      stretch: energy && geo === energyCard ? undefined : opts.stretch,
      customUpdate: opts.customUpdate,
      along,
      card,
      solid,
    };
    if (opts.noDepthWrite) mat.depthWrite = false;
    if (p.stretch) mesh.scale.multiply(p.stretch);
    this.particles.push(p);
    return p;
  }

  /** Computers only: which kind of fire, water or light stands in for a glowing shape. */
  private realEnergy(o: Parameters<BattleVfxManager['spawnParticle']>[0], glow: number): ReturnType<typeof energyFor> {
    const shape =
      o.geo === this.sphereGeo ? 'ball'
      : o.geo === this.octaGeo || o.geo === this.starGeo ? 'splinter'
      : o.geo === this.ringGeo ? 'ring'
      : o.geo === this.streakGeo || o.geo === this.ribbonGeo ? 'streak'
      : o.geo === this.pillarGeo ? 'column'
      : o.geo === this.discGeo ? 'disc'
      : o.geo === this.crescentGeo ? 'blade'
      : null;
    if (!shape || (shape === 'splinter' && !o.additive)) return null;
    return energyFor({
      shape,
      color: o.color,
      additive: o.additive ?? false,
      glow,
      scale: Math.max(o.scaleStart ?? 1, o.scaleEnd ?? 0),
      lifetime: o.lifetime,
      gravity: o.gravity ?? 0,
      grounded: shape === 'ring' && Math.abs((o.rot?.x ?? 0) - Math.PI / 2) < 0.01 && o.pos.y - getGroundHeight(o.pos.x, o.pos.z) < 0.45,
    });
  }

  public addRingPulse(
    pos: THREE.Vector3,
    color: number,
    lifetime: number,
    scaleStart: number,
    scaleEnd: number,
    rotX = Math.PI / 2,
    additive = true,
    emissiveIntensity = 2.2
  ): ActiveParticle {
    if (REALISTIC && additive && scaleEnd > 2.4 && scaleEnd > scaleStart && pos.y - getGroundHeight(pos.x, pos.z) < 0.45) this.kickDust(pos, scaleEnd * 0.55, lifetime);
    return this.spawnParticle({
      geo: this.ringGeo,
      color,
      emissive: color,
      emissiveIntensity,
      pos,
      rot: new THREE.Euler(rotX, 0, 0),
      lifetime,
      scaleStart,
      scaleEnd,
      opacity: 0.94,
      additive,
    });
  }

  /** Computers only: one arm of a lightning bolt; returns its main bends, from which others branch off. */
  private boltOf(into: THREE.Group, from: THREE.Vector3, to: THREE.Vector3, bends: number, radius: number, jitter: number, core: THREE.Material, air: THREE.Material, owned: THREE.BufferGeometry[]): THREE.Vector3[] {
    const fine = 4;
    const swing = (amount: number): THREE.Vector3 => new THREE.Vector3((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount * 0.3, (Math.random() - 0.5) * amount);
    const main = Array.from({ length: bends + 1 }, (_, i) => {
      const p = from.clone().lerp(to, i / bends);
      return i > 0 && i < bends ? p.add(swing(jitter * 0.8)) : p;
    });
    const path: THREE.Vector3[] = [];
    for (let i = 0; i < bends; i++) for (let k = 0; k < fine; k++) path.push(main[i].clone().lerp(main[i + 1], k / fine).add(k ? swing(jitter * 0.17) : new THREE.Vector3()));
    path.push(main[bends]);
    const tube = (width: (t: number) => number, sides: number): THREE.BufferGeometry => {
      const position: number[] = [];
      const normal: number[] = [];
      const uv: number[] = [];
      const index: number[] = [];
      path.forEach((p, i) => {
        const ahead = path[Math.min(i + 1, path.length - 1)].clone().sub(path[Math.max(i - 1, 0)]).normalize();
        const u = new THREE.Vector3(1, 0, 0).addScaledVector(ahead, -ahead.x).normalize();
        const v = ahead.clone().cross(u);
        for (let k = 0; k < sides; k++) {
          const a = (k / sides) * 6.2832;
          const n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
          const w = width(i / (path.length - 1));
          position.push(p.x + n.x * w, p.y + n.y * w, p.z + n.z * w);
          normal.push(n.x, n.y, n.z);
          uv.push(k / sides, i / (path.length - 1));
          if (i) index.push(i * sides + k, (i - 1) * sides + k, i * sides + ((k + 1) % sides), i * sides + ((k + 1) % sides), (i - 1) * sides + k, (i - 1) * sides + ((k + 1) % sides));
        }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      owned.push(g);
      return g;
    };
    into.add(new THREE.Mesh(tube((t) => radius * (0.30 - 0.12 * t), 5), core), new THREE.Mesh(tube(() => radius * 2.8, 10), air));
    return main;
  }

  /** Computers only: a shock wave lifts the dust it runs over. */
  private kickDust(pos: THREE.Vector3, reach: number, lifetime: number): void {
    const count = Math.min(9, 5 + Math.round(reach));
    const from = Math.random() * 6.283;
    for (let i = 0; i < count; i++) {
      const a = from + (i / count) * 6.283 + Math.random() * 0.4;
      const speed = (reach / lifetime) * (0.75 + Math.random() * 0.5);
      this.spawnParticle({
        geo: this.sphereGeo,
        color: 0xbdb09c,
        pos: new THREE.Vector3(pos.x + Math.cos(a) * 0.35, pos.y + 0.1, pos.z + Math.sin(a) * 0.35),
        vel: new THREE.Vector3(Math.cos(a) * speed, 0.35 + Math.random() * 0.4, Math.sin(a) * speed),
        drag: 4.5,
        lifetime: 0.7 + Math.random() * 0.5,
        scaleStart: 0.7,
        scaleEnd: 2.2 + Math.random() * 1.2,
        opacity: 0.2,
        noDepthWrite: true,
      });
    }
  }

  /** Computers only: light that rises around someone who gains strength (`way` 1), or sinks and darkens (`way` -1). */
  private aura(base: THREE.Vector3, tint: number, core: number, way: 1 | -1): void {
    this.spawnParticle({ geo: this.pillarGeo, color: tint, emissive: tint, emissiveIntensity: 1, pos: base.clone(), lifetime: 0.9, scaleStart: 0.7, scaleEnd: 1.05, stretch: new THREE.Vector3(1, 2.6, 1), opacity: way > 0 ? 0.3 : 0.2, additive: true });
    for (let i = 0; i < 34; i++) {
      const a0 = i * 2.4;
      const r = 0.55 + Math.random() * 0.5;
      const from = way > 0 ? Math.random() * 0.4 : 1.7 + Math.random() * 0.5;
      const pace = way * (1.3 + Math.random() * 1.5);
      this.later((i / 34) * 0.42, () =>
        this.spawnParticle({
          geo: this.sphereGeo,
          color: i % 3 ? tint : core,
          emissive: tint,
          emissiveIntensity: 2,
          pos: new THREE.Vector3(base.x + Math.cos(a0) * r, base.y + from, base.z + Math.sin(a0) * r),
          lifetime: 0.6 + Math.random() * 0.35,
          scaleStart: 0.35 + Math.random() * 0.4,
          scaleEnd: 0.1,
          additive: true,
          customUpdate: (p) => {
            const a = a0 + p.age * 1.7 * way;
            p.mesh.position.set(base.x + Math.cos(a) * r, base.y + Math.max(0.05, from + pace * p.age), base.z + Math.sin(a) * r);
          },
        })
      );
    }
    if (way > 0) return;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.283 + Math.random();
      this.spawnParticle({
        geo: this.sphereGeo,
        color: 0x4a3a63,
        pos: new THREE.Vector3(base.x + Math.cos(a) * 0.7, base.y + 1.6 + Math.random() * 0.4, base.z + Math.sin(a) * 0.7),
        vel: new THREE.Vector3(Math.cos(a) * 0.25, -1.7, Math.sin(a) * 0.25),
        drag: 0.8,
        lifetime: 0.9 + Math.random() * 0.3,
        scaleStart: 0.8,
        scaleEnd: 2.3,
        opacity: 0.34,
        noDepthWrite: true,
      });
    }
  }

  /**
   * Computers only: what stands in for a glowing column. Fire climbs in flames, water shoots up as spray;
   * only light itself stays a column. False = draw the column.
   */
  public plume(ground: THREE.Vector3, color: number, radius: number, height: number, life: number): boolean {
    if (!REALISTIC) return false;
    if (color === 0xfff1b0) return true; // the white core of a fire column: the flames have their own
    const fire = isFire(color);
    if (!fire && !isWater(color)) return false;
    const count = Math.round(fire ? 5 + radius * 14 : 8 + radius * 18);
    const grown = fire ? 0.75 + radius * 0.95 : 0.9 + radius * 1.1;
    for (let i = 0; i < count; i++) {
      this.later((i / count) * life * (fire ? 0.75 : 0.55), () => {
        const a = Math.random() * 6.283;
        const r = radius * 0.55 * Math.sqrt(Math.random());
        const rise = height * (fire ? 1.0 : 1.7) * (0.55 + Math.random() * 0.6);
        this.spawnParticle({
          geo: this.sphereGeo,
          color: fire ? 0xff6a10 : 0xe2f3fa,
          emissive: color,
          emissiveIntensity: 1.5,
          pos: new THREE.Vector3(ground.x + Math.cos(a) * r, ground.y + 0.25 + Math.random() * 0.3, ground.z + Math.sin(a) * r),
          vel: new THREE.Vector3(Math.cos(a) * radius * 0.4, rise, Math.sin(a) * radius * 0.4),
          drag: fire ? 1.4 : 0.6,
          gravity: fire ? 0 : 11,
          lifetime: fire ? 0.45 + Math.random() * 0.35 : 0.8 + Math.random() * 0.4,
          scaleStart: grown * (fire ? 1.25 : 0.7),
          scaleEnd: grown * (fire ? 0.8 : 2.1),
          opacity: fire ? 1 : 0.6,
          additive: true,
        });
      });
    }
    return true;
  }

  /** Computers only: the body of a water jet, drops of every size and the spray around them. */
  private jetOfWater(at: THREE.Vector3, vel: THREE.Vector3, life: number): void {
    for (let i = 0; i < 3; i++) {
      this.spawnParticle({
        geo: this.sphereGeo,
        color: i ? 0xbfe6f7 : 0x6fc0e8,
        emissive: 0x6fc0e8,
        emissiveIntensity: 1,
        pos: at.clone().addScaledVector(vel, 0.0055 * i).add(new THREE.Vector3((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12)),
        vel,
        lifetime: life,
        scaleStart: 0.6 + Math.random() * 0.8,
        scaleEnd: 1 + Math.random() * 0.6,
        opacity: 0.85,
      });
    }
    this.spawnParticle({
      geo: this.sphereGeo,
      color: 0xe6f5fb,
      emissive: 0xe6f5fb,
      emissiveIntensity: 1,
      pos: at,
      vel,
      lifetime: life,
      scaleStart: 0.35,
      scaleEnd: 0.9,
      opacity: 0.4,
      additive: true,
    });
  }

  /** Computers only: water that bursts on something, as a crown of drops and mist. */
  public splashOfWater(at: THREE.Vector3, ground: number, count: number, force: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 6.283 + Math.random() * 0.5;
      const out = force * (0.35 + Math.random() * 0.75);
      const mist = i % 3 === 0;
      this.spawnParticle({
        geo: this.sphereGeo,
        color: mist ? 0xe6f5fb : 0xa9dcf2,
        emissive: 0xa9dcf2,
        emissiveIntensity: 1,
        pos: at.clone().add(new THREE.Vector3(Math.cos(a) * 0.2, (Math.random() - 0.4) * 0.3, Math.sin(a) * 0.2)),
        vel: new THREE.Vector3(Math.cos(a) * out, force * (0.4 + Math.random() * 0.8), Math.sin(a) * out),
        gravity: mist ? 3 : 10.5,
        drag: mist ? 2.6 : 0.4,
        bounceY: mist ? null : ground + 0.03,
        lifetime: 0.42 + Math.random() * 0.35,
        scaleStart: mist ? 0.7 : 0.35 + Math.random() * 0.75,
        scaleEnd: mist ? 2.2 : 0.25,
        opacity: mist ? 0.45 : 0.9,
        additive: mist,
      });
    }
  }

  /** Computers only: fire that bursts apart, and the smoke it leaves. */
  public burstOfFire(at: THREE.Vector3, count: number, reach: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 6.283 + Math.random();
      const out = reach * (0.5 + Math.random() * 0.9);
      this.spawnParticle({
        geo: this.sphereGeo,
        color: 0xff6a10,
        emissive: 0xff6a10,
        emissiveIntensity: 2,
        pos: at.clone().add(new THREE.Vector3(Math.cos(a) * 0.15, (Math.random() - 0.5) * 0.3, Math.sin(a) * 0.15)),
        vel: new THREE.Vector3(Math.cos(a) * out, 0.6 + Math.random() * 1.6, Math.sin(a) * out),
        drag: 3.6,
        gravity: -1.6,
        lifetime: 0.34 + Math.random() * 0.34,
        scaleStart: 0.9,
        scaleEnd: 1.7 + Math.random() * 0.7,
        additive: true,
      });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 6.283 + Math.random();
      this.later(0.12 + i * 0.05, () =>
        this.spawnParticle({
          geo: this.sphereGeo,
          color: 0x3b3431,
          pos: at.clone().add(new THREE.Vector3(Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3)),
          vel: new THREE.Vector3(Math.cos(a) * 0.5, 1.2 + Math.random() * 0.5, Math.sin(a) * 0.5),
          drag: 0.9,
          lifetime: 1 + Math.random() * 0.4,
          scaleStart: 1.2,
          scaleEnd: 3.6,
          opacity: 0.34,
          noDepthWrite: true,
        })
      );
    }
  }

  /** Spawns a graceful spiraling golden/colored star ribbon ascending around a center point */
  private spawnStarRibbon(
    center: THREE.Vector3,
    count: number,
    colors: number[],
    opts: {
      radius?: number;
      riseSpeed?: number;
      spinSpeed?: number;
      lifetime?: number;
      emissiveIntensity?: number;
      scale?: number;
      tighten?: number;
    } = {}
  ): void {
    const baseR = opts.radius ?? 0.82;
    const riseSpeed = opts.riseSpeed ?? 2.3;
    const spinSpeed = opts.spinSpeed ?? 6.2;
    const lifetime = opts.lifetime ?? 0.92;
    const emissiveIntensity = opts.emissiveIntensity ?? 2.6;
    const scale = opts.scale ?? 0.92;
    const tighten = opts.tighten ?? 0.42;

    for (let i = 0; i < count; i++) {
      const startAngle = (i / count) * Math.PI * 2;
      const strandR = baseR * (0.75 + (i % 3) * 0.22);
      const startY = center.y + (i % 4) * 0.14;
      const col = colors[i % colors.length];
      const useRibbon = i % 3 === 0;

      this.spawnParticle({
        geo: useRibbon ? this.ribbonGeo : i % 2 === 0 ? this.starGeo : this.octaGeo,
        color: col,
        emissive: col,
        emissiveIntensity,
        pos: new THREE.Vector3(
          center.x + Math.cos(startAngle) * strandR,
          startY,
          center.z + Math.sin(startAngle) * strandR
        ),
        rotVel: new THREE.Vector3(useRibbon ? 2 : 7, 11, useRibbon ? 5 : 9),
        lifetime: lifetime + (i % 3) * 0.12,
        scaleStart: scale * (useRibbon ? 1.1 : 0.95),
        scaleEnd: 0.05,
        additive: true,
        customUpdate: (p, t) => {
          const ang = startAngle + p.age * spinSpeed;
          const r = strandR * (1 - t * tighten) + Math.sin(t * Math.PI * 3) * 0.08;
          p.mesh.position.set(
            center.x + Math.cos(ang) * r,
            startY + p.age * riseSpeed,
            center.z + Math.sin(ang) * r
          );
          if (useRibbon) {
            p.mesh.rotation.y = -ang;
          }
        },
      });
    }
  }

  public spawnMoveVfx(vfx: VfxType, from: THREE.Vector3, to: THREE.Vector3): Promise<void> {
    const start = this.liftAimPoint(from);
    const end = this.liftAimPoint(to);

    switch (vfx) {
      case 'fireball':
        return this.playFireball(start, end, to);
      case 'waterjet':
        return this.playWaterjet(start, end, to);
      case 'leafstorm':
        return this.playLeafstorm(start, end, to);
      case 'lightning':
        return this.playLightning(start, end, to);
      case 'rocksmash':
        return this.playRocksmash(start, end, to);
      case 'windslash':
        return this.playWindslash(start, end);
      case 'cogstrike':
        return this.playCogstrike(start, end, to);
      case 'buff':
        return this.playBuff(to);
      case 'debuff':
        return this.playDebuff(to);
      case 'tackle':
      default:
        return this.playTackle(start, end, to);
    }
  }

  /* =========================================================================
   * 1. FIREBALL — Blazing HDR plasma orb + ember helix + fiery shockwave blast
   * ========================================================================= */
  private playFireball(start: THREE.Vector3, end: THREE.Vector3, rawTo: THREE.Vector3): Promise<void> {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.root.add(group);

      const coreMat = createHdrVfxMat(0xfff6bf, 3.3, { color: 0xffffff });
      const midMat = createHdrVfxMat(0xff9e1c, 2.5, { opacity: 0.9, additive: true });
      const outerMat = createHdrVfxMat(0xff3b00, 1.9, { opacity: 0.75, additive: true });

      const core = new THREE.Mesh(this.sphereGeo, coreMat);
      core.scale.setScalar(1.38);
      const mid = new THREE.Mesh(this.sphereGeo, midMat);
      mid.scale.setScalar(2.08);
      const outer = new THREE.Mesh(this.sphereGeo, outerMat);
      outer.scale.setScalar(2.85);
      group.add(core, mid, outer);
      // computers: a tongue of flame around a hot heart, its tail behind it
      const flight = new THREE.Vector3();
      const was = start.clone();
      if (REALISTIC) {
        group.remove(core, mid, outer);
        for (const [size, power] of [[0.62, 1.0], [0.40, 1.5]]) group.add(new THREE.Mesh(energyCard, energyMaterial(0xff7a18, { kind: Energy.Flame, size, power, along: flight, shape: { value: 1 } })));
      }

      // No real light here: adding or removing a light makes every material in the scene recompile its
      // shader, which froze the game for a moment whenever several partners attacked at once.

      let trailAcc = 0;
      let exploded = false;

      const effect: ActiveEffect = {
        root: group,
        age: 0,
        duration: 0.56,
        resolved: false,
        resolve,
        lights: [],
        ownedGeometries: [],
        ownedMaterials: [coreMat, midMat, outerMat],
        onUpdate: (t, dt, elapsed) => {
          const arcY = Math.sin(t * Math.PI) * 1.2;
          group.position.lerpVectors(start, end, t);
          group.position.y += arcY;
          if (dt > 0) flight.copy(group.position).sub(was).divideScalar(dt);
          was.copy(group.position);
          if (REALISTIC) group.visible = t < 0.94;

          const pulse = 1 + Math.sin(elapsed * 36) * 0.16;
          outer.scale.setScalar(2.85 * pulse);
          mid.scale.setScalar(2.08 / Math.sqrt(pulse));

          // Spiral HDR ember ribbon trail
          trailAcc += dt;
          while (trailAcc >= 0.018) {
            trailAcc -= 0.018;
            const spiral = elapsed * 24;
            const sparkColor = Math.random() > 0.42 ? 0xffb703 : 0xff4500;
            this.spawnParticle({
              geo: Math.random() > 0.5 ? this.octaGeo : this.sphereGeo,
              color: sparkColor,
              emissive: sparkColor,
              emissiveIntensity: 2.5,
              pos: group.position
                .clone()
                .add(
                  new THREE.Vector3(
                    Math.cos(spiral) * 0.24,
                    Math.sin(spiral) * 0.24,
                    (Math.random() - 0.5) * 0.25
                  )
                ),
              vel: new THREE.Vector3(
                (Math.random() - 0.5) * 1.5,
                0.75 + Math.random() * 1.5,
                (Math.random() - 0.5) * 1.5
              ),
              rotVel: new THREE.Vector3(7, 9, 6),
              lifetime: 0.34 + Math.random() * 0.16,
              scaleStart: 0.72,
              scaleEnd: 0.04,
              additive: true,
            });
          }

          // Explosive HDR fiery detonation + ground impact shockwave ring!
          if (t >= 0.92 && !exploded) {
            exploded = true;
            const ground = this.getGroundPos(rawTo, 0.08);
            this.addRingPulse(ground, 0xff5a00, 0.44, 0.35, 3.6, Math.PI / 2, true, 2.7);
            this.addRingPulse(end, 0xffd166, 0.36, 0.28, 2.8, 0.45, true, 3.0);
            if (REALISTIC) this.burstOfFire(end, 13, 3.4);

            this.spawnParticle({
              geo: this.sphereGeo,
              color: 0xffffff,
              emissive: 0xffe88c,
              emissiveIntensity: 3.4,
              pos: end.clone(),
              lifetime: 0.2,
              scaleStart: 2.6,
              scaleEnd: 0.1,
              additive: true,
            });

            for (let i = 0; i < 28; i++) {
              const dir = new THREE.Vector3(
                Math.random() - 0.5,
                Math.random() * 0.9 - 0.12,
                Math.random() - 0.5
              ).normalize();
              const speed = 2.6 + Math.random() * 4.8;
              const colors = [0xfff6b8, 0xffbe0b, 0xff5400, 0xe63946];
              const col = colors[i % colors.length];
              this.spawnParticle({
                geo: i % 3 === 0 ? this.starGeo : this.octaGeo,
                color: col,
                emissive: col,
                emissiveIntensity: 2.6,
                pos: end.clone(),
                vel: dir.multiplyScalar(speed),
                rotVel: new THREE.Vector3(10, 8, 12),
                gravity: 4.8,
                drag: 2.1,
                lifetime: 0.38 + Math.random() * 0.24,
                scaleStart: 1.05 + Math.random() * 0.48,
                scaleEnd: 0.05,
                additive: true,
              });
            }
          }
        },
      };

      this.effects.push(effect);
    });
  }

  /* =========================================================================
   * 2. WATERJET — Clearcoat pressurized stream + curving water splash foam arcs!
   * ========================================================================= */
  private playWaterjet(start: THREE.Vector3, end: THREE.Vector3, rawTo: THREE.Vector3): Promise<void> {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.root.add(group);

      const dir = end.clone().sub(start);
      const forward = dir.clone().normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, forward).normalize();
      const ground = this.getGroundPos(rawTo, 0.06);

      let emitAcc = 0;
      let splashAcc = 0;
      let foamArcFired = false;

      const effect: ActiveEffect = {
        root: group,
        age: 0,
        duration: 0.62,
        resolved: false,
        resolve,
        lights: [],
        ownedGeometries: [],
        ownedMaterials: [],
        onUpdate: (t, dt, elapsed) => {
          // Rapid pressurized stream of clearcoat sapphire spheres + glowing aqua core foam
          emitAcc += dt;
          while (emitAcc >= 0.016 && t < 0.78) {
            emitAcc -= 0.016;
            const spiral = elapsed * 26 + Math.random() * 0.7;
            const spread = 0.14;
            const spawnPos = start
              .clone()
              .addScaledVector(right, Math.cos(spiral) * spread)
              .addScaledVector(up, Math.sin(spiral) * spread);

            const travelTime = 0.23;
            const vel = end
              .clone()
              .sub(spawnPos)
              .divideScalar(travelTime)
              .add(
                new THREE.Vector3(
                  (Math.random() - 0.5) * 0.55,
                  (Math.random() - 0.5) * 0.55,
                  (Math.random() - 0.5) * 0.55
                )
              );

            if (REALISTIC) this.jetOfWater(spawnPos, vel, travelTime);
            const isFoam = Math.random() > 0.64;
            this.spawnParticle({
              geo: this.sphereGeo,
              color: isFoam ? 0xf0fbff : Math.random() > 0.42 ? 0x38bdf8 : 0x1d7df2,
              emissive: isFoam ? 0xbae6fd : 0x0ea5e9,
              emissiveIntensity: isFoam ? 2.1 : 1.15,
              clearcoat: isFoam ? undefined : 1.0,
              pos: spawnPos,
              vel,
              lifetime: travelTime + 0.04,
              scaleStart: isFoam ? 0.6 : 0.98 + Math.random() * 0.42,
              scaleEnd: isFoam ? 0.22 : 0.76,
              opacity: isFoam ? 0.92 : 0.86,
              additive: isFoam,
            });
          }

          // Dramatic curving water splash foam arcs erupting outward & bouncing off ground!
          if (t >= 0.34) {
            if (!foamArcFired) {
              foamArcFired = true;
              if (REALISTIC) this.splashOfWater(end, ground.y, 42, 3.4);
              this.addRingPulse(ground, 0x7dd3fc, 0.46, 0.35, 3.1, Math.PI / 2, true, 2.0);
              this.addRingPulse(end, 0xe0f7ff, 0.34, 0.22, 2.2, Math.PI / 2, true, 2.3);

              // 8 graceful radial splash foam arcs
              for (let arc = 0; arc < 8; arc++) {
                const ang = (arc / 8) * Math.PI * 2;
                for (let step = 0; step < 3; step++) {
                  const spd = 2.0 + step * 0.78;
                  const lift = 3.2 + step * 0.85;
                  this.spawnParticle({
                    geo: this.sphereGeo,
                    color: step === 2 ? 0xffffff : 0x7dd3fc,
                    emissive: step === 2 ? 0xe0f8ff : 0x38bdf8,
                    emissiveIntensity: step === 2 ? 2.2 : 1.4,
                    pos: end.clone(),
                    vel: new THREE.Vector3(Math.cos(ang) * spd, lift, Math.sin(ang) * spd),
                    gravity: 11.2,
                    bounceY: ground.y + 0.04,
                    lifetime: 0.52 + step * 0.08,
                    scaleStart: 0.72 - step * 0.1,
                    scaleEnd: 0.08,
                    opacity: 0.9,
                  });
                }
              }
            }

            splashAcc += dt;
            while (splashAcc >= 0.03) {
              splashAcc -= 0.03;
              const ang = Math.random() * Math.PI * 2;
              const speed = 1.7 + Math.random() * 2.9;
              this.spawnParticle({
                geo: this.sphereGeo,
                color: Math.random() > 0.45 ? 0x7dd3fc : 0xf4fcff,
                emissive: 0x7dd3fc,
                emissiveIntensity: 1.5,
                pos: end.clone().add(new THREE.Vector3(0, (Math.random() - 0.3) * 0.3, 0)),
                vel: new THREE.Vector3(
                  Math.cos(ang) * speed,
                  2.4 + Math.random() * 2.6,
                  Math.sin(ang) * speed
                ),
                gravity: 10.2,
                bounceY: ground.y + 0.04,
                lifetime: 0.44 + Math.random() * 0.18,
                scaleStart: 0.58 + Math.random() * 0.35,
                scaleEnd: 0.08,
                opacity: 0.88,
              });
            }
          }
        },
      };

      this.effects.push(effect);
    });
  }

  /* =========================================================================
   * 3. LEAFSTORM — Swirling emerald razor-leaf cyclone + glowing energy stream!
   * ========================================================================= */
  private playLeafstorm(start: THREE.Vector3, end: THREE.Vector3, rawTo: THREE.Vector3): Promise<void> {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.root.add(group);

      const leafCount = REALISTIC ? 64 : 30;
      const forward = end.clone().sub(start).normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, forward).normalize();

      const leafMeshes: { mesh: THREE.Mesh; offset: number; phase: number; radius: number }[] = [];
      const ownedMaterials: THREE.Material[] = [];

      const leafPalette = [0x38b000, 0x52c41a, 0x70e000, 0x2b9348, 0xb5e48c];
      for (let i = 0; i < leafCount; i++) {
        const isLit = i % 4 === 0;
        const mat = inOneGo(new THREE.MeshStandardMaterial({
          color: leafPalette[i % leafPalette.length],
          roughness: 0.34,
          emissive: new THREE.Color(isLit ? 0x9ef01a : 0x2b9348),
          emissiveIntensity: isLit ? 2.15 : 0.65,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.96,
        }));
        ownedMaterials.push(mat);
        if (REALISTIC) dressLeaf(mat);
        const mesh = new THREE.Mesh(this.leafGeo, mat);
        const s = REALISTIC ? 0.35 + Math.random() * 0.6 : 0.88 + Math.random() * 0.68;
        mesh.scale.setScalar(s);
        if (!this.solids) group.add(mesh);
        leafMeshes.push({
          mesh,
          offset: (i / leafCount) * 0.42,
          phase: (i / leafCount) * Math.PI * 2 * 3,
          radius: 0.36 + (i % 5) * 0.145,
        });
      }

      let burstDone = false;

      const effect: ActiveEffect = {
        root: group,
        age: 0,
        duration: 0.68,
        resolved: false,
        resolve,
        lights: [],
        ownedGeometries: [],
        ownedMaterials,
        solids: this.solids ? leafMeshes.map(({ mesh }) => ({ mesh, mat: mesh.material as THREE.MeshStandardMaterial })) : undefined,
        onUpdate: (t, _dt, elapsed) => {
          for (const item of leafMeshes) {
            const localT = Math.max(0, Math.min(1, (t - item.offset * 0.58) / 0.68));
            const center = new THREE.Vector3().lerpVectors(start, end, localT);
            const swirlAng = item.phase + localT * Math.PI * 5.6;
            const funnelR = item.radius * (0.4 + Math.sin(localT * Math.PI) * 0.98);

            item.mesh.position
              .copy(center)
              .addScaledVector(right, Math.cos(swirlAng) * funnelR)
              .addScaledVector(up, Math.sin(swirlAng) * funnelR * 0.85);

            item.mesh.rotation.set(
              elapsed * 15 + item.phase,
              elapsed * 19 + item.phase,
              elapsed * 12
            );
            const mat = item.mesh.material as THREE.MeshStandardMaterial;
            mat.opacity = localT < 0.08 ? localT / 0.08 : localT > 0.88 ? (1 - localT) / 0.12 : 0.96;
          }

          if (t >= 0.84 && !burstDone) {
            burstDone = true;
            const ground = this.getGroundPos(rawTo, 0.08);
            this.addRingPulse(ground, 0x80ed99, 0.42, 0.35, 3.0, Math.PI / 2, true, 2.3);
            this.addRingPulse(end, 0xb5ff4d, 0.34, 0.25, 2.2, 0.5, true, 2.5);

            for (let i = 0; i < 18; i++) {
              const ang = (i / 18) * Math.PI * 2;
              const col = leafPalette[i % leafPalette.length];
              this.spawnParticle({
                geo: i % 3 === 0 && !REALISTIC ? this.starGeo : this.leafGeo,
                color: col,
                emissive: i % 3 === 0 ? 0xd9ff66 : col,
                emissiveIntensity: i % 3 === 0 ? 2.4 : 1.1,
                pos: end.clone(),
                vel: new THREE.Vector3(
                  Math.cos(ang) * 3.4,
                  1.5 + Math.random() * 2.0,
                  Math.sin(ang) * 3.4
                ),
                rotVel: new THREE.Vector3(12, 16, 10),
                gravity: 3.4,
                drag: 1.7,
                lifetime: 0.48,
                scaleStart: 1.15,
                scaleEnd: 0.1,
                standard: true,
              });
            }
          }
        },
      };

      this.effects.push(effect);
    });
  }

  /* =========================================================================
   * 4. LIGHTNING — Multi-branch HDR sky-to-ground thunderbolts + ground shockwave!
   * ========================================================================= */
  private playLightning(start: THREE.Vector3, end: THREE.Vector3, rawTo: THREE.Vector3): Promise<void> {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.root.add(group);

      const ownedGeometries: THREE.BufferGeometry[] = [];
      const ownedMaterials: THREE.Material[] = [];

      // True HDR emissive core (3.5) + golden outer bloom halo (2.3)!
      const boltMat = createHdrVfxMat(0xfff9b8, 3.5, { color: 0xffffff });
      const glowMat = createHdrVfxMat(0xffd000, 2.35, { opacity: 0.62, additive: true });
      ownedMaterials.push(boltMat, glowMat);
      // computers: a thin channel with many small bends, and the air glowing around it
      const airMat = REALISTIC ? energyMaterial(0x9dbcff, { kind: Energy.Halo, size: 1, power: 0.9 }) : null;

      const strikeBase = this.getGroundPos(rawTo, 0.02);
      const upAxis = new THREE.Vector3(0, 1, 0);

      /** Helper to add a segmented jagged cylinder bolt between pStart and pEnd */
      const appendJaggedChain = (
        targetGroup: THREE.Group,
        pStart: THREE.Vector3,
        pEnd: THREE.Vector3,
        segs: number,
        radius: number,
        jitter: number
      ): THREE.Vector3[] => {
        if (airMat) return this.boltOf(targetGroup, pStart, pEnd, segs, radius, jitter, boltMat, airMat, ownedGeometries);
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= segs; i++) {
          const frac = i / segs;
          const baseP = new THREE.Vector3().lerpVectors(pStart, pEnd, frac);
          if (i > 0 && i < segs) {
            baseP.x += (Math.random() - 0.5) * jitter;
            baseP.z += (Math.random() - 0.5) * jitter;
          }
          pts.push(baseP);
        }

        for (let i = 0; i < segs; i++) {
          const p0 = pts[i];
          const p1 = pts[i + 1];
          const segVec = p1.clone().sub(p0);
          const len = Math.max(0.01, segVec.length());
          const dir = segVec.clone().normalize();
          const mid = p0.clone().addScaledVector(segVec, 0.5);

          const coreGeo = new THREE.CylinderGeometry(radius * 0.84, radius, len, 6);
          ownedGeometries.push(coreGeo);
          const segMesh = new THREE.Mesh(coreGeo, boltMat);
          segMesh.position.copy(mid);
          segMesh.quaternion.setFromUnitVectors(upAxis, dir);
          targetGroup.add(segMesh);

          const haloGeo = new THREE.CylinderGeometry(radius * 2.25, radius * 2.45, len, 6);
          ownedGeometries.push(haloGeo);
          const haloMesh = new THREE.Mesh(haloGeo, glowMat);
          haloMesh.position.copy(mid);
          haloMesh.quaternion.copy(segMesh.quaternion);
          targetGroup.add(haloMesh);
        }
        return pts;
      };

      const buildBranchedThunderbolt = (mainRadius: number, jitter: number): THREE.Group => {
        const bGroup = new THREE.Group();
        const skyTop = new THREE.Vector3(
          strikeBase.x + (Math.random() - 0.5) * 0.6,
          strikeBase.y + 6.6,
          strikeBase.z + (Math.random() - 0.5) * 0.6
        );
        const trunkPts = appendJaggedChain(bGroup, skyTop, strikeBase, 10, mainRadius, jitter);

        // Add 3 crackling forked sub-branches splitting off the main thunderbolt!
        const branchIndices = [3, 5, 7];
        for (let b = 0; b < branchIndices.length; b++) {
          const origin = trunkPts[branchIndices[b]];
          const ang = (b / branchIndices.length) * Math.PI * 2 + Math.random() * 0.9;
          const reach = 1.1 + Math.random() * 0.9;
          const branchEnd = new THREE.Vector3(
            origin.x + Math.cos(ang) * reach,
            Math.max(strikeBase.y + 0.1, origin.y - (1.4 + Math.random() * 1.4)),
            origin.z + Math.sin(ang) * reach
          );
          appendJaggedChain(bGroup, origin, branchEnd, 4, mainRadius * 0.52, jitter * 0.65);
        }

        bGroup.visible = false;
        group.add(bGroup);
        return bGroup;
      };

      const bolts = [
        buildBranchedThunderbolt(0.088, 1.0),
        buildBranchedThunderbolt(0.068, 1.3),
      ];

      // The strike glows through bloom instead of a real light (a light added mid-battle recompiles every shader).

      // Charge-up HDR sparks around attacker at t = 0
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        this.spawnParticle({
          geo: this.octaGeo,
          color: 0xffe600,
          emissive: 0xffea00,
          emissiveIntensity: 3.0,
          pos: start
            .clone()
            .add(new THREE.Vector3(Math.cos(ang) * 0.42, (Math.random() - 0.5) * 0.4, Math.sin(ang) * 0.42)),
          vel: new THREE.Vector3(Math.cos(ang) * 1.5, 1.3, Math.sin(ang) * 1.5),
          rotVel: new THREE.Vector3(14, 14, 14),
          lifetime: 0.24,
          scaleStart: 0.62,
          scaleEnd: 0.05,
          additive: true,
        });
      }

      let struck = false;

      const effect: ActiveEffect = {
        root: group,
        age: 0,
        duration: 0.58,
        resolved: false,
        resolve,
        lights: [],
        ownedGeometries,
        ownedMaterials,
        onUpdate: (t, _dt, elapsed) => {
          if (t < 0.15) {
            bolts[0].visible = false;
            bolts[1].visible = false;
            return;
          }

          const strikeT = (t - 0.15) / 0.85;
          const flicker = Math.sin(elapsed * 78) > -0.3;
          bolts[0].visible = flicker && strikeT < 0.88;
          bolts[1].visible = !flicker && strikeT < 0.82;
          const fade = Math.max(0, 1 - strikeT * 1.12);
          boltMat.opacity = fade;
          boltMat.emissiveIntensity = 3.5 * fade;
          glowMat.opacity = fade * 0.65;
          glowMat.emissiveIntensity = 2.35 * fade;
          glowMat.emissiveIntensity = (flicker ? 3.1 : 2.35) * fade;
          if (airMat) airMat.opacity = fade * (flicker ? 0.8 : 0.55);

          if (!struck) {
            struck = true;
            // Twin expanding HDR ground electric shockwave rings!
            this.addRingPulse(
              strikeBase.clone().add(new THREE.Vector3(0, 0.08, 0)),
              0xffe600,
              0.46,
              0.35,
              3.7,
              Math.PI / 2,
              true,
              3.2
            );
            this.addRingPulse(end, 0xffffff, 0.3, 0.22, 2.5, Math.PI / 2, true, 3.4);

            // Crackling HDR ground sparks shooting outward!
            for (let i = 0; i < 28; i++) {
              const ang = (i / 28) * Math.PI * 2 + Math.random() * 0.2;
              const speed = 2.6 + Math.random() * 4.2;
              const col = i % 3 === 0 ? 0xffffff : 0xffdf00;
              this.spawnParticle({
                geo: i % 4 === 0 ? this.starGeo : this.octaGeo,
                color: col,
                emissive: col,
                emissiveIntensity: 3.1,
                pos: strikeBase.clone().add(new THREE.Vector3(0, 0.25, 0)),
                vel: new THREE.Vector3(
                  Math.cos(ang) * speed,
                  2.2 + Math.random() * 3.0,
                  Math.sin(ang) * speed
                ),
                rotVel: new THREE.Vector3(16, 20, 14),
                gravity: 9.2,
                bounceY: strikeBase.y + 0.06,
                lifetime: 0.44 + Math.random() * 0.2,
                scaleStart: 0.82,
                scaleEnd: 0.06,
                additive: true,
              });
            }
          }
        },
      };

      this.effects.push(effect);
    });
  }

  /* =========================================================================
   * 5. ROCKSMASH — Crag-textured boulders + kinetic tremor shockwaves & debris
   * ========================================================================= */
  private playRocksmash(start: THREE.Vector3, end: THREE.Vector3, rawTo: THREE.Vector3): Promise<void> {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.root.add(group);

      const ground = this.getGroundPos(rawTo, 0.02);
      const cragBump = getCragRockBumpTexture() ?? undefined;
      const ownedMaterials: THREE.Material[] = [];

      interface BoulderItem {
        mesh: THREE.Mesh;
        p0: THREE.Vector3;
        p1: THREE.Vector3;
        peakY: number;
        delay: number;
        rotVel: THREE.Vector3;
        hit: boolean;
      }

      const boulders: BoulderItem[] = [];
      const rockColors = [0x8c8376, 0x6f675b, 0xa29684, 0x7b7163, 0x948978, 0x80776a];

      for (let i = 0; i < 6; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: rockColors[i % rockColors.length],
          roughness: 0.82,
          flatShading: true,
          bumpMap: cragBump,
          bumpScale: 0.05,
        });
        ownedMaterials.push(mat);
        if (this.stones.length) dressRock(mat);
        const mesh = new THREE.Mesh(this.stones[i % 3] ?? this.boulderGeo, mat);
        mesh.castShadow = REALISTIC;
        const s = 0.85 + (i === 0 ? 0.6 : Math.random() * 0.48);
        mesh.scale.set(s * 1.06, s * 0.92, s);
        group.add(mesh);

        const p0 =
          i % 2 === 0
            ? start
                .clone()
                .add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.8 + i * 0.25, (Math.random() - 0.5) * 0.8))
            : end
                .clone()
                .add(new THREE.Vector3((Math.random() - 0.5) * 1.15, 4.6 + i * 0.45, (Math.random() - 0.5) * 1.15));
        const p1 = end
          .clone()
          .add(new THREE.Vector3((Math.random() - 0.5) * 0.68, ground.y + 0.16, (Math.random() - 0.5) * 0.68));
        if (REALISTIC) p1.y = end.y + 0.25; // on high ground the sum above bursts far over the target

        boulders.push({
          mesh,
          p0,
          p1,
          peakY: i % 2 === 0 ? 2.45 : 0.35,
          delay: i * 0.05,
          rotVel: new THREE.Vector3(7 + i * 2, 9 - i, 6 + i),
          hit: false,
        });
      }

      const effect: ActiveEffect = {
        root: group,
        age: 0,
        duration: 0.66,
        resolved: false,
        resolve,
        lights: [],
        ownedGeometries: [],
        ownedMaterials,
        onUpdate: (t, dt) => {
          for (const b of boulders) {
            const localT = Math.max(0, Math.min(1, (t - b.delay) / 0.72));
            b.mesh.visible = t >= b.delay && localT < 1;
            if (!b.mesh.visible && localT >= 1 && !b.hit) {
              b.hit = true;
              const ringPos = new THREE.Vector3(b.p1.x, ground.y + 0.06, b.p1.z);
              // Warm HDR kinetic tremor ring + earthy dust shockwave ring!
              this.addRingPulse(ringPos, 0xffbe55, 0.36, 0.3, 2.7, Math.PI / 2, true, 2.2);
              this.addRingPulse(ringPos, 0xd6c5a9, 0.48, 0.35, 3.1, Math.PI / 2, false, 0.25);

              for (let k = 0; k < 5; k++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 2.0 + Math.random() * 3.0;
                const isRock = k % 2 === 0;
                this.spawnParticle({
                  geo: isRock ? this.boulderGeo : this.sphereGeo,
                  color: isRock ? 0x7c7266 : 0xdccbb2,
                  pos: b.p1.clone(),
                  vel: new THREE.Vector3(Math.cos(ang) * spd, 2.3 + Math.random() * 2.5, Math.sin(ang) * spd),
                  rotVel: new THREE.Vector3(10, 12, 8),
                  gravity: 12.8,
                  bounceY: ground.y + 0.05,
                  lifetime: 0.48 + Math.random() * 0.2,
                  scaleStart: isRock ? 0.34 : 0.78,
                  scaleEnd: isRock ? 0.06 : 1.55,
                  opacity: isRock ? 1 : 0.54,
                  standard: isRock,
                  flatShading: true,
                  bumpMap: isRock ? cragBump : undefined,
                });
              }
            }
            if (b.mesh.visible) {
              const ease = localT * localT;
              b.mesh.position.lerpVectors(b.p0, b.p1, ease);
              b.mesh.position.y += Math.sin(localT * Math.PI) * b.peakY;
              b.mesh.rotation.x += b.rotVel.x * dt;
              b.mesh.rotation.y += b.rotVel.y * dt;
              b.mesh.rotation.z += b.rotVel.z * dt;
            }
          }
        },
      };

      this.effects.push(effect);
    });
  }

  /* =========================================================================
   * COGSTRIKE: cogwheels roll up to the foe and close on it, teeth into teeth
   * ========================================================================= */
  private playCogstrike(start: THREE.Vector3, end: THREE.Vector3, rawTo: THREE.Vector3): Promise<void> {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.root.add(group);
      const ground = this.getGroundPos(rawTo, 0.02);
      const along = new THREE.Vector3(end.x - start.x, 0, end.z - start.z);
      if (along.lengthSq() < 0.01) along.set(0, 0, 1);
      along.normalize();
      const aside = new THREE.Vector3(-along.z, 0, along.x), turn = Math.atan2(along.x, along.z);
      const ownedMaterials: THREE.Material[] = [];
      const cogs = [0xd09a42, 0x8f9aa4, 0xb87333].map((color, i) => {
        const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.82, roughness: 0.3 });
        ownedMaterials.push(mat);
        const size = [1.5, 1.5, 0.95][i], side = [1, -1, 0][i];
        const mesh = new THREE.Mesh(this.cogGeo, mat);
        mesh.castShadow = REALISTIC;
        mesh.scale.setScalar(size);
        mesh.rotation.order = 'YXZ';
        group.add(mesh);
        return { mesh, side, size, delay: i * 0.07, r: COG_RADIUS * size };
      });
      let struck = false;
      const effect: ActiveEffect = {
        root: group,
        age: 0,
        duration: 0.66,
        resolved: false,
        resolve,
        lights: [],
        ownedGeometries: [],
        ownedMaterials,
        onUpdate: (t) => {
          for (const c of cogs) {
            const go = Math.max(0, Math.min(1, (t - c.delay) / 0.62)), ease = go * go * (3 - 2 * go), far = start.distanceTo(end);
            // two roll in from both sides, the third one comes down from above between them
            const bow = c.side * (0.55 + 1.6 * Math.sin(Math.PI * Math.min(1, ease * 0.92)));
            c.mesh.visible = go > 0;
            c.mesh.position.lerpVectors(start, end, ease).addScaledVector(aside, bow);
            c.mesh.position.y = c.side ? ground.y + c.r * 0.96 + Math.abs(Math.sin(go * 9)) * 0.12 * (1 - go) : end.y + 0.55 + 2.2 * Math.sin(Math.PI * Math.min(1, ease));
            c.mesh.rotation.set(0, turn + Math.PI / 2 - c.side * 0.35 * (1 - ease), -(far * ease) / c.r - (go >= 1 ? c.side * (t - c.delay) * 9 : 0));
            if (t > 0.86) c.mesh.scale.setScalar(c.size * Math.max(0.01, 1 - (t - 0.86) / 0.14));
          }
          if (struck || t < 0.66) return;
          struck = true;
          this.addRingPulse(new THREE.Vector3(ground.x, ground.y + 0.05, ground.z), 0xffc05a, 0.34, 0.3, 2.6, Math.PI / 2, true, 2.2);
          for (let k = 0; k < 12; k++) {
            const a = Math.random() * Math.PI * 2, v = 2.4 + Math.random() * 3.4, small = k % 4 === 0;
            this.spawnParticle({
              geo: small ? this.cogGeo : this.streakGeo,
              color: small ? [0xd09a42, 0x9aa4ac, 0xb87333][k % 3] : 0xffd27a,
              emissive: small ? undefined : 0xffb347,
              emissiveIntensity: small ? 0 : 2.6,
              standard: small,
              additive: !small,
              pos: end.clone(),
              vel: new THREE.Vector3(Math.cos(a) * v, 1.6 + Math.random() * 3, Math.sin(a) * v),
              rotVel: new THREE.Vector3(9, 11, 7),
              gravity: 12,
              bounceY: ground.y + 0.05,
              lifetime: small ? 0.75 : 0.36,
              scaleStart: small ? 0.3 : 0.5,
              scaleEnd: small ? 0.2 : 0.05,
            });
          }
        },
      };
      this.effects.push(effect);
    });
  }

  /* =========================================================================
   * 6. WINDSLASH — Rapidly spinning HDR turquoise crescent blades + air ribbons!
   * ========================================================================= */
  private playWindslash(start: THREE.Vector3, end: THREE.Vector3): Promise<void> {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.root.add(group);

      const ownedMaterials: THREE.Material[] = [];
      const blades: { mesh: THREE.Mesh; delay: number; tiltX: number; tiltZ: number; offsetY: number }[] = [];

      const bladeColors = [0x5eead4, 0x99f6e4, 0x2dd4bf, 0xe0fffa, 0x67e8f9];
      for (let i = 0; i < 5; i++) {
        const mat = createHdrVfxMat(bladeColors[i % bladeColors.length], 2.45, {
          opacity: 0.94,
          additive: true,
        });
        ownedMaterials.push(mat);
        const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(this.crescentGeo, REALISTIC ? energyMaterial(0xcfeef2, { kind: Energy.Slash, size: 1, power: 1.5 }) : mat);
        mesh.scale.setScalar(1.28 + (i % 2) * 0.36);
        group.add(mesh);
        blades.push({
          mesh,
          delay: i * 0.072,
          tiltX: Math.PI / 2 + (i - 2) * 0.34,
          tiltZ: (i % 2 === 0 ? 1 : -1) * 0.42,
          offsetY: (i - 2) * 0.2,
        });
      }

      let trailAcc = 0;
      let crossSlashDone = false;

      const effect: ActiveEffect = {
        root: group,
        age: 0,
        duration: 0.58,
        resolved: false,
        resolve,
        lights: [],
        ownedGeometries: [],
        ownedMaterials,
        onUpdate: (t, dt, elapsed) => {
          for (const b of blades) {
            const localT = Math.max(0, Math.min(1, (t - b.delay) / 0.64));
            b.mesh.visible = t >= b.delay && localT < 1;
            if (b.mesh.visible) {
              b.mesh.position.lerpVectors(start, end, localT);
              b.mesh.position.y += b.offsetY + Math.sin(localT * Math.PI) * 0.3;
              b.mesh.rotation.set(b.tiltX, elapsed * 25 + b.delay * 16, b.tiltZ);
              const mat = b.mesh.material as THREE.MeshStandardMaterial;
              const fade = Math.sin(localT * Math.PI);
              mat.opacity = fade * 0.96;
              mat.emissiveIntensity = 2.45 * fade;
            }
          }

          trailAcc += dt;
          while (trailAcc >= 0.048 && t < 0.86) {
            trailAcc -= 0.048;
            const pos = new THREE.Vector3().lerpVectors(start, end, t);
            this.addRingPulse(pos, 0x99f6e4, 0.28, 0.42, 1.55, Math.random() * Math.PI, true, 2.0);
          }

          if (t >= 0.85 && !crossSlashDone) {
            crossSlashDone = true;
            this.addRingPulse(end, 0x5eead4, 0.34, 0.25, 2.6, Math.PI / 4, true, 2.6);
            this.addRingPulse(end, 0xe0fffa, 0.34, 0.25, 2.6, -Math.PI / 4, true, 2.6);
          }
        },
      };

      this.effects.push(effect);
    });
  }

  /* =========================================================================
   * 7. TACKLE — Blazing kinetic speed streaks + HDR impact shockwave rings!
   * ========================================================================= */
  private playTackle(start: THREE.Vector3, end: THREE.Vector3, rawTo: THREE.Vector3): Promise<void> {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.root.add(group);

      const forward = end.clone().sub(start).normalize();
      const upAxis = new THREE.Vector3(0, 1, 0);
      const streakQuat = new THREE.Quaternion().setFromUnitVectors(upAxis, forward);

      for (let i = 0; i < 12; i++) {
        const frac = i / 12;
        const pos = new THREE.Vector3()
          .lerpVectors(start, end, frac * 0.72)
          .add(
            new THREE.Vector3(
              (Math.random() - 0.5) * 0.52,
              (Math.random() - 0.5) * 0.46,
              (Math.random() - 0.5) * 0.52
            )
          );
        const col = i % 2 === 0 ? 0xffffff : 0xffe494;
        const p = this.spawnParticle({
          geo: this.streakGeo,
          color: col,
          emissive: col,
          emissiveIntensity: 2.5,
          pos,
          vel: forward.clone().multiplyScalar(10.2),
          lifetime: 0.22 + Math.random() * 0.08,
          scaleStart: 1.05,
          scaleEnd: 0.18,
          opacity: 0.92,
          additive: true,
        });
        p.mesh.quaternion.copy(streakQuat);
      }

      let impactDone = false;

      const effect: ActiveEffect = {
        root: group,
        age: 0,
        duration: 0.42,
        resolved: false,
        resolve,
        lights: [],
        ownedGeometries: [],
        ownedMaterials: [],
        onUpdate: (t) => {
          if (t >= 0.52 && !impactDone) {
            impactDone = true;
            const ground = this.getGroundPos(rawTo, 0.08);
            const faceRing = this.addRingPulse(end, 0xffffff, 0.32, 0.25, 2.5, 0, true, 2.8);
            faceRing.mesh.lookAt(start);
            this.addRingPulse(ground, 0xffd166, 0.38, 0.32, 2.9, Math.PI / 2, true, 2.5);

            for (let i = 0; i < 14; i++) {
              const dir = new THREE.Vector3(
                Math.random() - 0.5,
                Math.random() - 0.25,
                Math.random() - 0.5
              ).normalize();
              const col = i % 2 === 0 ? 0xffffff : 0xffd166;
              this.spawnParticle({
                geo: i % 3 === 0 ? this.starGeo : this.octaGeo,
                color: col,
                emissive: col,
                emissiveIntensity: 2.6,
                pos: end.clone(),
                vel: dir.multiplyScalar(3.4 + Math.random() * 2.6),
                rotVel: new THREE.Vector3(12, 12, 12),
                drag: 2.6,
                lifetime: 0.32,
                scaleStart: 0.78,
                scaleEnd: 0.05,
                additive: true,
              });
            }
          }
        },
      };

      this.effects.push(effect);
    });
  }

  /* =========================================================================
   * 8. BUFF — Ascending HDR golden aura rings + spiraling golden star ribbons!
   * ========================================================================= */
  private playBuff(target: THREE.Vector3): Promise<void> {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.root.add(group);

      const base = this.getGroundPos(target, 0.06);
      let spawnedRings = 0;

      // Spiraling golden star ribbons rising immediately around the user!
      this.spawnStarRibbon(base, 18, [0xffd166, 0xfff3b0, 0xffffff], {
        radius: 0.85,
        riseSpeed: 2.4,
        spinSpeed: 5.8,
        lifetime: 0.72,
        emissiveIntensity: 2.45,
        scale: 0.86,
      });

      const effect: ActiveEffect = {
        root: group,
        age: 0,
        duration: 0.7,
        resolved: false,
        resolve,
        lights: [],
        ownedGeometries: [],
        ownedMaterials: [],
        onUpdate: (t) => {
          if (REALISTIC) {
            if (spawnedRings++ === 0) this.aura(base, 0xffc46a, 0xfff0cc, 1);
            return;
          }
          const desiredRings = Math.min(5, Math.floor(t * 6) + 1);
          while (spawnedRings < desiredRings) {
            spawnedRings++;
            const ringP = this.addRingPulse(
              base.clone().add(new THREE.Vector3(0, 0.1, 0)),
              spawnedRings % 2 === 0 ? 0xffd166 : 0xfff5c2,
              0.52,
              0.85,
              1.75,
              Math.PI / 2,
              true,
              2.3
            );
            ringP.vel.set(0, 3.2, 0);
          }
        },
      };

      this.effects.push(effect);
    });
  }

  /* =========================================================================
   * 9. DEBUFF — Descending HDR violet aura rings & spinning chevron pulses!
   * ========================================================================= */
  private playDebuff(target: THREE.Vector3): Promise<void> {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      this.root.add(group);

      const base = this.getGroundPos(target, 0.06);
      let spawnedWaves = 0;

      const effect: ActiveEffect = {
        root: group,
        age: 0,
        duration: 0.68,
        resolved: false,
        resolve,
        lights: [],
        ownedGeometries: [],
        ownedMaterials: [],
        onUpdate: (t) => {
          if (REALISTIC) {
            if (spawnedWaves++ === 0) this.aura(base, 0x8a5cc8, 0xc9a6ff, -1);
            return;
          }
          const desired = Math.min(5, Math.floor(t * 6) + 1);
          while (spawnedWaves < desired) {
            spawnedWaves++;
            const topPos = base.clone().add(new THREE.Vector3(0, 2.15, 0));
            const ringP = this.addRingPulse(
              topPos,
              spawnedWaves % 2 === 0 ? 0xa855f7 : 0xe879f9,
              0.5,
              1.68,
              0.72,
              Math.PI / 2,
              true,
              2.25
            );
            ringP.vel.set(0, -3.3, 0);

            for (let c = 0; c < 3; c++) {
              const ang = (c / 3) * Math.PI * 2 + spawnedWaves * 0.75;
              const col = c % 2 === 0 ? 0xc084fc : 0xf0abfc;
              this.spawnParticle({
                geo: this.chevronGeo,
                color: col,
                emissive: col,
                emissiveIntensity: 2.3,
                pos: base
                  .clone()
                  .add(new THREE.Vector3(Math.cos(ang) * 0.78, 1.9, Math.sin(ang) * 0.78)),
                vel: new THREE.Vector3(0, -2.6, 0),
                rotVel: new THREE.Vector3(0, 4.0, 0),
                lifetime: 0.5,
                scaleStart: 1.1,
                scaleEnd: 0.35,
                additive: true,
              });
            }
          }
        },
      };

      this.effects.push(effect);
    });
  }

  /* =========================================================================
   * HIT BURST (HDR Bloom Normal & Extra-Dramatic Perfect Counter Star Burst!)
   * ========================================================================= */
  public spawnHitBurst(pos: THREE.Vector3, superEffective: boolean): void {
    const center = this.liftAimPoint(pos);
    const ground = this.getGroundPos(pos, 0.08);

    if (superEffective) {
      // Dramatic HDR Perfect Counter triple shockwave + blazing star explosion!
      this.addRingPulse(ground, 0xff9f1c, 0.48, 0.3, 3.8, Math.PI / 2, true, 3.0);
      this.addRingPulse(center, 0xffe64d, 0.42, 0.25, 3.3, Math.PI / 2, true, 3.3);
      this.addRingPulse(center, 0xff4d4d, 0.38, 0.2, 2.8, 0.4, true, 3.1);

      this.spawnParticle({
        geo: this.sphereGeo,
        color: 0xffffff,
        emissive: 0xfff5b8,
        emissiveIntensity: 2.6,
        pos: center,
        lifetime: 0.2,
        scaleStart: 1.8,
        scaleEnd: 0.1,
        additive: true,
      });

      const palette = [0xffffff, 0xffe64d, 0xff9f1c, 0xff4d4d];
      for (let i = 0; i < 32; i++) {
        const dir = new THREE.Vector3(
          Math.random() - 0.5,
          Math.random() - 0.32,
          Math.random() - 0.5
        ).normalize();
        const spd = 3.4 + Math.random() * 5.6;
        const col = palette[i % palette.length];
        this.spawnParticle({
          geo: i % 2 === 0 ? this.starGeo : this.octaGeo,
          color: col,
          emissive: col,
          emissiveIntensity: 3.2,
          pos: center.clone(),
          vel: dir.multiplyScalar(spd),
          rotVel: new THREE.Vector3(10, 14, 12),
          drag: 2.3,
          lifetime: 0.46 + Math.random() * 0.22,
          scaleStart: i % 2 === 0 ? 1.55 : 1.0,
          scaleEnd: 0.05,
          additive: true,
        });
      }
    } else {
      // Crisp HDR normal kinetic hit burst
      this.addRingPulse(center, 0xfff3c4, 0.3, 0.22, 2.1, Math.PI / 2, true, 2.6);
      this.spawnParticle({
        geo: this.sphereGeo,
        color: 0xffffff,
        emissive: 0xfff7d6,
        emissiveIntensity: 2.9,
        pos: center,
        lifetime: 0.16,
        scaleStart: 1.45,
        scaleEnd: 0.08,
        additive: true,
      });

      for (let i = 0; i < 16; i++) {
        const dir = new THREE.Vector3(
          Math.random() - 0.5,
          Math.random() - 0.35,
          Math.random() - 0.5
        ).normalize();
        const col = i % 2 === 0 ? 0xffffff : 0xffd166;
        this.spawnParticle({
          geo: i % 3 === 0 ? this.starGeo : this.octaGeo,
          color: col,
          emissive: col,
          emissiveIntensity: 2.5,
          pos: center.clone(),
          vel: dir.multiplyScalar(2.6 + Math.random() * 3.2),
          rotVel: new THREE.Vector3(8, 10, 8),
          drag: 2.5,
          lifetime: 0.34 + Math.random() * 0.14,
          scaleStart: 0.9,
          scaleEnd: 0.05,
          additive: true,
        });
      }
    }
  }

  /* =========================================================================
   * CATCH SPARKLES — Iconic 3 HDR stars + spiraling golden star ribbons!
   * ========================================================================= */
  public spawnCatchSparkles(pos: THREE.Vector3): void {
    const origin = pos.clone().add(new THREE.Vector3(0, 0.32, 0));

    // Iconic 3 celebratory blooming golden 3D stars fanning upward!
    const starDirs = [
      new THREE.Vector3(-1.45, 3.35, 0.35),
      new THREE.Vector3(0.0, 4.1, 0.25),
      new THREE.Vector3(1.45, 3.35, -0.25),
    ];
    if (REALISTIC) {
      // light bursts out of the seed and rains down as fine gold
      this.spawnParticle({ geo: this.sphereGeo, color: 0xffd27a, pos: origin.clone(), vel: new THREE.Vector3(), rotVel: new THREE.Vector3(), gravity: 0, lifetime: 0.28, scaleStart: 1.5, scaleEnd: 2.6, additive: true });
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2, s = 0.4 + Math.random() * 1.5;
        this.spawnParticle({ geo: this.sphereGeo, color: i % 3 ? 0xffc45a : 0xfff0c8, pos: origin.clone(), vel: new THREE.Vector3(Math.cos(a) * s, 2.2 + Math.random() * 2.4, Math.sin(a) * s), rotVel: new THREE.Vector3(), gravity: 3.6, lifetime: 0.9 + Math.random() * 0.7, scaleStart: 0.7 + Math.random() * 0.5, scaleEnd: 0.1, additive: true });
      }
    } else for (const v of starDirs) {
      this.spawnParticle({
        geo: this.starGeo,
        color: 0xffe052,
        emissive: 0xffc300,
        emissiveIntensity: 2.65,
        clearcoat: 0.9,
        pos: origin.clone(),
        vel: v,
        rotVel: new THREE.Vector3(2, 9.5, 4),
        gravity: 5.4,
        lifetime: 0.96,
        scaleStart: 1.65,
        scaleEnd: 0.38,
      });
    }

    // Celebratory HDR golden halo + spiraling golden star ribbons!
    this.addRingPulse(origin, 0xffe066, 0.56, 0.25, 2.5, Math.PI / 2, true, 2.6);
    this.spawnStarRibbon(origin, 16, [0xffd700, 0xfff3b0, 0xffffff], {
      radius: 0.72,
      riseSpeed: 2.1,
      spinSpeed: 6.4,
      lifetime: 0.88,
      emissiveIntensity: 2.6,
      scale: 0.82,
    });

    // Fountain of 22 glittering gold & warm-white stardust sparks!
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 1.3 + Math.random() * 2.6;
      const col = i % 3 === 0 ? 0xffffff : 0xffd54f;
      this.spawnParticle({
        geo: i % 2 === 0 ? this.starGeo : this.octaGeo,
        color: col,
        emissive: col,
        emissiveIntensity: 2.7,
        pos: origin.clone(),
        vel: new THREE.Vector3(Math.cos(ang) * spd, 2.7 + Math.random() * 2.7, Math.sin(ang) * spd),
        rotVel: new THREE.Vector3(8, 12, 8),
        gravity: 6.5,
        lifetime: 0.74 + Math.random() * 0.35,
        scaleStart: 0.8 + Math.random() * 0.35,
        scaleEnd: 0.04,
        additive: true,
      });
    }
  }

  /* =========================================================================
   * EVOLUTION SPARKLES — Radiant double-helix spiraling golden star ribbons!
   * ========================================================================= */
  public spawnEvolutionSparkles(pos: THREE.Vector3): void {
    const center = new THREE.Vector3(pos.x, Math.max(0.1, pos.y), pos.z);

    this.addRingPulse(
      center.clone().add(new THREE.Vector3(0, 0.16, 0)),
      0xfff6cc,
      0.7,
      0.42,
      2.7,
      Math.PI / 2,
      true,
      2.9
    );

    this.spawnStarRibbon(center, 28, [0xffffff, 0xfff3b0, 0xffd166, 0x99f6e4], {
      radius: 0.92,
      riseSpeed: 2.35,
      spinSpeed: 6.6,
      lifetime: 0.95,
      emissiveIntensity: 2.95,
      scale: 0.96,
      tighten: 0.52,
    });
  }

  /* =========================================================================
   * UPDATE & CLEANUP
   * ========================================================================= */
  /** Gathering motes and a closing ground ring while a creature winds up a move. */
  public spawnCharge(type: ElementType, pos: THREE.Vector3, duration: number, big = false): void {
    playCharge(this, type, pos, duration, big);
  }

  /** Sparks thrown out the far side of a hit, along the direction the blow travelled. */
  public spawnImpactStreaks(pos: THREE.Vector3, dx: number, dz: number, color: number, strong: boolean): void {
    const center = this.liftAimPoint(pos);
    const count = strong ? 12 : 7;
    const aim = new THREE.Object3D();
    const tint = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.45).getHex();
    for (let i = 0; i < count; i++) {
      const dir = new THREE.Vector3(
        dx + (Math.random() - 0.5) * 0.9,
        0.12 + Math.random() * 0.6,
        dz + (Math.random() - 0.5) * 0.9
      ).normalize();
      aim.position.set(0, 0, 0);
      aim.lookAt(dir);
      const col = i % 3 === 0 ? 0xffffff : tint;
      this.spawnParticle({
        geo: this.octaGeo,
        color: col,
        emissive: col,
        emissiveIntensity: 2.2,
        pos: center.clone().addScaledVector(dir, 0.35),
        vel: dir.multiplyScalar((strong ? 9 : 6.5) * (0.6 + Math.random() * 0.6)),
        rot: aim.rotation.clone(),
        drag: 3.4,
        gravity: 5,
        lifetime: 0.22 + Math.random() * 0.16,
        scaleStart: strong ? 1.1 : 0.8,
        scaleEnd: 0.05,
        stretch: new THREE.Vector3(0.14, 0.14, 1.9),
        additive: true,
      });
    }
  }

  /** Element-coloured extras on a landed hit: flames, splashes, leaves, sparks, pebbles, gusts + a ground mark. */
  public spawnTypeImpact(type: ElementType, pos: THREE.Vector3, strong: boolean): void {
    playTypeImpact(this, type, pos, strong);
  }

  /** Light gathering around a creature for `duration` seconds before it evolves. */
  public spawnEvolutionCharge(type: ElementType, pos: THREE.Vector3, duration: number): void {
    playEvolutionCharge(this, type, pos, duration);
  }

  /** The burst when the evolved form breaks out. */
  public spawnEvolutionBurst(type: ElementType, pos: THREE.Vector3): void {
    playEvolutionBurst(this, type, pos);
  }

  /** A creature's signature move. The big hit lands SIGNATURE_IMPACT_TIME seconds after this call. */
  public spawnSignature(type: ElementType, from: THREE.Vector3, to: THREE.Vector3): void {
    playSignature(this, type, this.liftAimPoint(from), this.liftAimPoint(to), to);
  }

  public update(dt: number, elapsed: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);

    // 0. Delayed beats of multi-part effects
    this.time += safeDt;
    setEnergyClock(this.time);
    for (let i = this.timers.length - 1; i >= 0; i--) {
      if (this.timers[i].at <= this.time) {
        const [timer] = this.timers.splice(i, 1);
        timer.fn();
      }
    }

    // 1. Update timed choreographed move effects
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const eff = this.effects[i];
      eff.age += safeDt;
      const t = Math.min(1, eff.age / eff.duration);

      eff.onUpdate(t, safeDt, elapsed);

      if (eff.age >= eff.duration) {
        this.disposeEffect(eff);
        this.effects.splice(i, 1);
      }
    }

    // 2. Update free particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += safeDt;
      const t = Math.min(1, p.age / p.lifetime);

      if (p.age >= p.lifetime) {
        this.root.remove(p.mesh);
        // (material left to the garbage collector so its shader stays compiled, see disposeEffect)
        this.particles.splice(i, 1);
        continue;
      }

      if (p.customUpdate) {
        if (p.along) this.before.copy(p.mesh.position);
        p.customUpdate(p, t, safeDt, elapsed);
        // the first step may be a jump to its place, not flight
        if (p.along && safeDt > 0) {
          p.along.copy(p.mesh.position).sub(this.before).divideScalar(safeDt);
          if (p.age <= safeDt * 1.01 || p.along.lengthSq() > 900) p.along.setScalar(0);
        }
      } else {
        if (p.gravity !== 0) {
          p.vel.y -= p.gravity * safeDt;
        }
        if (p.drag > 0) {
          const damping = Math.max(0, 1 - p.drag * safeDt);
          p.vel.multiplyScalar(damping);
        }
        p.mesh.position.addScaledVector(p.vel, safeDt);
        p.along?.copy(p.vel);

        if (p.bounceY !== null && p.mesh.position.y < p.bounceY) {
          p.mesh.position.y = p.bounceY;
          p.vel.y = Math.abs(p.vel.y) * 0.42;
          p.vel.x *= 0.72;
          p.vel.z *= 0.72;
        }
      }

      p.mesh.rotation.x += p.rotVel.x * safeDt;
      p.mesh.rotation.y += p.rotVel.y * safeDt;
      p.mesh.rotation.z += p.rotVel.z * safeDt;

      const s = p.scaleStart + (p.scaleEnd - p.scaleStart) * t;
      p.mesh.scale.setScalar(Math.max(0.001, s));
      if (p.stretch) p.mesh.scale.multiply(p.stretch);

      // Smooth fade-out of BOTH opacity & HDR emissive near end of life so bloom fades cleanly!
      const alpha = t < 0.68 ? 1 : (1 - t) / 0.32;
      const safeAlpha = Math.max(0, alpha);
      p.mat.opacity = p.baseOpacity * safeAlpha;
      if (p.baseEmissiveIntensity > 0 && p.mat instanceof THREE.MeshStandardMaterial) {
        p.mat.emissiveIntensity = p.baseEmissiveIntensity * safeAlpha;
      }
    }
    this.layCards();
  }

  /** From whose eyes the effects are seen: what is far is drawn before what is near. */
  public seenBy(camera: THREE.Camera): void {
    if (this.cards) this.cards.lens = camera;
  }

  private layCards(): void {
    if (!this.cards) return;
    const list: EffectCard[] = [];
    for (const p of this.particles) if (p.card) list.push(p.card);
    this.cards.lay(list);
    const pieces: EffectSolid[] = [];
    for (const p of this.particles) if (p.solid) pieces.push(p.solid);
    for (const e of this.effects) if (e.solids) pieces.push(...e.solids);
    this.solids?.lay(pieces);
  }

  private disposeEffect(eff: ActiveEffect): void {
    this.root.remove(eff.root);
    for (const g of eff.ownedGeometries) g.dispose();
    // Materials are not disposed: dropping the last material of a kind deletes its compiled shader,
    // and the next attack would compile it again mid-battle (a visible hitch). They are left to the
    // garbage collector; the handful of shaders they share stays compiled.
    void eff.ownedMaterials;
    if (!eff.resolved) {
      eff.resolved = true;
      eff.resolve?.();
    }
  }

  public clear(): void {
    this.timers.length = 0;
    for (const eff of this.effects) {
      this.disposeEffect(eff);
    }
    this.effects.length = 0;

    for (const p of this.particles) {
      this.root.remove(p.mesh);
      // (material left to the garbage collector, see disposeEffect)
    }
    this.particles.length = 0;
    this.layCards();
  }
}
