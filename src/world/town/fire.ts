import * as THREE from 'three';
import { townLight } from './surfaces';

/** Open fires (computers only): one sheet of flame each, always turned to the camera, licking upwards. */
export function flames(at: readonly { p: THREE.Vector3; size: number }[]): THREE.InstancedMesh {
  const sheet = new THREE.PlaneGeometry(1.7, 2.4);
  sheet.translate(0, 1.0, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: townLight.time, uGlow: townLight.glow },
    transparent: true,
    depthWrite: false,
    // adds light to the picture, and leaves its alpha (used by the contact shadows) alone
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */ `
      varying vec2 vAt; varying float vSeed;
      void main() {
        vec3 c = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float s = length(instanceMatrix[1].xyz);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - c));
        vAt = vec2(position.x / 0.85, (position.y + 0.2) / 2.4);
        vSeed = fract(c.x * 0.37 + c.z * 0.71) * 40.0;
        vec3 front = normalize(vec3(cameraPosition.x - c.x, 0.0, cameraPosition.z - c.z));
        gl_Position = projectionMatrix * viewMatrix * vec4(c + side * position.x * s + vec3(0.0, position.y * s, 0.0) + front * 0.25 * s, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt; varying float vSeed; uniform float uTime; uniform float uGlow;
      float h(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        float t = uTime * 1.9 + vSeed, y = vAt.y;
        // the higher, the more the draught pulls it about
        float x = vAt.x + (n(vec2(y * 2.4 - t * 1.1, vSeed)) - 0.5) * 0.75 * y;
        float a = n(vec2(x * 3.2 + vSeed, y * 2.6 - t * 1.35)), b = n(vec2(x * 7.5 - vSeed, y * 6.0 - t * 2.3));
        float tongue = a * 0.68 + b * 0.32;
        float body = 1.0 - abs(x) * (1.30 + 1.55 * y) - pow(y, 1.25) * 1.12;
        float f = clamp(body * 1.25 + (tongue - 0.52) * 1.25 * (0.35 + y), 0.0, 1.0) * smoothstep(0.0, 0.10, y) * smoothstep(1.0, 0.8, y);
        vec3 c = mix(vec3(0.95, 0.09, 0.008), vec3(1.0, 0.24, 0.022), smoothstep(0.05, 0.50, f));
        c = mix(c, vec3(1.0, 0.44, 0.085), smoothstep(0.45, 0.95, f));
        gl_FragColor = vec4(c * smoothstep(0.02, 0.45, f) * (1.7 - 0.55 * uGlow), 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(sheet, mat, at.length);
  const m = new THREE.Matrix4();
  at.forEach(({ p, size }, i) => mesh.setMatrixAt(i, m.makeScale(size, size, size).setPosition(p)));
  mesh.name = 'fires';
  mesh.renderOrder = 6;
  mesh.computeBoundingSphere();
  mesh.boundingSphere!.radius += 3;
  return mesh;
}
