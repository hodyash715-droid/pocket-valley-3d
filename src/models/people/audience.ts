import * as THREE from 'three';
import { loadHair, loadPart, loadPeopleMotions, loadStrands, peopleAvailable, type Motions, type PersonMesh, type PersonPart } from './files';
import { personMaterial, type PersonSurface } from './materials';
import { stage } from './person';
import { PoseMixer } from './pose';
import { addSeatMotions, type SeatMotion } from './seated';

/**
 * Many people at once (computers only): the audience on the stands. Everyone has a body, face, hair
 * and clothes like the people of the valley and moves on their own, but they are drawn together: one
 * draw for everybody who shares an outfit or a head. Poses and colours of all of them lie in one
 * small picture, a row for each person, which the graphics card reads.
 */
export interface AudienceSeat {
  /** The feet; `face` = where they look. */
  x: number;
  y: number;
  z: number;
  face: number;
}

interface Look {
  sex: 'm' | 'f';
  outfit: string;
  head: string;
  hat?: 'felt' | 'knit';
  hairs: number[];
}

/** The looks seen on the stands; cloth colours differ from person to person. */
const LOOKS: Look[] = [
  { sex: 'm', outfit: 'tunic_m', head: 'asia_m', hairs: [0x1c1614, 0x2c201a] },
  { sex: 'f', outfit: 'dress_f', head: 'dark_f', hairs: [0x120e0c, 0x2a1a12] },
  { sex: 'm', outfit: 'tunic_m', head: 'beard_m', hat: 'felt', hairs: [0x4a3020, 0x241a14, 0x6c3418] },
  { sex: 'f', outfit: 'robe_f', head: 'blond_f', hairs: [0xc0a068, 0x8a6236, 0x54341c] },
  { sex: 'm', outfit: 'robe_m', head: 'old_m', hairs: [0xcac8c2, 0x8c8a86] },
  { sex: 'f', outfit: 'dress_f', head: 'girl_f', hairs: [0x301c12, 0x6c381e, 0x8a3b1c] },
  { sex: 'm', outfit: 'tunic_m', head: 'plain_m', hairs: [0x2c201a, 0x6a4526, 0x1a1614] },
  { sex: 'f', outfit: 'tunic_f', head: 'asia_f', hairs: [0x18161a, 0x241a18] },
  { sex: 'm', outfit: 'trek_m', head: 'dark_m', hat: 'knit', hairs: [0x0c0a09] },
  { sex: 'f', outfit: 'tunic_f', head: 'blond_f', hat: 'felt', hairs: [0x9a7440, 0x5e3820] },
  { sex: 'm', outfit: 'trek_m', head: 'boy', hairs: [0x703518, 0x3e2818, 0xa07a44] },
  { sex: 'f', outfit: 'trek_f', head: 'girl_f', hat: 'knit', hairs: [0x4a2c16, 0x7a4a22] },
];
const CLOTHS = [0x9c4630, 0x3a6e62, 0xa88438, 0x4a6684, 0x74465e, 0xa0643a, 0x8c8468, 0x607c46, 0xb8ae98, 0x842e2c, 0x5e5246, 0x44587a, 0x6a5270, 0x7a5a3c, 0x94a08c];
const SECONDS = [0x54483a, 0x5a4c3a, 0x3a4652, 0x4a4038, 0x6a5c48, 0x8a7c62, 0xb4aa96, 0x3c3028];
const HATS = [0x9c7a42, 0x5c4426, 0x6a6258, 0xb03a3c, 0x34507a, 0x7c4c2c];

const BONES = 44;
/** After the bones: main cloth, second cloth, hair, hat. */
const COLOURS = 4;
const WIDTH = BONES * 4 + COLOURS;
/** The hat band lies this far above the head joint (as in person.ts). */
const HAT_LINE = 0.092;
const SCALE = 1.1;

const SKINNING = /* glsl */ `
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute float aWho;
uniform highp sampler2D uPoses;
uniform mat4 uUnpack;
mat4 crowdBone( const in float b ) {
  int x = int( b ) * 4, y = int( aWho + 0.5 );
  return mat4( texelFetch( uPoses, ivec2( x, y ), 0 ), texelFetch( uPoses, ivec2( x + 1, y ), 0 ), texelFetch( uPoses, ivec2( x + 2, y ), 0 ), texelFetch( uPoses, ivec2( x + 3, y ), 0 ) );
}
mat4 crowdPose() {
  return crowdBone( skinIndex.x ) * skinWeight.x + crowdBone( skinIndex.y ) * skinWeight.y + crowdBone( skinIndex.z ) * skinWeight.z + crowdBone( skinIndex.w ) * skinWeight.w;
}`;

