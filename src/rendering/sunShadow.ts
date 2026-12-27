import * as THREE from 'three';
import { getQualitySettings, REALISTIC } from './quality';
import { isRehearsing } from './warmUp';

/**
 * Computers: the sun's shadow for less work, the same to the eye.
 *
 * - three writes the distance of everything from the sun into a picture of colours, which has to be emptied before
 *   every picture (sixteen megabytes on a card that shares the memory of the processor) and unpacked at every look.
 *   Here only the depth is kept. The card empties that at once, and compares and mixes four spots in a single look.
 * - What stands where neither it nor its shadow can come into view is not drawn into it.
 */

const swap = (text: string, from: string, to: string): string => {
  if (!text.includes(from)) throw new Error('three.js changed: the shadow rules have to be looked at again');
  return text.replace(from, to);
};

/** Before the first material is built. */
export function installSunShadowRules(): void {
  const chunk = THREE.ShaderChunk;
  chunk.shadowmap_pars_fragment = swap(
    swap(chunk.shadowmap_pars_fragment, 'uniform sampler2D directionalShadowMap[', 'uniform highp sampler2DShadow directionalShadowMap['),
    'float getShadow( sampler2D shadowMap,',
    /* glsl */ `
	// three's soft edge weighs sixteen spots, across and along alike: 1 - f, 1, 1 and f. A look between two spots
	// gives both with the weights of the place between them, so four looks add up to the same.
	float getShadow( highp sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		if ( shadowCoord.x < 0.0 || shadowCoord.x > 1.0 || shadowCoord.y < 0.0 || shadowCoord.y > 1.0 || shadowCoord.z > 1.0 ) return 1.0;
		vec2 at = shadowCoord.xy * shadowMapSize + 0.5, f = fract( at );
		at -= f + 0.5;
		vec4 w = vec4( 2.0 - f, 1.0 + f ), to = ( at.xyxy + vec4( 1.0 / w.xy - 1.0, f / w.zw + 1.0 ) ) / shadowMapSize.xyxy;
		float shadow = ( textureLod( shadowMap, vec3( to.xy, shadowCoord.z ), 0.0 ) * w.x * w.y + textureLod( shadowMap, vec3( to.zy, shadowCoord.z ), 0.0 ) * w.z * w.y
			+ textureLod( shadowMap, vec3( to.xw, shadowCoord.z ), 0.0 ) * w.x * w.w + textureLod( shadowMap, vec3( to.zw, shadowCoord.z ), 0.0 ) * w.z * w.w ) / 9.0;
		return mix( 1.0, shadow, shadowIntensity );
	}

	float getShadow( sampler2D shadowMap,`,
  );
}

/** A picture that holds nothing but depth. three.js cannot make one: its targets always carry colour. */
function depthOnly(renderer: THREE.WebGLRenderer, size: THREE.Vector2): THREE.WebGLRenderTarget {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const depth = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedShortType);
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  depth.compareFunction = THREE.LessEqualCompare;
  depth.needsUpdate = true;
  renderer.initTexture(depth);
  const picture = gl.createFramebuffer()!;
  renderer.state.bindFramebuffer(gl.FRAMEBUFFER, picture);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, (renderer.properties.get(depth) as { __webglTexture: WebGLTexture }).__webglTexture, 0);
  gl.drawBuffers([gl.NONE]);
  const map = new THREE.WebGLRenderTarget(size.x, size.y, { depthBuffer: false });
  map.texture = depth;
  (renderer as unknown as { setRenderTargetFramebuffer(map: THREE.WebGLRenderTarget, picture: WebGLFramebuffer): void }).setRenderTargetFramebuffer(map, picture);
  map.addEventListener('dispose', () => {
    gl.deleteFramebuffer(picture);
    depth.dispose();
  });
  return map;
}

const eyeMatrix = new THREE.Matrix4();
const view = new THREE.Frustum();
const way = new THREE.Vector3();
const ball = new THREE.Sphere();
/** On while the shadows are drawn for a picture of which the view is known. */
let sorting = false;
let drawing = false;
/** For the shadow another shape of the same body does: one spot of it is three centimetres wide. */
export function simplerInSunShadow(mesh: THREE.Mesh, simpler: () => THREE.BufferGeometry): void {
  let own = mesh.geometry;
  Object.defineProperty(mesh, 'geometry', { configurable: true, enumerable: true, get: () => (drawing ? simpler() : own), set: (shape: THREE.BufferGeometry) => { own = shape; } });
}
/** Lower than any ground that can be seen (metres). */
const GROUND = -8;

/** Whether a thing, or the shadow it throws, can come into view: its ball is pushed along the light down to the ground. */
function shadowInView(object: THREE.Object3D): boolean {
  const o = object as THREE.Mesh & { boundingSphere?: THREE.Sphere | null };
  const around = o.boundingSphere ?? o.geometry.boundingSphere;
  if (!around) return true;
  ball.copy(around).applyMatrix4(o.matrixWorld);
  const far = Math.max(0, ball.center.y + ball.radius - GROUND) / Math.max(0.05, -way.y);
  for (const { normal, constant } of view.planes) {
    const along = Math.max(0, normal.dot(way) * far);
    if (normal.dot(ball.center) + constant + along < -ball.radius) return false;
  }
  return true;
}

if (REALISTIC) {
  const inView = THREE.Frustum.prototype.intersectsObject;
  THREE.Frustum.prototype.intersectsObject = function (object) {
    return inView.call(this, object) && (!sorting || shadowInView(object));
  };
}

/** Takes the place of the step in which three draws the shadows. */
export function leanSunShadow(renderer: THREE.WebGLRenderer): void {
  const map = renderer.shadowMap as THREE.WebGLShadowMap & { render(lights: THREE.Light[], scene: THREE.Scene, camera: THREE.Camera): void };
  const plain = map.render;
  map.render = (lights, scene, camera) => {
    const suns = lights.filter((l) => (l as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight[];
    for (const { shadow } of suns) {
      if (shadow.map) continue;
      const before = renderer.getRenderTarget();
      shadow.camera.updateProjectionMatrix();
      shadow.map = depthOnly(renderer, shadow.mapSize);
      renderer.setRenderTarget(before);
    }
    const sun = suns[0];
    // the mirror in the water shows things that are out of view, with the shadows of the picture before
    sorting = lights.length === 1 && !!sun && !isRehearsing() && getQualitySettings().waterReflect === 0;
    if (sorting) {
      way.setFromMatrixPosition(sun.target.matrixWorld).sub(ball.center.setFromMatrixPosition(sun.matrixWorld)).normalize();
      view.setFromProjectionMatrix(eyeMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    }
    drawing = true;
    try {
      plain.call(map, lights, scene, camera);
    } finally {
      sorting = drawing = false;
    }
  };
}
