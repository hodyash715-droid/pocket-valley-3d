import * as THREE from 'three';
import { townLight } from './surfaces';

/** Water that runs over the lip of a bowl of radius `r0` at `y0` and falls to `y1` (computers only). */
export function fallingWater(r0: number, y0: number, r1: number, y1: number): THREE.Mesh {
  const rows = 10, sides = 48, pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= sides; i++) {
    const t = j / rows, a = (i / sides) * Math.PI * 2, r = r0 + (r1 - r0) * Math.sqrt(t); // thrown out a little, then straight down
    pos.push(Math.sin(a) * r, y0 + (y1 - y0) * t, Math.cos(a) * r);
    uv.push(i / sides, t);
    if (i < sides && j < rows) { const o = j * (sides + 1) + i; index.push(o, o + sides + 1, o + 1, o + 1, o + sides + 1, o + sides + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: townLight.time, uGlow: townLight.glow },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vAt; uniform float uTime; uniform float uGlow;
      float h(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float n(vec2 q, float w) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, w), b = mod(i.x + 1.0, w); return mix(mix(h(vec2(a, i.y)), h(vec2(b, i.y)), f.x), mix(h(vec2(a, i.y + 1.0)), h(vec2(b, i.y + 1.0)), f.x), f.y); }
      void main() {
        float y = vAt.y, fall = sqrt(y + 0.02);
        // it leaves the lip in threads and breaks up on the way down
        float thread = n(vec2(vAt.x * 46.0, 1.0 + floor(uTime * 0.6)), 46.0) * 0.5 + n(vec2(vAt.x * 46.0, 2.0 + floor(uTime * 0.6)), 46.0) * 0.5;
        float run = n(vec2(vAt.x * 110.0, fall * 7.0 - uTime * 5.2), 110.0);
        float a = smoothstep(0.42, 0.78, thread) * smoothstep(0.24 + 0.34 * y, 0.80, run) * 0.75 + smoothstep(0.10, 0.0, y) * 0.35;
        gl_FragColor = vec4(vec3(0.74, 0.84, 0.88) * mix(1.0, 0.10, uGlow), a * 0.72);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'falling-water';
  mesh.renderOrder = 5;
  return mesh;
}
