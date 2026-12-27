import * as THREE from 'three';
import { fetchAgain } from '../../assets/fetchAgain';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { REALISTIC } from '../../rendering/quality';

/**
 * The files of the realistic people (computers only): outfits, heads, hair and motions.
 * Made by people-tools (MakeHuman bodies, Blender cloth); sources and licences in CREDITS.md.
 */
const urls: Record<string, string> =
  import.meta.env.MODE === 'app' || import.meta.env.DEV
    ? (import.meta.glob('../../assets/people/hd-*', { query: '?url', import: 'default', eager: true }) as Record<string, string>)
    : {};

const urlOf = (file: string): string | undefined => urls[`../../assets/people/hd-${file}`];

export interface PersonMesh {
  /** The same vertices with a shorter and shorter list of triangles. */
  levels: THREE.BufferGeometry[];
  /** Turns the packed positions back into metres. */
  unpack: THREE.Matrix4;
  /** Where each joint stands at rest. */
  joints: Float32Array;
}

export interface Motion {
  frames: number;
  /** Four numbers per bone and frame, 32767 = 1. */
  turns: Int16Array;
  /** Hip offset from rest, three numbers per frame. */
  hips: Float32Array;
  /** Metres per second at which the feet do not slide. */
  speed: number;
  /** Where in the loop the left foot is furthest ahead (0..1). */
  foot: number;
}

export interface Motions {
  parents: number[];
  names: string[];
  fps: number;
  clips: Map<string, Motion>;
}

async function bytes(file: string): Promise<ArrayBuffer> {
  const url = urlOf(file);
  if (!url) throw new Error(`No file hd-${file}`);
  const response = await fetchAgain(url);
  if (!response.ok) throw new Error(`Could not load hd-${file}`);
  return response.arrayBuffer();
}

function openHead(buffer: ArrayBuffer): { head: unknown; at: number } {
  const length = new DataView(buffer).getUint32(0, true);
  return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))), at: 4 + length };
}

interface MeshHead {
  vertices: number;
  stride: number;
  lo: [number, number, number];
  span: number;
  levels: { count: number; bytes: number }[];
  vbytes: number;
  joints: number[];
}

/** People stand between these heights whatever they do; saves measuring a moving body. */
const REACH = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35);
const REACH_BOX = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1), new THREE.Vector3(1, 2.2, 1));

async function loadMesh(file: string): Promise<PersonMesh> {
  await MeshoptDecoder.ready;
  const buffer = await bytes(`${file}.bin`);
  const { head, at } = openHead(buffer);
  const h = head as MeshHead;
  let from = at;
  const packed = (length: number): Uint8Array => {
    const part = new Uint8Array(buffer, from, length);
    from += length;
    return part;
  };
  const vertices = new Uint8Array(h.vertices * h.stride);
  MeshoptDecoder.decodeVertexBuffer(vertices, h.vertices, h.stride, packed(h.vbytes));
  const shorts = new THREE.InterleavedBuffer(new Uint16Array(vertices.buffer), h.stride / 2);
  const small = new THREE.InterleavedBuffer(new Int8Array(vertices.buffer), h.stride);
  const plain = new THREE.InterleavedBuffer(vertices, h.stride);
  const levels = h.levels.map((level) => {
    const index = new Uint32Array(level.count);
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), level.count, 4, packed(level.bytes));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(shorts, 3, 0, true));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(small, 3, 8, true));
    g.setAttribute('shade', new THREE.InterleavedBufferAttribute(small, 1, 11, true));
    g.setAttribute('uv', new THREE.InterleavedBufferAttribute(shorts, 2, 6, true));
    g.setAttribute('skinIndex', new THREE.InterleavedBufferAttribute(plain, 4, 16, false));
    g.setAttribute('skinWeight', new THREE.InterleavedBufferAttribute(plain, 4, 20, true));
    g.setIndex(new THREE.BufferAttribute(h.vertices < 65536 ? new Uint16Array(index) : index, 1));
    g.boundingSphere = REACH.clone();
    g.boundingBox = REACH_BOX.clone();
    return g;
  });
  const unpack = new THREE.Matrix4().makeScale(h.span, h.span, h.span).setPosition(h.lo[0], h.lo[1], h.lo[2]);
  return { levels, unpack, joints: new Float32Array(h.joints) };
}

async function loadMotions(): Promise<Motions> {
  const buffer = await bytes('motion.bin');
  const { head, at } = openHead(buffer);
  const h = head as { names: string[]; parents: number[]; fps: number; clips: Record<string, { at: number; frames: number; speed: number; foot: number }> };
  const clips = new Map<string, Motion>();
  const bones = h.names.length;
  for (const [name, c] of Object.entries(h.clips)) {
    const start = at + c.at;
    const size = c.frames * bones * 8;
    clips.set(name, {
      frames: c.frames,
      turns: new Int16Array(buffer.slice(start, start + size)),
      hips: new Float32Array(buffer.slice(start + size, start + size + c.frames * 12)),
      speed: c.speed,
      foot: c.foot,
    });
  }
  return { parents: h.parents, names: h.names, fps: h.fps, clips };
}

function loadPicture(file: string, colour: boolean): Promise<THREE.Texture> {
  const url = urlOf(`${file}.webp`);
  if (!url) return Promise.reject(new Error(`No file hd-${file}.webp`));
  return new THREE.TextureLoader().loadAsync(url).then((t) => {
    t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  });
}

export interface PersonPart {
  mesh: PersonMesh;
  /** Colour, with the dyeable cloth marked in its alpha (outfits) or see-through lashes (heads). */
  colour: THREE.Texture;
  normal: THREE.Texture;
  /** Shade of the folds, roughness, metal. */
  surface: THREE.Texture;
}

const parts = new Map<string, Promise<PersonPart>>();
const meshes = new Map<string, Promise<PersonMesh>>();
let motions: Promise<Motions> | null = null;
let strands: Promise<THREE.Texture> | null = null;

export function loadPart(name: string): Promise<PersonPart> {
  let p = parts.get(name);
  if (!p) {
    p = Promise.all([loadMesh(name), loadPicture(`${name}-col`, true), loadPicture(`${name}-nrm`, false), loadPicture(`${name}-orm`, false)]).then(
      ([mesh, colour, normal, surface]) => ({ mesh, colour, normal, surface })
    );
    parts.set(name, p);
  }
  return p;
}

export function loadHair(name: string): Promise<PersonMesh> {
  let p = meshes.get(name);
  if (!p) meshes.set(name, (p = loadMesh(name)));
  return p;
}

export const loadStrands = (): Promise<THREE.Texture> => (strands ??= loadPicture('strands', false));
export const loadPeopleMotions = (): Promise<Motions> => (motions ??= loadMotions());
export const peopleAvailable = (): boolean => REALISTIC && urlOf('motion.bin') !== undefined;
