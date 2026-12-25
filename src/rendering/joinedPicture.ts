import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import type { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { N8AOPass } from 'n8ao';
import type { HazePass } from './volumetricFog';

/**
 * Computers: what used to be seven trips over the whole screen (see-through things twice, contact shadows, haze,
 * glow, colour, output) in two. Every such trip reads and writes the full picture, and on a computer whose graphics
 * card shares the memory of the processor that alone took longer than drawing the grass, the trees and the people.
 *
 *  - The first joins the drawn world with its contact shadows and its haze, both worked out at half size. Each pixel
 *    takes them from the four nearest half-size pixels, most from those that lie as far away as itself, so neither
 *    spills over an edge.
 *  - The second adds the glow and grades the colours, and goes straight to the screen.
 */

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const JOIN = /* glsl */ `
  uniform sampler2D tWorld;
  uniform highp sampler2D tDepth;
  uniform sampler2D tContact;
  #ifdef HALF
  uniform highp sampler2D tHalfDepth;
  #endif
  #ifdef HAZE
  uniform sampler2D tHaze;
  #endif
  uniform vec2 uEye; // near, far
  uniform vec2 uFog; // near, far
  uniform vec3 uContactColor;
  uniform float uContactPower;

  float away(float d) { return uEye.x * uEye.y / (uEye.y - d * (uEye.y - uEye.x)); }
  // several flashes on top of each other pass the largest number a pixel can hold; what follows would
  // turn that into black holes in the middle of the light
  vec3 whole(vec3 c) {
    for (int i = 0; i < 3; i++) c[i] = isnan(c[i]) || isinf(c[i]) ? 100.0 : clamp(c[i], 0.0, 100.0);
    return c;
  }
  vec3 near4(ivec2 p) {
    ivec2 last = textureSize(tWorld, 0) - 1;
    return max(max(whole(texelFetch(tWorld, min(p + ivec2(2, 0), last), 0).rgb), whole(texelFetch(tWorld, max(p - ivec2(2, 0), ivec2(0)), 0).rgb)),
      max(whole(texelFetch(tWorld, min(p + ivec2(0, 2), last), 0).rgb), whole(texelFetch(tWorld, max(p - ivec2(0, 2), ivec2(0)), 0).rgb)));
  }

  void main() {
    ivec2 px = ivec2(gl_FragCoord.xy);
    vec4 world = texelFetch(tWorld, px, 0);
    world.rgb = whole(world.rgb);
    // one lone pixel now and then comes out broken or blinding, and would hang in the air as a glowing dot:
    // it may be no brighter than those around it
    if (max(world.r, max(world.g, world.b)) > 20.0) world.rgb = min(world.rgb, near4(px));
    float depth = texelFetch(tDepth, px, 0).x;
    float z = away(depth);

    float contact = 1.0;
    vec4 haze = vec4(0.0, 0.0, 0.0, 1.0);
    #ifdef HALF
      ivec2 last = textureSize(tHalfDepth, 0) - 1;
      vec2 at = gl_FragCoord.xy * 0.5 - 0.5;
      ivec2 base = ivec2(floor(at));
      vec2 f = at - vec2(base);
      float slack = 0.01 + 0.004 * z, sum = 0.0;
      contact = 0.0;
      haze = vec4(0.0);
      for (int k = 0; k < 4; k++) {
        ivec2 step1 = ivec2(k & 1, k >> 1), q = clamp(base + step1, ivec2(0), last);
        vec2 side = mix(1.0 - f, f, vec2(step1));
        float w = (side.x * side.y + 0.01) / (slack + abs(away(texelFetch(tHalfDepth, q, 0).x) - z));
        contact += w * texelFetch(tContact, q, 0).r;
        #ifdef HAZE
        haze += w * texelFetch(tHaze, q, 0);
        #endif
        sum += w;
      }
      contact /= sum;
      haze = haze / sum;
      #ifndef HAZE
      haze = vec4(0.0, 0.0, 0.0, 1.0);
      #endif
    #else
      contact = texelFetch(tContact, px, 0).r;
      #ifdef HAZE
      haze = texelFetch(tHaze, px, 0);
      #endif
    #endif

    if (depth < 1.0) {
      // the alpha of the drawn world says how much contact shadow a pixel takes: all of it on solid things, little
      // on grass (whose blades, a pixel wide, would turn into black scratches), none under what is see-through
      float takes = world.a < 0.2 ? 0.3 * smoothstep(0.10, 0.19, world.a) : mix(0.3, 1.0, (world.a - 0.2) / 0.8);
      float dark = (1.0 - pow(contact, uContactPower)) * clamp(takes, 0.0, 1.0) * (1.0 - smoothstep(uFog.x, uFog.y, z));
      world.rgb = mix(world.rgb, uContactColor * world.rgb, dark);
    }
    world.rgb = world.rgb * haze.a + haze.rgb;
    gl_FragColor = vec4(world.rgb, world.a > 0.15 && world.a < 0.25 ? world.a : 1.0);
  }
`;

interface AoInside {
  effectCompositerQuad: { material: THREE.ShaderMaterial; render(renderer: THREE.WebGLRenderer): void };
  depthDownsampleTarget: THREE.WebGLRenderTarget | null;
}

/** Takes over the last step of the contact shadow pass. `haze` = the haze for this picture, or null for none. */
export function joinInstead(pass: N8AOPass, haze: () => HazePass | null): void {
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: JOIN,
    uniforms: {
      tWorld: { value: null },
      tDepth: { value: null },
      tContact: { value: null },
      tHalfDepth: { value: null },
      tHaze: { value: null },
      uEye: { value: new THREE.Vector2() },
      uFog: { value: new THREE.Vector2(1e6, 2e6) },
      uContactColor: { value: new THREE.Color() },
      uContactPower: { value: 1 },
    },
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    toneMapped: false,
  });
  const quad = new FullScreenQuad(material);
  const inside = pass as unknown as AoInside;
  const u = material.uniforms;
  const define = (name: string, on: boolean): void => {
    if (name in material.defines === on) return;
    if (on) material.defines[name] = '';
    else delete material.defines[name];
    material.needsUpdate = true;
  };
  material.defines ??= {};
  inside.effectCompositerQuad = {
    // the library writes its own numbers here before it calls; the picture of the contact shadows is among them
    material: inside.effectCompositerQuad.material,
    render(renderer) {
      const eye = pass.camera as THREE.PerspectiveCamera, target = renderer.getRenderTarget();
      const half = pass.configuration.halfRes ? inside.depthDownsampleTarget?.textures[0] ?? null : null;
      const depth = pass.beautyRenderTarget.depthTexture;
      const air = haze();
      if (air) {
        const { width, height } = pass.beautyRenderTarget;
        u.tHaze.value = air.render(renderer, half ?? depth, half ? Math.floor(width / 2) : width, half ? Math.floor(height / 2) : height);
        renderer.setRenderTarget(target);
      }
      define('HALF', !!half);
      define('HAZE', !!air);
      u.tWorld.value = pass.beautyRenderTarget.texture;
      u.tDepth.value = depth;
      u.tHalfDepth.value = half;
      u.tContact.value = this.material.uniforms.tDiffuse.value;
      u.uEye.value.set(eye.near, eye.far);
      const fog = pass.scene.fog as THREE.Fog | null;
      if (fog?.isFog) u.uFog.value.set(fog.near, fog.far);
      else u.uFog.value.set(1e6, 2e6);
      u.uContactColor.value.copy(pass.configuration.color as THREE.Color).convertSRGBToLinear();
      u.uContactPower.value = pass.configuration.intensity as number;
      quad.render(renderer);
    },
  };
}

