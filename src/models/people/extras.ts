import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PersonMesh } from './files';
import { personMaterial } from './materials';

/** Small things that somebody wears over their clothes. They are made here and hang on a single bone. */
export type Extra = 'medal' | 'flowers';

export interface ExtraPiece {
  mesh: PersonMesh;
  material: THREE.MeshStandardMaterial;
}

const spot = new THREE.Vector3();
const FORWARD = new THREE.Vector3(0, 0, 1);

/** All points of a body at rest, in metres. */
function pointsOf(mesh: PersonMesh, move: THREE.Vector3): THREE.Vector3[] {
  const at = mesh.levels[0].getAttribute('position');
  return Array.from({ length: at.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.unpack).add(move));
}

function dyed(g: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const c = new THREE.Color(colour);
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return g;
}

/** A flat band through these points; `out` says where its broad side looks. */
function ribbon(points: THREE.Vector3[], out: THREE.Vector3[], width: number, colour: number): THREE.BufferGeometry {
  const p: number[] = [];
  const n: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  points.forEach((at, i) => {
    const along = spot.copy(points[Math.min(i + 1, points.length - 1)]).sub(points[Math.max(0, i - 1)]);
    const across = along.cross(out[i]).normalize().multiplyScalar(width / 2);
    p.push(at.x - across.x, at.y - across.y, at.z - across.z, at.x + across.x, at.y + across.y, at.z + across.z);
    n.push(...out[i].toArray(), ...out[i].toArray());
    uv.push(0, 0, 1, 0);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return dyed(g, colour);
}

let plain: THREE.DataTexture | null = null;

function piece(parts: THREE.BufferGeometry[], bone: number, joints: Float32Array, metal: boolean): ExtraPiece {
  const g = mergeGeometries(parts)!;
  const n = g.getAttribute('position').count;
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(n * 4).map((_, i) => (i % 4 ? 0 : bone)), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1), new THREE.Vector3(1, 2.2, 1));
  if (!plain) {
    // white, and neither of the two dyes
    plain = new THREE.DataTexture(new Uint8Array([255, 255, 255, 128]), 1, 1);
    plain.needsUpdate = true;
  }
  const material = personMaterial('outfit', { colour: plain });
  material.vertexColors = true;
  material.metalness = metal ? 0.8 : 0;
  material.roughness = metal ? 0.3 : 0.85;
  return { mesh: { levels: [g], unpack: new THREE.Matrix4(), joints }, material };
}

/** A gold medal on a blue ribbon, lying on the chest. */
function medal(outfit: PersonMesh, names: string[]): ExtraPiece[] {
  const joint = (name: string): THREE.Vector3 => new THREE.Vector3().fromArray(outfit.joints, names.indexOf(name) * 3);
  const body = pointsOf(outfit, new THREE.Vector3());
  /** The outermost cloth at this place, in front or behind. */
  const cloth = (x: number, y: number, sign: number): number => {
    let z = 0;
    for (const p of body) if (Math.abs(p.x - x) < 0.03 && Math.abs(p.y - y) < 0.022) z = Math.max(z, p.z * sign);
    return (z + 0.009) * sign;
  };
  const top = joint('neck').y + 0.012;
  const low = joint('spine3').y - 0.02;
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    const line: THREE.Vector3[] = [];
    const out: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const x = s * THREE.MathUtils.lerp(0.088, 0.010, t);
      const y = THREE.MathUtils.lerp(top, low, t);
      line.push(new THREE.Vector3(x, y, cloth(x, y, 1)));
      out.push(new THREE.Vector3(s * 0.25 * (1 - t), 0.5 * (1 - t), 1).normalize());
    }
    // a taut ribbon goes straight over the hollows of the cloth
    for (let round = 0; round < 6; round++) for (let i = 1; i < 10; i++) line[i].z = Math.max(line[i].z, (line[i - 1].z + line[i + 1].z) / 2);
    parts.push(ribbon(line, out, 0.024, 0x2c4f9c));
  }
  const hang = new THREE.Vector3(0, low - 0.036, Math.max(cloth(0, low, 1), cloth(0, low - 0.036, 1), cloth(0, low - 0.07, 1)) + 0.004);
  const disc = (radius: number, thick: number, z: number, colour: number): THREE.BufferGeometry =>
    dyed(new THREE.CylinderGeometry(radius, radius * 1.04, thick, 28).rotateX(Math.PI / 2).translate(hang.x, hang.y, hang.z + z), colour);
  const gold = [disc(0.040, 0.008, 0, 0xf2b838), disc(0.029, 0.004, 0.005, 0xffd766)];
  gold.push(dyed(new THREE.TorusGeometry(0.036, 0.0036, 8, 28).translate(hang.x, hang.y, hang.z + 0.005), 0xffce50));
  gold.push(dyed(new THREE.TorusGeometry(0.009, 0.0028, 6, 14).translate(hang.x, hang.y + 0.046, hang.z), 0xf2b838));
  // a one, as large as it will go
  gold.push(dyed(new THREE.BoxGeometry(0.008, 0.032, 0.005).translate(hang.x, hang.y, hang.z + 0.008), 0xc98618));
  gold.push(dyed(new THREE.BoxGeometry(0.006, 0.013, 0.005).rotateZ(-0.8).translate(hang.x - 0.0055, hang.y + 0.0115, hang.z + 0.008), 0xc98618));
  gold.push(dyed(new THREE.BoxGeometry(0.019, 0.005, 0.005).translate(hang.x, hang.y - 0.0155, hang.z + 0.008), 0xc98618));
  const bone = names.indexOf('spine3');
  return [piece(parts, bone, outfit.joints, false), piece(gold, bone, outfit.joints, true)];
}

