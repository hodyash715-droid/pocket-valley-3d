import * as THREE from 'three';

/**
 * Computers: the height of the uppermost thing at every spot round the player, seen from above. Rain and snow
 * use it to stop at roofs, awnings and branches, and to splash where they really land. Things that do not move
 * are drawn into it once, and again when the player has walked on.
 */
const SIZE = 256;
/** Metres across. */
export const SHELTER_SPAN = 56;
/** Metres the player may walk before it is drawn again. */
const STEP = 9;
const LAYER = 9;
const ABOVE = 46;

export interface Shelter {
  texture: THREE.Texture;
  /** x, z of its middle, 1 / metres across, height its zero stands for. A plain object, shared by the shaders. */
  place: { x: number; y: number; z: number; w: number };
  update(renderer: THREE.WebGLRenderer, scene: THREE.Scene, at: { x: number; y: number; z: number }): void;
  /** Goes through the drawing without keeping anything of it (see rendering/warmUp.ts). */
  rehearse(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void;
  /** How much of a roof is over somebody who stands here: 0 = open sky, 1 = a low roof all round. */
  over(x: number, y: number, z: number): number;
  dispose(): void;
}

/** GLSL: `shelterAt( xz )` = world height of the uppermost thing, very low where nothing is known. */
export const SHELTER_GLSL = /* glsl */ `
  uniform sampler2D uShelter;
  uniform vec4 uShelterPlace;
  float shelterAt( vec2 xz ) {
    vec2 uv = ( xz - uShelterPlace.xy ) * uShelterPlace.z + 0.5;
    if ( uv.x < 0.004 || uv.y < 0.004 || uv.x > 0.996 || uv.y > 0.996 ) return -999.0;
    return texture2D( uShelter, vec2( uv.x, 1.0 - uv.y ) ).r + uShelterPlace.w;
  }
`;

export function createShelter(): Shelter {
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  const place = { x: 1e6, y: 1e6, z: 1 / SHELTER_SPAN, w: 0 };
  const eye = new THREE.OrthographicCamera(-SHELTER_SPAN / 2, SHELTER_SPAN / 2, SHELTER_SPAN / 2, -SHELTER_SPAN / 2, 1, ABOVE * 2);
  eye.layers.set(LAYER);
  eye.up.set(0, 0, -1);
  const zero = { value: 0 };
  const height = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uZero: zero },
    vertexShader: /* glsl */ `
      varying float vHeight;
      void main() {
        vec4 at = vec4( position, 1.0 );
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
        #endif
        at = modelMatrix * at;
        vHeight = at.y;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: 'uniform float uZero; varying float vHeight; void main() { gl_FragColor = vec4( vHeight - uZero, 0.0, 0.0, 1.0 ); }',
    toneMapped: false,
  });
  const clear = new THREE.Color();
  let waited = 0;
  // the same heights for the processor, read back without making the picture wait
  let known: { heights: Uint16Array; x: number; z: number; zero: number } | null = null;
  const read = (renderer: THREE.WebGLRenderer): void => {
    const heights = new Uint16Array(SIZE * SIZE * 4), x = place.x, z = place.y, floor = place.w;
    renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE, heights).then(() => {
      known = { heights, x, z, zero: floor };
    }, () => undefined);
  };

  /** Everything that stands still and is solid enough to throw a shadow, and the ground itself. */
  const mark = (scene: THREE.Scene): void => {
    const visit = (o: THREE.Object3D): void => {
      if (!o.visible || /^(creature-|character-|prop-|battle-|WeatherFx|RealisticGrass|DistantHorizon)/.test(o.name)) return;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && !(mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh) {
        const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material;
        if (mesh.castShadow || (mesh.receiveShadow && !mat.transparent)) mesh.layers.enable(LAYER);
      }
      for (const c of o.children) visit(c);
    };
    visit(scene);
    // they light nothing here, but three.js counts the lamps of the last drawing when it makes the next shadows, and
    // would build the programs for those anew if there had been none
    scene.traverse((o) => void ((o as THREE.Light).isLight && o.layers.enable(LAYER)));
  };

  const draw = (renderer: THREE.WebGLRenderer, scene: THREE.Scene): void => {
    const before = { target: renderer.getRenderTarget(), auto: renderer.shadowMap.autoUpdate, over: scene.overrideMaterial, back: scene.background, alpha: renderer.getClearAlpha() };
    renderer.getClearColor(clear);
    renderer.shadowMap.autoUpdate = false;
    scene.overrideMaterial = height;
    scene.background = null;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(before.target);
    renderer.setClearColor(clear, before.alpha);
    renderer.shadowMap.autoUpdate = before.auto;
    scene.overrideMaterial = before.over;
    scene.background = before.back;
  };

  return {
    texture: target.texture,
    place,
    update(renderer, scene, at) {
      waited++;
      const far = Math.max(Math.abs(at.x - place.x), Math.abs(at.z - place.y));
      if (far < STEP && Math.abs(at.y - place.w) < 6 && waited < 900) return;
      waited = 0;
      mark(scene);
      // whole cells, so that nothing flickers when it is drawn again
      const cell = SHELTER_SPAN / SIZE;
      place.x = Math.round(at.x / cell) * cell;
      place.y = Math.round(at.z / cell) * cell;
      place.w = zero.value = Math.round(at.y);
      eye.position.set(place.x, at.y + ABOVE, place.y);
      eye.lookAt(place.x, at.y, place.y);
      eye.updateMatrixWorld(true);
      draw(renderer, scene);
      read(renderer);
    },
    rehearse(renderer, scene) {
      mark(scene);
      draw(renderer, scene);
    },
    over(x, y, z) {
      if (!known) return 0;
      let sum = 0;
      for (let i = -2; i <= 2; i++) {
        for (let j = -2; j <= 2; j++) {
          const u = Math.floor(((x + i * 0.55 - known.x) / SHELTER_SPAN + 0.5) * SIZE), v = Math.floor((0.5 - (z + j * 0.55 - known.z) / SHELTER_SPAN) * SIZE);
          if (u < 0 || v < 0 || u >= SIZE || v >= SIZE) continue;
          const above = THREE.DataUtils.fromHalfFloat(known.heights[(v * SIZE + u) * 4]) + known.zero - y;
          // a high crown of leaves keeps less of the rain away than a roof
          if (above > 1.7) sum += above < 4 ? 1 : Math.max(0.25, 1 - (above - 4) / 5);
        }
      }
      return sum / 25;
    },
    dispose() {
      target.dispose();
      height.dispose();
    },
  };
}
