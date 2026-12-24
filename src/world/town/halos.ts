import * as THREE from 'three';
import type { NightLamp } from '../../rendering/nightLight';

/** Computers: the damp night air glows a little round every lamp and fire. One draw for all of them. */
export function lampHalos(lamps: readonly NightLamp[], glow: { value: number }): THREE.InstancedMesh {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uGlow: glow },
    transparent: true,
    depthWrite: false,
    // adds light, and leaves the alpha (used by the contact shadows) alone
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */ `
      varying vec2 vAt; varying vec3 vLight; uniform float uGlow;
      void main() {
        vec4 c = viewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float size = length(instanceMatrix[0].xyz), far = -c.z;
        vAt = position.xy;
        // close up the lamp itself is seen; far away the glow sinks into the haze
        vLight = instanceColor * uGlow * smoothstep(1.5, 6.0, far) * exp(-far * 0.012);
        c.xy += position.xy * size;
        gl_Position = projectionMatrix * c;
        // stands a little in front of its lamp, or the lamp would cut it in half
        vec4 pulled = projectionMatrix * vec4(c.xy, min(c.z + 0.5, -0.05), 1.0);
        gl_Position.z = pulled.z / pulled.w * gl_Position.w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt; varying vec3 vLight;
      void main() {
        float r = length(vAt), a = (exp(-r * r * 5.0) * 0.55 + exp(-r * 5.0) * 0.8) * smoothstep(1.0, 0.55, r);
        gl_FragColor = vec4(vLight * a, 1.0);
      }`,
  });
  const shine = lamps.filter((l) => !l.facing && l.light[0] + l.light[1] + l.light[2] > 14);
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), mat, shine.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  shine.forEach((l, i) => {
    const size = l.flicker ? 2.6 : 1.7;
    mesh.setMatrixAt(i, m.makeScale(size, size, size).setPosition(l.x, l.y, l.z));
    const top = Math.max(...l.light);
    mesh.setColorAt(i, c.setRGB(l.light[0] / top, l.light[1] / top, l.light[2] / top).multiplyScalar(0.085));
  });
  mesh.name = 'lamp-halos';
  mesh.renderOrder = 7;
  mesh.frustumCulled = false;
  mesh.userData.dynamic = true;
  return mesh;
}