/** Flowers, leaves and a long feather at the band of a hat. */
function flowers(outfit: PersonMesh, hat: PersonMesh, names: string[]): ExtraPiece[] {
  const head = names.indexOf('head') * 3;
  const shift = new THREE.Vector3().fromArray(outfit.joints, head).sub(new THREE.Vector3().fromArray(hat.joints, head));
  const felt = pointsOf(hat, shift);
  const box = new THREE.Box3().setFromPoints(felt);
  const mid = box.getCenter(new THREE.Vector3());
  /** Where the crown meets the brim, on the side at this angle (0 = in front, positive = on the left). */
  const seat = (angle: number, up: number): { at: THREE.Vector3; out: THREE.Vector3 } => {
    const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    let brim = -9;
    let wide = 0;
    for (const p of felt) {
      spot.copy(p).sub(mid).setY(0);
      const far = spot.length();
      if (far > 0.05 && spot.dot(out) / far > 0.97 && far > wide) {
        wide = far;
        brim = p.y;
      }
    }
    const y = brim + up;
    let crown = 0;
    for (const p of felt) {
      spot.copy(p).sub(mid).setY(0);
      const far = spot.length();
      if (Math.abs(p.y - y) < 0.02 && far < wide * 0.8 && spot.dot(out) / Math.max(far, 0.01) > 0.95) crown = Math.max(crown, far);
    }
    return { at: mid.clone().setY(y).addScaledVector(out, crown || wide * 0.6), out };
  };
  const parts: THREE.BufferGeometry[] = [];
  const turned = new THREE.Matrix4();
  const put = (g: THREE.BufferGeometry, at: THREE.Vector3, to: THREE.Vector3, colour: number): void => {
    turned.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(FORWARD, to)).setPosition(at);
    parts.push(dyed(g.applyMatrix4(turned), colour));
  };
  const flower = (angle: number, up: number, size: number, colour: number, heart: number): void => {
    const { at, out } = seat(angle, up);
    const to = out.clone().setY(0.35).normalize();
    at.addScaledVector(out, 0.012);
    for (let i = 0; i < 6; i++) {
      const petal = new THREE.SphereGeometry(1, 10, 7).scale(size * 0.34, size * 0.52, size * 0.13).rotateX(-0.35).translate(0, size * 0.55, size * 0.12).rotateZ((i / 6) * Math.PI * 2 + angle);
      put(petal, at, to, new THREE.Color(colour).multiplyScalar(i % 2 ? 1 : 0.86).getHex());
    }
    put(new THREE.SphereGeometry(size * 0.30, 12, 8).scale(1, 1, 0.7).translate(0, 0, size * 0.16), at, to, heart);
  };
  const leaf = (angle: number, up: number, roll: number, size: number): void => {
    const { at, out } = seat(angle, up);
    const blade = new THREE.SphereGeometry(1, 8, 8).scale(size * 0.26, size, size * 0.07).translate(0, size * 0.9, 0).rotateX(-0.3).rotateZ(roll);
    put(blade, at.addScaledVector(out, 0.008), out.clone().setY(0.3).normalize(), 0x4f7a34);
  };
  leaf(0.12, 0.028, -1.35, 0.040);
  leaf(-1.42, 0.028, 1.4, 0.042);
  leaf(-0.30, 0.060, -0.5, 0.036);
  flower(-0.62, 0.046, 0.058, 0xe2476e, 0xf7cf4a);
  flower(-0.14, 0.036, 0.042, 0xfff1dc, 0xe8963a);
  flower(-1.10, 0.038, 0.045, 0x9a62c4, 0xf7cf4a);
  // two feathers lean back over the crown
  const feather = (angle: number, length: number, rise: number, colour: number): void => {
    const root = seat(angle, 0.035);
    const spine: THREE.Vector3[] = [];
    const out: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      spine.push(root.at.clone().addScaledVector(root.out, 0.014 + 0.02 * t).add(new THREE.Vector3(-0.03 * t, rise * Math.sin(t * 2.1), -length * (0.35 * t + 0.65 * t * t))));
      out.push(new THREE.Vector3(-1, 0.25, 0.1).normalize());
    }
    const vane = ribbon(spine, out, 1, colour);
    // as broad as a feather is at each place, and pointed at the end
    const at = vane.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const row = Math.floor(i / 2);
      const t = row / 14;
      const broad = (0.034 * Math.min(1, t * 5 + 0.1) * (1 - t ** 4) + 0.001) * (i % 2 ? 1 : 0.75);
      spot.fromBufferAttribute(at, i).sub(spine[row]).normalize().multiplyScalar(broad).add(spine[row]);
      at.setXYZ(i, spot.x, spot.y, spot.z);
    }
    parts.push(vane, ribbon(spine.map((p) => p.clone().addScaledVector(out[0], 0.002)), out, 0.004, 0xf2e6c8));
  };
  feather(-1.25, 0.30, 0.125, 0x2f8c93);
  feather(-1.0, 0.21, 0.10, 0xd8577c);
  return [piece(parts, names.indexOf('head'), outfit.joints, false)];
}

export function extraPieces(kind: Extra, outfit: PersonMesh, hat: PersonMesh | null, names: string[]): ExtraPiece[] {
  if (kind === 'medal') return medal(outfit, names);
  return hat ? flowers(outfit, hat, names) : [];
}
