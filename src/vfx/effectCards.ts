import * as THREE from 'three';
import { GROUND_NOISE } from '../rendering/groundCover';
import { CARD_FRAGMENT, CARD_VERTEX, energyCard, energyTime, Energy, type EnergyLook } from './realEnergy';
import { DUST_FRAGMENT, matterLight } from './realMatter';

/**
 * Computers only: every spark, flame, drop and cloud of dust of a fight in one draw.
 *
 * They are all one flat card with one shader, but each was a thing of its own in the scene, with its own
 * material: a great blow asked for more than three hundred draws in every picture. Here they are rows in one
 * list, sorted from far to near as three would sort them. What adds light, what covers and what burns can stand
 * in the same list because the shader multiplies the colour by its cover itself and light says that it covers nothing.
 */
export interface EffectCard {
  /** Place, turn and size; not part of the scene. */
  mesh: THREE.Object3D;
  /** Colour and cover, read live. */
  mat: THREE.MeshBasicMaterial;
  /** Null = rolling dust. */
  look: EnergyLook | null;
  seed: number;
  /** Half the width of a cloud of dust at scale 1. */
  size: number;
}

const MOST = 1536;
const ROW = 28;
const DUST = 12;

export class EffectCards {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshBasicMaterial>;
  /** Whose view decides what is far and what is near. */
  lens: THREE.Camera | null = null;
  private readonly rows: THREE.InstancedInterleavedBuffer;
  private readonly order: { card: EffectCard; depth: number }[] = [];
  private readonly view = new THREE.Matrix4();

  constructor() {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex(energyCard.index);
    geo.setAttribute('position', energyCard.attributes.position);
    geo.setAttribute('normal', energyCard.attributes.normal);
    geo.setAttribute('uv', energyCard.attributes.uv);
    this.rows = new THREE.InstancedInterleavedBuffer(new Float32Array(MOST * ROW), ROW, 1);
    this.rows.setUsage(THREE.DynamicDrawUsage);
    ['aAcross', 'aUp', 'aOut', 'aAt', 'aTint', 'aAlong', 'aKind'].forEach((name, i) => geo.setAttribute(name, new THREE.InterleavedBufferAttribute(this.rows, 4, i * 4)));
    geo.instanceCount = 0;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);

    const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    mat.forceSinglePass = true;
    mat.blending = THREE.CustomBlending;
    mat.blendSrc = THREE.OneFactor;
    mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uTime: energyTime, uMatter: matterLight });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aAcross, aUp, aOut, aAt, aTint, aAlong, aKind;\nvarying vec2 vCard;\nvarying float vSide;\nvarying vec4 vTint, vLook;\nvarying float vCovers;')
        .replace(
          '#include <project_vertex>',
          `mat4 card = mat4( vec4( aAcross.xyz, 0.0 ), vec4( aUp.xyz, 0.0 ), vec4( aOut.xyz, 0.0 ), vec4( aAt.xyz, 1.0 ) );
int uKind = int( aKind.x + 0.5 );
float uSize = aAcross.w, uSeed = aUp.w, uLift = aOut.w, uShape = aAt.w;
vec3 uAlong = aAlong.xyz;
vTint = aTint;
vLook = vec4( aKind.x, aAlong.w, uSeed, uShape );
vCovers = aKind.y;
${CARD_VERTEX.replace(/\bmodelViewMatrix\b/g, '( viewMatrix * card )').replace(/\bmodelMatrix\b/g, 'card')}
if ( uKind == ${DUST} ) {
  vSide = length( aAcross.xyz ); // it rolls as it swells
  mvPosition.z += 0.22 * vSide; // in front of the ground it rolls over, so no hard line shows
  gl_Position = projectionMatrix * mvPosition;
}`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform vec3 uMatter;\nvarying vec2 vCard;\nvarying float vSide;\nvarying vec4 vTint, vLook;\nvarying float vCovers;\n${GROUND_NOISE}`)
        .replace(
          '#include <color_fragment>',
          `int uKind = int( vLook.x + 0.5 );
float uPower = vLook.y, uSeed = vLook.z, uShape = vLook.w;
diffuseColor = vTint;
if ( uKind == ${DUST} ) {
  vec2 vDust = vCard;
  float vGrown = vSide, uSpin = uSeed * 6.283;
  ${DUST_FRAGMENT}
} else ${CARD_FRAGMENT}`
        )
        // light and fire are never hazed over, dust is
        .replace('#include <fog_fragment>', `if ( uKind == ${DUST} ) {\n#include <fog_fragment>\n}`)
        .replace('#include <premultiplied_alpha_fragment>', `if ( uKind != ${Energy.Flame} ) gl_FragColor.rgb *= gl_FragColor.a;\ngl_FragColor.a *= vCovers;`);
    };
    mat.customProgramCacheKey = () => 'pv-effect-cards-1';

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'effect-cards';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** Writes the list for the next picture. */
  lay(cards: Iterable<EffectCard>): void {
    const order = this.order;
    let n = 0;
    if (this.lens) this.view.copy(this.lens.matrixWorld).invert();
    const v = this.view.elements, centre = this.mesh.position.setScalar(0);
    for (const card of cards) {
      if (n === MOST) break;
      const p = card.mesh.position;
      (order[n] ??= { card, depth: 0 }).card = card;
      order[n++].depth = v[2] * p.x + v[6] * p.y + v[10] * p.z; // the more negative, the farther away
      centre.add(p);
    }
    this.mesh.visible = n > 0;
    this.mesh.geometry.instanceCount = n;
    if (!n) return;
    centre.divideScalar(n);
    order.length = n;
    order.sort((a, b) => a.depth - b.depth);

    const to = this.rows.array as Float32Array;
    for (let i = 0, k = 0; i < n; i++, k += ROW) {
      const { mesh, mat, look, seed, size } = order[i].card, along = look?.along;
      mesh.updateMatrix();
      const m = mesh.matrix.elements;
      to.set([m[0], m[1], m[2], look ? look.size : size, m[4], m[5], m[6], seed, m[8], m[9], m[10], look?.lift ?? 0, m[12], m[13], m[14], look?.shape?.value ?? 0], k);
      to.set([mat.color.r, mat.color.g, mat.color.b, mat.opacity, along?.x ?? 0, along?.y ?? 0, along?.z ?? 0, look?.power ?? 1], k + 16);
      to.set([look ? look.kind : DUST, look && look.kind !== Energy.Flame && (look.light ?? true) ? 0 : 1, 0, 0], k + 24);
    }
    this.rows.clearUpdateRanges();
    this.rows.addUpdateRange(0, n * ROW);
    this.rows.needsUpdate = true;
  }
}
