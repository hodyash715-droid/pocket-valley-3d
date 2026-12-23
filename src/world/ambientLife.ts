import * as THREE from 'three';
import { butterflyWings, wingCorners } from './realisticButterflies';

/**
 * Small daytime life that costs two draw calls: butterflies that wander round the player and a
 * flock of birds circling high over the valley. Every wing beat and path is computed in the vertex
 * shader, so nothing is updated per creature on the CPU.
 */
export interface AmbientLifeHandle {
  group: THREE.Group;
  update(elapsed: number, playerX: number, playerZ: number): void;
  /** 0 hides everything (night, storm), 1 is a bright day. */
  setDaylight(amount: number): void;
  dispose(): void;
}

const BUTTERFLY_COLORS = [0xffd84a, 0xff8fc0, 0x8fd0ff, 0xffffff, 0xffa24a, 0xc79bff];
const RANGE = 26; // butterflies live in a square of this half-size that follows the player

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function buildButterflies(count: number, fine: boolean): THREE.Mesh {
  const rand = seeded(7421);
  const pos: number[] = [], centre: number[] = [], seed: number[] = [], color: number[] = [], uv: number[] = [];
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const cx = (rand() * 2 - 1) * RANGE, cy = 0.55 + rand() * 1.5, cz = (rand() * 2 - 1) * RANGE;
    const phase = rand() * 100, size = 0.2 + rand() * 0.1;
    tint.setHex(BUTTERFLY_COLORS[Math.floor(rand() * BUTTERFLY_COLORS.length)]);
    if (fine) {
      const wing = wingCorners(i % 4);
      for (const side of [-1, 1]) {
        for (const [a, b, u, v] of wing) {
          pos.push(a * side * size * 0.26, 0, b * size * 0.26);
          centre.push(cx, cy, cz);
          seed.push(phase, side);
          color.push(1, 1, 1);
          uv.push(u, v);
        }
      }
      continue;
    }
    // Two wings, each a triangle pair. position = (wing side, along the body, distance from the body)
    for (const side of [-1, 1]) {
      const quad = [
        [0, -0.5, 0], [1, -0.7, 0], [1, 0.8, 0],
        [0, -0.5, 0], [1, 0.8, 0], [0, 0.5, 0],
      ];
      for (const [u, v] of quad) {
        pos.push(u * side * size, 0, v * size);
        centre.push(cx, cy, cz);
        seed.push(phase, side);
        color.push(tint.r * (u ? 1 : 0.55), tint.g * (u ? 1 : 0.55), tint.b * (u ? 1 : 0.55));
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aCentre', new THREE.Float32BufferAttribute(centre, 3));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 2));
  geo.setAttribute('aTint', new THREE.Float32BufferAttribute(color, 3));
  if (fine) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    ...(fine ? { defines: { WINGS: '' } } : {}),
    uniforms: { uTime: { value: 0 }, uPlayer: { value: new THREE.Vector2() }, uShow: { value: 1 }, ...(fine ? { uWings: { value: butterflyWings() } } : {}) },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uPlayer;
      uniform float uShow;
      attribute vec3 aCentre;
      attribute vec2 aSeed;
      attribute vec3 aTint;
      varying vec3 vTint;
      #ifdef WINGS
        varying vec2 vWing; varying float vLit;
      #endif
      void main() {
        float ph = aSeed.x;
        // Home spot wraps round the player, so the same few butterflies are always nearby
        vec2 home = uPlayer + mod(aCentre.xz - uPlayer + ${RANGE.toFixed(1)}, ${(RANGE * 2).toFixed(1)}) - ${RANGE.toFixed(1)};
        float t = uTime * 0.55 + ph;
        vec3 at = vec3(home.x + sin(t * 0.9) * 1.6 + sin(t * 2.3 + ph) * 0.5,
                       aCentre.y + sin(t * 1.7) * 0.35 + sin(uTime * 9.0 + ph) * 0.04,
                       home.y + cos(t * 0.7) * 1.6 + cos(t * 1.9 + ph) * 0.5);
        // Face along the flight path
        vec2 dir = normalize(vec2(cos(t * 0.9) * 1.44 + cos(t * 2.3 + ph) * 1.15, -sin(t * 0.7) * 1.12 - sin(t * 1.9 + ph) * 0.95) + 0.0001);
        // Flap: fold each wing up round the body axis
        float flap = sin(uTime * 14.0 + ph * 3.0) * 0.95 + 0.25;
        float span = abs(position.x);
        vec3 local = vec3(sign(position.x) * span * cos(flap), span * sin(flap), position.z);
        vec3 world = at + vec3(local.x * dir.y + local.z * dir.x, local.y, -local.x * dir.x + local.z * dir.y);
        // None over open water or far from the player; they shrink away instead of popping
        float edge = 1.0 - smoothstep(${(RANGE - 5).toFixed(1)}, ${RANGE.toFixed(1)}, max(abs(home.x - uPlayer.x), abs(home.y - uPlayer.y)));
        float land = 1.0 - step(20.5, home.y);
        world = mix(at, world, uShow * edge * land);
        vTint = aTint;
        #ifdef WINGS
          vWing = uv;
          vLit = 0.55 + 0.35 * abs(cos(flap));
        #endif
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vTint;
      #ifdef WINGS
        varying vec2 vWing; varying float vLit;
        uniform sampler2D uWings;
      #endif
      void main() {
        gl_FragColor = vec4(vTint, 1.0);
        #ifdef WINGS
          vec4 wing = texture2D(uWings, vWing);
          if (wing.a < 0.5) discard;
          gl_FragColor.rgb = wing.rgb * vLit;
        #endif
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.userData.dynamic = true;
  return mesh;
}

function buildBirds(count: number): THREE.Mesh {
  const rand = seeded(991);
  const pos: number[] = [], seed: number[] = [];
  for (let i = 0; i < count; i++) {
    // V formation behind a leader
    const row = Math.ceil(i / 2), wingSide = i % 2 ? 1 : -1;
    const offX = row * 2.6 * wingSide + (rand() - 0.5), offZ = -row * 2.2 + (rand() - 0.5), offY = (rand() - 0.5) * 1.2;
    const phase = rand() * 6.28;
    for (const side of [-1, 1]) {
      // one wing: body edge to tip, a slim triangle pair with a bent tip
      const tri = [
        [0, 0.35], [0.55, 0.1], [0, -0.35],
        [0.55, 0.1], [1, -0.25], [0, -0.35],
      ];
      for (const [u, v] of tri) {
        pos.push(u * side * 1.5, 0, v * 1.1);
        seed.push(offX, offY, offZ, phase);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uCentre: { value: new THREE.Vector2(-12, -35) }, uShow: { value: 1 }, uPath: { value: new THREE.Vector2(92, 44) } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uCentre;
      uniform vec2 uPath; // radius, height
      uniform float uShow;
      attribute vec4 aSeed;
      void main() {
        // The flock follows a wide, slow figure round the valley
        float a = uTime * 0.045;
        vec2 path = uCentre + vec2(cos(a) * uPath.x, sin(a * 2.0) * uPath.x * 0.5);
        vec2 vel = normalize(vec2(-sin(a) * 92.0, cos(a * 2.0) * 92.0));
        float flap = sin(uTime * 6.5 + aSeed.w) * 0.7;
        float span = abs(position.x);
        vec3 local = vec3(sign(position.x) * span * cos(flap), span * sin(flap) + aSeed.y, position.z + aSeed.z);
        local.x += aSeed.x;
        // rotate so +z points along the velocity
        vec3 world = vec3(path.x + local.x * vel.y + local.z * vel.x, uPath.y + local.y + sin(a * 3.0) * 4.0, path.y - local.x * vel.x + local.z * vel.y);
        world.y = mix(-50.0, world.y, step(0.5, uShow));
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uShow;
      void main() { gl_FragColor = vec4(vec3(0.16, 0.18, 0.24) * (0.4 + 0.6 * uShow), 1.0); }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.name = 'AmbientBirds';
  mesh.userData.dynamic = true;
  return mesh;
}

export function createAmbientLife(light: boolean, fine = false): AmbientLifeHandle {
  const group = new THREE.Group();
  group.name = 'AmbientLife';
  group.userData.dynamic = true;
  const butterflies = buildButterflies(light ? 36 : 70, fine);
  const birds = buildBirds(9);
  group.add(butterflies, birds);
  const bMat = butterflies.material as THREE.ShaderMaterial;
  const fMat = birds.material as THREE.ShaderMaterial;
  return {
    group,
    update(elapsed, playerX, playerZ) {
      bMat.uniforms.uTime.value = elapsed;
      (bMat.uniforms.uPlayer.value as THREE.Vector2).set(playerX, playerZ);
      fMat.uniforms.uTime.value = elapsed;
    },
    setDaylight(amount) {
      const show = THREE.MathUtils.smoothstep(amount, 0.35, 0.7);
      bMat.uniforms.uShow.value = show;
      fMat.uniforms.uShow.value = show;
      butterflies.visible = show > 0.01;
      birds.visible = show > 0.5;
    },
    dispose() {
      butterflies.geometry.dispose(); bMat.dispose();
      birds.geometry.dispose(); fMat.dispose();
    },
  };
}
