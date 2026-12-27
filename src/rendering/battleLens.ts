import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Realistic picture (computers only): the camera lens in battle.
 *
 *  - Depth of field: the fighters stay sharp while the arena behind them (and anything right in
 *    front of the lens) falls into a soft, round blur, the way a real camera frames a duel.
 *  - Impact wave: a heavy blow bends the air in an expanding ring around the hit and splits the
 *    colours for an instant, so the hit lands on the lens as well as on the body.
 */

const DofShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    uNear: { value: 0.1 },
    uFar: { value: 1000 },
    uFocus: { value: 8 },
    uAmount: { value: 0 },
    uMaxBlur: { value: 9 },
    uRadScale: { value: 0.8 },
    uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  },
  // The picture brings along how far away each pixel is, in its alpha (see joinedPicture.ts), so one look gives both.
  vertexShader: /* glsl */ `
    uniform highp sampler2D tDepth;
    uniform float uNear;
    uniform float uFar;
    uniform float uFocus;
    varying vec2 vUv;
    varying float vNearEdge;
    varying float vClose;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      // only things really close to the lens: with the camera swung in on a fighter, its own arm or belly
      // can be well inside the focus distance and must stay sharp (it used to blur into a pale ghost)
      vNearEdge = min(uFocus * 0.42, 1.2);
      // is there anything that close at all? Asked once for the picture, at 2304 places
      float least = 1.0;
      for (int i = 0; i < 2304; i++) least = min(least, textureLod(tDepth, (vec2(i % 64, i / 64) + 0.5) / vec2(64.0, 36.0), 0.0).x);
      vClose = uNear * uFar / (uFar - least * (uFar - uNear)) < vNearEdge ? 1.0 : 0.0;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uFocus;
    uniform float uAmount;
    uniform float uMaxBlur;
    uniform float uRadScale;
    uniform vec2 uTexel;
    varying vec2 vUv;
    varying float vNearEdge;
    varying float vClose;
    const mat2 GOLDEN = mat2(-0.7373688, 0.6754903, -0.6754903, -0.7373688); // a turn of 2.39996323

    // blur size in pixels: grows behind the fighters, and a little for things almost touching the lens
    float blurSize(float dist) {
      float far = clamp((dist - max(uFocus * 1.35, uFocus + 2.0)) / (uFocus * 2.2), 0.0, 1.0);
      float near = clamp((vNearEdge - dist) / vNearEdge, 0.0, 1.0) * 0.7;
      return max(far, near) * uMaxBlur * uAmount;
    }
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      float centerSize = blurSize(base.a);
      vec3 color = base.rgb;
      float tot = 1.0;
      float radius = uRadScale;
      vec2 way = vec2(1.0, 0.0);
      // with nothing close to the lens, no pixel further out than this can reach the one being worked out
      float reach = uMaxBlur * uAmount;
      if (vClose < 0.5) reach = min(reach, centerSize * 2.0 + 0.5);
      for (int i = 0; i < 160; i++) {
        if (radius >= reach) break;
        vec4 sc = textureLod(tDiffuse, vUv + way * uTexel * radius, 0.0);
        float ss = blurSize(sc.a);
        // a sharp thing behind may not spill over a blurred thing in front, and vice versa
        if (sc.a > base.a) ss = clamp(ss, 0.0, centerSize * 2.0);
        float m = smoothstep(radius - 0.5, radius + 0.5, ss);
        color += mix(color / tot, sc.rgb, m);
        tot += 1.0;
        radius += uRadScale / radius;
        way = GOLDEN * way;
      }
      gl_FragColor = vec4(color / tot, base.a);
    }
  `,
};

const ImpactShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uAspect: { value: 16 / 9 },
    uT: { value: 1 },
    uPower: { value: 0 },
    uColor: { value: new THREE.Color(1, 1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uCenter;
    uniform float uAspect;
    uniform float uT;
    uniform float uPower;
    uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
      vec2 d = vUv - uCenter;
      vec2 da = d * vec2(uAspect, 1.0);
      float dist = length(da);
      vec2 dir = dist > 1e-4 ? da / dist : vec2(0.0);
      dir.x /= uAspect;
      float fade = 1.0 - uT;
      float radius = (1.0 - pow(1.0 - uT, 3.0)) * (0.16 + 0.22 * uPower);
      float width = 0.035 + 0.05 * uT;
      float ring = exp(-pow((dist - radius) / width, 2.0)) * fade * uPower;
      // the ring pushes the picture outward; the first instant also splits colour round the hit
      vec2 push = dir * ring * 0.03;
      float split = (ring * 0.012 + fade * fade * uPower * 0.004 * smoothstep(0.5, 0.0, dist));
      float r = texture2D(tDiffuse, vUv - push - dir * split).r;
      float g = texture2D(tDiffuse, vUv - push).g;
      float b = texture2D(tDiffuse, vUv - push + dir * split).b;
      vec3 col = vec3(r, g, b) + uColor * ring * 0.06;
      gl_FragColor = vec4(col, texture2D(tDiffuse, vUv).a);
    }
  `,
};

/** Battle state for the lens, set each frame. */
export interface LensFocus {
  /** Distance from the camera to what should stay sharp (metres); null turns the effect off. */
  focus: number | null;
}

/** A hit for the lens: written by the battle field, read by the frame loop. */
export const lensEvents = {
  pending: null as { pos: THREE.Vector3; color: number; power: number } | null,
};

export interface BattleLens {
  dof: ShaderPass;
  impact: ShaderPass;
  setDepth(tex: THREE.Texture | null): void;
  setMaxBlur(px: number, radScale: number): void;
  update(camera: THREE.PerspectiveCamera, focus: number | null, dt: number, width: number, height: number): void;
  hit(uv: THREE.Vector2, power: number, color: number): void;
}

export function createBattleLens(): BattleLens {
  const dof = new ShaderPass(DofShader);
  const impact = new ShaderPass(ImpactShader);
  const du = dof.uniforms as typeof DofShader.uniforms;
  const iu = impact.uniforms as typeof ImpactShader.uniforms;
  dof.enabled = false;
  impact.enabled = false;
  let amount = 0;
  let focusDist = 8;
  let impactT = 1;
  const IMPACT_TIME = 0.42;
  return {
    dof,
    impact,
    setDepth(tex) {
      du.tDepth.value = tex;
    },
    setMaxBlur(px, radScale) {
      du.uMaxBlur.value = px;
      du.uRadScale.value = radScale;
    },
    update(camera, focus, dt, width, height) {
      const want = focus === null ? 0 : 1;
      amount += (want - amount) * (1 - Math.exp(-3 * dt));
      // follow the fighters closely: a lagging focus during a camera swing blurred their own bodies into pale patches
      if (focus !== null) focusDist += (focus - focusDist) * (1 - Math.exp(-25 * dt));
      du.uAmount.value = amount;
      du.uFocus.value = focusDist;
      du.uNear.value = camera.near;
      du.uFar.value = camera.far;
      du.uTexel.value.set(1 / Math.max(1, width), 1 / Math.max(1, height));
      dof.enabled = amount > 0.02 && !!du.tDepth.value && du.uMaxBlur.value > 0;
      if (impactT < 1) {
        impactT = Math.min(1, impactT + dt / IMPACT_TIME);
        iu.uT.value = impactT;
      }
      iu.uAspect.value = width / Math.max(1, height);
      impact.enabled = impactT < 1;
    },
    hit(uv, power, color) {
      // a weaker blow never cuts a stronger wave short
      if (impactT < 0.5 && power < iu.uPower.value) return;
      iu.uCenter.value.copy(uv);
      iu.uPower.value = power;
      iu.uColor.value.setHex(color);
      impactT = 0;
      iu.uT.value = 0;
      impact.enabled = true;
    },
  };
}