/** Glow, colour and output in one: `grade` is the shader text of the colour grade, `vec3 graded(vec3 col)`. */
export class LastPass extends Pass {
  readonly uniforms: Record<string, THREE.IUniform>;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;

  constructor(private readonly bloom: UnrealBloomPass, grade: string, uniforms: Record<string, THREE.IUniform>) {
    super();
    this.uniforms = { ...THREE.UniformsUtils.clone(uniforms), tDiffuse: { value: null }, tGlow: { value: null } };
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        #ifdef GLOW
        uniform sampler2D tGlow;
        #endif
        varying vec2 vUv;
        ${grade}
        void main() {
          vec4 seen = texture2D(tDiffuse, vUv);
          #ifdef GLOW
          vec4 glow = texture2D(tGlow, vUv);
          seen.rgb += glow.rgb * glow.a;
          #endif
          gl_FragColor = vec4(graded(seen.rgb), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      defines: {},
    });
    this.quad = new FullScreenQuad(this.material);
  }

  /** The glow is added here unless another pass has to see it first (the impact wave bends it too). */
  addGlow(here: boolean): void {
    (this.bloom as unknown as { blendMaterial: THREE.Material }).blendMaterial.visible = !here;
    const on = here && this.bloom.enabled;
    if ('GLOW' in this.material.defines === on) return;
    if (on) this.material.defines.GLOW = '';
    else delete this.material.defines.GLOW;
    this.material.needsUpdate = true;
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.tGlow.value = this.bloom.renderTargetsHorizontal[0].texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose(): void {
    this.material.dispose();
    this.quad.dispose();
  }
}