interface Shared {
  uPoses: { value: THREE.DataTexture };
  uUnpack: { value: THREE.Matrix4 };
}

/** A person's material that reads pose and dyes from the shared picture. */
function manyOf(kind: PersonSurface, maps: { colour: THREE.Texture; normal?: THREE.Texture; surface?: THREE.Texture }, shared: Shared, hat: boolean, band?: { y: number; z: number; lean: number }): THREE.MeshStandardMaterial {
  const mat = personMaterial(kind, maps, {}, band);
  const single = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    single.call(mat, shader, renderer);
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SKINNING}\nvarying vec3 vMain, vSecond, vHair;`)
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `#include <beginnormal_vertex>
        mat4 posed = crowdPose();
        objectNormal = mat3( posed ) * objectNormal;
        {
          int who = int( aWho + 0.5 );
          vMain = texelFetch( uPoses, ivec2( ${BONES * 4 + (hat ? 3 : 0)}, who ), 0 ).rgb;
          vSecond = texelFetch( uPoses, ivec2( ${BONES * 4 + 1}, who ), 0 ).rgb;
          vHair = texelFetch( uPoses, ivec2( ${BONES * 4 + 2}, who ), 0 ).rgb;
        }`
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = ( posed * uUnpack * vec4( transformed, 1.0 ) ).xyz;')
      .replace('bindMatrix * vec4', 'uUnpack * vec4');
    shader.fragmentShader = shader.fragmentShader
      .replace('uniform vec3 uFillColor, uDyeMain, uDyeSecond, uHair;', 'uniform vec3 uFillColor;\nvarying vec3 vMain, vSecond, vHair;\n#define uDyeMain vMain\n#define uDyeSecond vSecond\n#define uHair vHair');
  };
  mat.customProgramCacheKey = () => `person-many-1-${kind}-${hat ? 'hat' : ''}`;
  return mat;
}

function shadowOf(shared: Shared): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SKINNING}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = ( crowdPose() * uUnpack * vec4( transformed, 1.0 ) ).xyz;');
  };
  mat.customProgramCacheKey = () => 'person-many-shadow-1';
  return mat;
}

/** One surface of one look, once with the finer body for those close by and once with the plainest. */
interface Layer {
  near: THREE.InstancedMesh;
  far: THREE.InstancedMesh;
}

class Guest {
  readonly matrix = new THREE.Matrix4();
  readonly pose: PoseMixer;
  private left = 0;
  private now: SeatMotion = 'sit';
  private wait = 0;
  constructor(
    readonly row: number,
    readonly look: number,
    readonly seat: AudienceSeat,
    motions: Motions,
    sex: 'm' | 'f',
    joints: Float32Array,
    private readonly rnd: () => number
  ) {
    const size = SCALE * (0.965 + rnd() * 0.07);
    this.matrix.compose(new THREE.Vector3(seat.x, seat.y, seat.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), seat.face), new THREE.Vector3(size, size, size));
    this.pose = new PoseMixer(motions, sex, joints);
    this.start('sit', 0.001);
    this.left = rnd() * 6;
    this.wait = rnd() * 0.06;
  }
  private start(kind: SeatMotion, ease: number): void {
    this.now = kind;
    this.pose.start(this.pose.motion(kind), ease, this.rnd());
  }
  /** `thrill` 0..1: how exciting the fight is right now. True when the pose changed. */
  update(dt: number, thrill: number, fight: THREE.Vector3 | null): boolean {
    this.wait += dt;
    if (this.wait < 0.045) return false;
    const step = this.wait;
    this.wait = 0;
    this.left -= step * (this.now === 'sit' || this.now === 'lean' || this.now === 'chat' ? 1 + thrill * 7 : 1);
    if (this.left <= 0) {
      const { rnd } = this;
      const r = rnd();
      const next: SeatMotion =
        r < thrill ? (['clap', 'ovation', 'cheer', 'pump', 'cheer'] as const)[Math.floor(rnd() * 5)] : fight ? (r < 0.62 ? 'lean' : r < 0.85 ? 'sit' : 'clap') : (['sit', 'chat', 'sit', 'lean', 'chat', 'clap'] as const)[Math.floor(rnd() * 6)];
      const up = next === 'cheer' || next === 'pump' || next === 'ovation';
      if (next !== this.now) this.start(next, up ? 0.38 : 0.6);
      this.left = up ? 1.6 + rnd() * 2 : next === 'clap' ? 2 + rnd() * 2 : 4 + rnd() * 6;
    }
    let turn = 0;
    if (fight) {
      const a = Math.atan2(fight.x - this.seat.x, fight.z - this.seat.z) - this.seat.face;
      turn = THREE.MathUtils.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1, 1);
    } else if (this.now === 'chat') turn = this.row % 2 ? 0.7 : -0.7;
    this.pose.look += (turn - this.pose.look) * Math.min(1, step * 3);
    this.pose.play(step, 1, true);
    this.pose.build(step);
    return true;
  }
}

export interface Audience {
  group: THREE.Group;
  update(t: number): void;
  dispose(): void;
}

/** Hair for a head seen from afar: every other lock is left out, which cannot be told from there. */
const thinned = new WeakMap<THREE.BufferGeometry, THREE.BufferAttribute>();
function thinHair(hair: THREE.BufferGeometry): THREE.BufferAttribute {
  const known = thinned.get(hair);
  if (known) return known;
  const index = hair.index!.array, root = new Uint32Array(hair.attributes.position.count).map((_, i) => i);
  const find = (i: number): number => {
    while (root[i] !== i) i = root[i] = root[root[i]];
    return i;
  };
  for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) root[find(index[i + k])] = find(index[i]);
  const order = new Map<number, number>(), kept: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const lock = find(index[i]);
    if (!order.has(lock)) order.set(lock, order.size);
    if (order.get(lock)! % 2 === 0) kept.push(index[i], index[i + 1], index[i + 2]);
  }
  const thin = new THREE.BufferAttribute(new Uint16Array(kept), 1);
  if (order.size < 12) thin.copy(hair.index as THREE.BufferAttribute); // one piece, not locks
  thinned.set(hair, thin);
  return thin;
}

/** Fetches what is needed and seats everybody; rejects when a file is missing. */
export async function gatherAudience(seats: AudienceSeat[], rnd: () => number): Promise<Audience> {
  if (!peopleAvailable()) throw new Error('No realistic people here');
  const [motions, strands, looks] = await Promise.all([
    loadPeopleMotions(),
    loadStrands(),
    Promise.all(LOOKS.map(async (l) => ({ l, outfit: await loadPart(l.outfit), head: await loadPart(l.head), hair: await loadHair(`${l.head}-hair`), hat: l.hat ? await loadPart(`hat_${l.hat}`) : null }))),
  ]);
  for (const { l, outfit } of looks) addSeatMotions(motions, l.sex, outfit.mesh.joints);

  const data = new Float32Array(WIDTH * 4 * seats.length);
  const poses = new THREE.DataTexture(data, WIDTH, seats.length, THREE.RGBAFormat, THREE.FloatType);
  const colour = new THREE.Color();
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)];
  // neighbours look different: the looks are dealt round like cards
  const guests = seats.map((seat, i) => {
    const look = (i * 5 + Math.floor(i / 12) * 3) % looks.length;
    const { l, outfit } = looks[look];
    const at = (i * WIDTH + BONES * 4) * 4;
    [CLOTHS[(i * 7 + (i >> 4)) % CLOTHS.length], pick(SECONDS), pick(l.hairs), pick(HATS)].forEach((hex, k) => colour.setHex(hex).toArray(data, at + k * 4));
    return new Guest(i, look, seat, motions, l.sex, outfit.mesh.joints, rnd);
  });

  const group = new THREE.Group();
  group.name = 'Audience';
  const sphere = new THREE.Sphere().setFromPoints(seats.map((s) => new THREE.Vector3(s.x, s.y + 1, s.z)));
  sphere.radius += 1.8;
  /** From where the stand was last looked at, and for how many more updates it counts as seen. */
  const lens = sphere.center.clone().setY(60);
  let seen = 4;
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const layers: Layer[][] = looks.map(({ outfit, head, hair, hat }, k) => {
    const room = Math.max(1, guests.filter((g) => g.look === k).length);
    const list: Layer[] = [];
    const top = motions.names.indexOf('head') * 3;
    const joints = outfit.mesh.joints;
    const add = (kind: PersonSurface, mesh: PersonMesh, maps: Partial<PersonPart> & { colour: THREE.Texture }, shadow: boolean, isHat = false, band?: { y: number; z: number; lean: number }): void => {
      const unpack = mesh.unpack.clone();
      if (isHat) for (let c = 0; c < 3; c++) unpack.elements[12 + c] += joints[top + c] - mesh.joints[top + c];
      const shared: Shared = { uPoses: { value: poses }, uUnpack: { value: unpack } };
      const material = manyOf(kind, maps, shared, isHat, band);
      const depth = shadow ? shadowOf(shared) : null;
      materials.push(material);
      if (depth) materials.push(depth);
      const drawn = (level: number): THREE.InstancedMesh => {
        const body = mesh.levels[Math.min(level, mesh.levels.length - 1)];
        const g = new THREE.BufferGeometry();
        for (const [name, a] of Object.entries(body.attributes)) g.setAttribute(name, a);
        g.setIndex(kind === 'hair' && level > 1 ? thinHair(body) : body.index);
        g.setAttribute('aWho', new THREE.InstancedBufferAttribute(new Float32Array(room), 1).setUsage(THREE.DynamicDrawUsage));
        g.boundingSphere = body.boundingSphere;
        geometries.push(g);
        const m = new THREE.InstancedMesh(g, material, room);
        m.count = 0;
        m.boundingSphere = sphere;
        m.castShadow = shadow;
        m.receiveShadow = true;
        m.userData.dynamic = true;
        m.userData.mayWait = true;
        if (depth) m.customDepthMaterial = depth;
        m.onBeforeRender = (_renderer, _scene, camera) => {
          seen = 4;
          lens.setFromMatrixPosition(camera.matrixWorld);
        };
        group.add(m);
        return m;
      };
      list.push({ near: drawn(1), far: drawn(2) });
    };
    add('outfit', outfit.mesh, outfit, true);
    add('skin', head.mesh, head, false); // the shadow of a small head is lost among the seats
    const band = hat ? { y: joints[top + 1] + HAT_LINE + 0.012, z: joints[top + 2] + 0.012, lean: Math.tan(0.1) } : undefined;
    add('hair', hair, { colour: strands }, false, false, band);
    if (hat) add('outfit', hat.mesh, hat, false, true);
    return list;
  });

  let last = NaN;
  let thrill = 0;
  const sorted = new THREE.Vector3();
  /** Everybody goes to the finer or the plainer set, by distance. */
  const sort = (): void => {
    sorted.copy(lens);
    looks.forEach((_, k) => {
      const mine = guests.filter((g) => g.look === k);
      const near = mine.filter((g) => Math.hypot(g.seat.x - lens.x, g.seat.y + 1 - lens.y, g.seat.z - lens.z) < 8.5);
      const far = mine.filter((g) => !near.includes(g));
      for (const layer of layers[k])
        for (const [mesh, list] of [[layer.near, near], [layer.far, far]] as const) {
          const who = mesh.geometry.attributes.aWho as THREE.InstancedBufferAttribute;
          list.forEach((g, i) => {
            mesh.setMatrixAt(i, g.matrix);
            who.setX(i, g.row);
          });
          mesh.count = list.length;
          mesh.visible = list.length > 0;
          mesh.instanceMatrix.needsUpdate = true;
          who.needsUpdate = true;
        }
    });
  };
  const write = (g: Guest): void => data.set(g.pose.matrices, g.row * WIDTH * 4);
  for (const g of guests) {
    g.update(1, 0, null);
    write(g);
  }
  poses.needsUpdate = true;
  sort();

  return {
    group,
    update(t) {
      const dt = Number.isNaN(last) ? 0 : THREE.MathUtils.clamp(t - last, 0, 0.1);
      last = t;
      const fight = stage.fight && Math.hypot(stage.fight.x - sphere.center.x, stage.fight.z - sphere.center.z) < 22 ? stage.fight : null;
      thrill = Math.max(fight ? 0.08 : 0, thrill - dt * 0.22, fight ? stage.thrill : 0);
      stage.thrill = Math.max(0, stage.thrill - dt * 2);
      // nobody looks: hold still
      if (seen <= 0) return;
      seen--;
      if (sorted.distanceToSquared(lens) > 0.25) sort();
      let moved = false;
      for (const g of guests)
        if (g.update(dt, thrill, fight)) {
          write(g);
          moved = true;
        }
      if (moved) poses.needsUpdate = true;
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      poses.dispose();
    },
  };
}
