import * as THREE from 'three';
import { dressLeaf, dressRock } from './realMatter';

/**
 * Computers only: the leaves, the splinters of rock and the small cogwheels that fly about in a fight, one draw for each shape instead
 * of one for each piece. They cover what is behind them, so they come before the soft things (effectCards.ts).
 */
export interface EffectSolid {
  /** Place, turn and size; not part of the scene. */
  mesh: THREE.Mesh;
  /** Colour, cover and glow, read live. */
  mat: THREE.MeshStandardMaterial;
}

const MOST = 192;

type Kind = 'leaf' | 'rock' | 'metal';

/** The material of single pieces, with colour, cover, glow and turn taken from the piece. */
function sharedMaterial(kind: Kind): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ metalness: 0.06, transparent: true, side: THREE.DoubleSide });
  mat.forceSinglePass = true;
  if (kind === 'leaf') dressLeaf(mat);
  else if (kind === 'rock') dressRock(mat);
  else Object.assign(mat, { metalness: 0.82, roughness: 0.3, side: THREE.FrontSide });
  mat.color.setHex(0xffffff);
  const dress = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    // the colour belongs to the piece, and has to be there before the veins and the grain are laid over it
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= vColor;\ndiffuseColor.a *= vPiece.x;\n#include <map_fragment>')
      .replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vPiece.yzw;');
    dress.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aPiece;\nattribute vec4 aTurn;\nvarying vec4 vPiece;\nvarying vec4 vTurn;\nvarying vec3 vShrink;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPiece = aPiece;\nvTurn = aTurn;\nvShrink = 1.0 / max( vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) ), vec3( 1e-4 ) );'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vPiece;\nvarying vec4 vTurn;\nvarying vec3 vShrink;\nvec3 turned( vec3 v ) { return v + 2.0 * cross( vTurn.xyz, cross( vTurn.xyz, v ) + vTurn.w * v ); }')
      .replace('normalMatrix * rockBent', 'normalMatrix * turned( rockBent * vShrink )');
  };
  mat.customProgramCacheKey = () => `pv-many-${kind}-1`;
  return mat;
}

export class EffectSolids {
  readonly group = new THREE.Group();
  private readonly looks: Partial<Record<Kind, THREE.MeshStandardMaterial>> = {};
  private readonly heaps = new Map<THREE.BufferGeometry, THREE.InstancedMesh>();

  constructor() {
    this.group.name = 'effect-solids';
  }

  /** Takes the shapes that will ever be thrown, so that nothing is made in the middle of a fight. */
  add(kind: Kind, shape: THREE.BufferGeometry): void {
    const own = new THREE.BufferGeometry();
    own.setIndex(shape.index);
    for (const [name, a] of Object.entries(shape.attributes)) own.setAttribute(name, a);
    own.setAttribute('aPiece', new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage));
    own.setAttribute('aTurn', new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage));
    const heap = new THREE.InstancedMesh(own, (this.looks[kind] ??= sharedMaterial(kind)), MOST);
    heap.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    heap.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(THREE.DynamicDrawUsage);
    heap.frustumCulled = false;
    heap.renderOrder = -1;
    heap.count = 0;
    heap.visible = false;
    this.heaps.set(shape, heap);
    this.group.add(heap);
  }

  /** Whether a piece of this shape can be drawn with the others. */
  has(shape: THREE.BufferGeometry): boolean {
    return this.heaps.has(shape);
  }

  /** Writes the lists for the next picture. */
  lay(pieces: Iterable<EffectSolid>): void {
    for (const heap of this.heaps.values()) heap.count = 0;
    for (const { mesh, mat } of pieces) {
      const heap = this.heaps.get(mesh.geometry);
      if (!heap || heap.count === MOST || !mesh.visible) continue;
      const i = heap.count++;
      mesh.updateMatrix();
      heap.setMatrixAt(i, mesh.matrix);
      heap.instanceColor!.setXYZ(i, mat.color.r, mat.color.g, mat.color.b);
      const glow = mat.emissive, power = mat.emissiveIntensity;
      heap.geometry.attributes.aPiece.setXYZW(i, mat.opacity, glow.r * power, glow.g * power, glow.b * power);
      const q = mesh.quaternion;
      heap.geometry.attributes.aTurn.setXYZW(i, q.x, q.y, q.z, q.w);
    }
    for (const heap of this.heaps.values()) {
      heap.visible = heap.count > 0;
      if (!heap.visible) continue;
      for (const a of [heap.instanceMatrix, heap.instanceColor!, heap.geometry.attributes.aPiece, heap.geometry.attributes.aTurn] as THREE.BufferAttribute[]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, heap.count * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
}
