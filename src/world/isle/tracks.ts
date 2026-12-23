import * as THREE from 'three';

/**
 * Footprints in the snow (computers only). Every print is remembered with its age; a small map of the
 * prints round the hero is drawn from them, and the ground turns it into dents with raised rims.
 * Falling and blowing snow fills them again within two minutes.
 */

export const TRACK_SIZE = 24;
const RES = 1024;
const MAX = 720;
const LIFE = 130;

type Kind = 'boot' | 'paw' | 'trample';
const KIND: Record<Kind, number> = { boot: 0, paw: 1, trample: 2 };

export interface SnowTracks {
  uniforms: { uTracks: { value: THREE.Texture }; uTrackAt: { value: THREE.Vector3 } };
  /** Follows everyone who moves and presses a print for each step. */
  walk(id: object, x: number, z: number, kind: Kind, size: number): void;
  trample(x: number, z: number, radius: number): void;
  render(renderer: THREE.WebGLRenderer, heroX: number, heroZ: number, now: number): void;
  clear(): void;
  dispose(): void;
}

export function createSnowTracks(): SnowTracks {
  const target = new THREE.WebGLRenderTarget(RES, RES, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  target.texture.anisotropy = 4;
  const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); // x, z, turn, birth
  const look = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); // size, kind, seed
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('aAt', at);
  geo.setAttribute('aLook', look);
  geo.instanceCount = 0;
  const window = { value: new THREE.Vector3(0, 0, TRACK_SIZE) };
  const uNow = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uWindow: window, uNow },
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    vertexShader: /* glsl */ `
      attribute vec4 aAt; attribute vec3 aLook;
      uniform vec3 uWindow; uniform float uNow;
      varying vec2 vP; varying vec3 vLook; varying float vDeep;
      void main() {
        float reach = aLook.x * (aLook.y > 1.5 ? 1.0 : 1.9);
        float c = cos(aAt.z), s = sin(aAt.z);
        vec2 w = aAt.xy + vec2(position.x * c + position.y * s, -position.x * s + position.y * c) * reach;
        vP = position.xy * (aLook.y > 1.5 ? 1.0 : 1.9);
        vLook = aLook;
        vDeep = 1.0 - smoothstep(${(LIFE * 0.35).toFixed(1)}, ${LIFE.toFixed(1)}, uNow - aAt.w);
        vec2 ndc = (w - uWindow.xy) / uWindow.z * 2.0 - 1.0;
        gl_Position = vec4(ndc, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP; varying vec3 vLook; varying float vDeep;
      float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float egg(vec2 p, vec2 c, vec2 r) { return (length((p - c) / r) - 1.0) * min(r.x, r.y); }
      void main() {
        vec2 p = vP;
        float n = noise(p * 5.0 + vLook.z * 50.0) - 0.5;
        float d, deep, rim;
        if (vLook.y < 0.5) {
          // a boot: broad sole and a heel; +y is the way it walks
          d = min(egg(p, vec2(0.0, 0.28), vec2(0.46, 0.66)), egg(p, vec2(0.0, -0.62), vec2(0.36, 0.36))) + n * 0.06;
          deep = 1.0 - smoothstep(-0.10, 0.10, d);
          deep *= 0.86 + 0.14 * sin(p.y * 17.0);
          rim = smoothstep(-0.02, 0.10, d) * (1.0 - smoothstep(0.12, 0.55, d)) * (0.65 + n);
        } else if (vLook.y < 1.5) {
          // a paw: a pad and four toes
          d = egg(p, vec2(0.0, -0.22), vec2(0.60, 0.50));
          d = min(d, min(egg(p, vec2(-0.52, 0.34), vec2(0.20, 0.27)), egg(p, vec2(0.52, 0.34), vec2(0.20, 0.27))));
          d = min(d, min(egg(p, vec2(-0.19, 0.62), vec2(0.19, 0.28)), egg(p, vec2(0.19, 0.62), vec2(0.19, 0.28)))) + n * 0.06;
          deep = 1.0 - smoothstep(-0.10, 0.12, d);
          rim = smoothstep(0.0, 0.12, d) * (1.0 - smoothstep(0.14, 0.6, d)) * (0.6 + n);
        } else {
          // churned up where a fight went on
          float r = length(p);
          float lumps = noise(p * vLook.x * 2.6 + 3.0) * 0.6 + noise(p * vLook.x * 6.5) * 0.4;
          float in1 = 1.0 - smoothstep(0.55, 0.98, r + (noise(p * 3.0 + vLook.z * 9.0) - 0.5) * 0.5);
          deep = in1 * smoothstep(0.35, 0.62, lumps) * 0.75;
          rim = in1 * (1.0 - smoothstep(0.30, 0.46, lumps)) * 0.8;
        }
        gl_FragColor = vec4(deep * vDeep, rim * vDeep, 0.0, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let next = 0;
  let count = 0;
  let time = 0;
  let dirty = true;
  let drawnAt = -1e9;
  const last = new Map<object, { x: number; z: number; side: number }>();
  const stamp = (x: number, z: number, turn: number, size: number, kind: Kind): void => {
    at.setXYZW(next, x, z, turn, time);
    look.setXYZ(next, size, KIND[kind], Math.random());
    next = (next + 1) % MAX;
    count = Math.min(MAX, count + 1);
    at.needsUpdate = look.needsUpdate = true;
    dirty = true;
  };
  const clearColour = new THREE.Color();
  return {
    uniforms: { uTracks: { value: target.texture }, uTrackAt: window },
    walk(id, x, z, kind, size) {
      const before = last.get(id);
      if (!before) {
        last.set(id, { x, z, side: 1 });
        return;
      }
      const dx = x - before.x, dz = z - before.z;
      const d = Math.hypot(dx, dz);
      const stride = size * 2.1;
      if (d < stride) return;
      if (d < 3) {
        // left and right of the line walked, toes forward
        const steps = Math.min(6, Math.floor(d / stride));
        for (let i = 1; i <= steps; i++) {
          before.side = -before.side;
          const f = i / steps, off = size * 0.62 * before.side;
          stamp(before.x + dx * f - (dz / d) * off, before.z + dz * f + (dx / d) * off, Math.atan2(dx, dz) + before.side * 0.12, size, kind);
        }
      }
      before.x = x;
      before.z = z;
    },
    trample(x, z, radius) {
      stamp(x, z, Math.random() * 6.28, radius, 'trample');
    },
    render(renderer, heroX, heroZ, now) {
      time = now;
      const step = TRACK_SIZE / 16;
      const wx = Math.round(heroX / step) * step - TRACK_SIZE / 2, wz = Math.round(heroZ / step) * step - TRACK_SIZE / 2;
      if (wx !== window.value.x || wz !== window.value.y) {
        window.value.set(wx, wz, TRACK_SIZE);
        dirty = true;
      }
      if (!dirty && now - drawnAt < 1.5) return;
      dirty = false;
      drawnAt = now;
      uNow.value = now;
      geo.instanceCount = count;
      const target0 = renderer.getRenderTarget();
      renderer.getClearColor(clearColour);
      const alpha = renderer.getClearAlpha();
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(target0);
      renderer.setClearColor(clearColour, alpha);
    },
    clear() {
      count = next = 0;
      last.clear();
      dirty = true;
    },
    dispose() {
      target.dispose();
      geo.dispose();
      mat.dispose();
    },
  };
}
