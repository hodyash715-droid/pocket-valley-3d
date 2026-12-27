import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import type { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { N8AOPass } from 'n8ao';
import { FILM_LOOK_GLSL, filmCube } from './filmLook';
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
      ivec2 size = textureSize(tHalfDepth, 0), last = size - 1;
      vec2 at = gl_FragCoord.xy * 0.5 - 0.5;
      ivec2 base = ivec2(floor(at));
      vec4 off;
      for (int k = 0; k < 4; k++) off[k] = abs(away(texelFetch(tHalfDepth, clamp(base + ivec2(k & 1, k >> 1), ivec2(0), last), 0).x) - z);
      float slack = 0.01 + 0.004 * z;
      if (max(max(off.x, off.y), max(off.z, off.w)) < slack) {
        // one surface, as nearly everywhere: the card mixes the four by itself, in one look instead of four
        vec2 half1 = gl_FragCoord.xy * 0.5 / vec2(size);
        contact = textureLod(tContact, half1, 0.0).r;
        #ifdef HAZE
        haze = textureLod(tHaze, half1, 0.0);
        #endif
      } else {
        vec2 f = at - vec2(base);
        vec4 w = (vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y) + 0.01) / (slack + off);
        w /= w.x + w.y + w.z + w.w;
        contact = 0.0;
        #ifdef HAZE
        haze = vec4(0.0);
        #endif
        for (int k = 0; k < 4; k++) {
          ivec2 q = clamp(base + ivec2(k & 1, k >> 1), ivec2(0), last);
          contact += w[k] * texelFetch(tContact, q, 0).r;
          #ifdef HAZE
          haze += w[k] * texelFetch(tHaze, q, 0);
          #endif
        }
      }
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
    gl_FragColor = vec4(world.rgb, z); // how far away it is, for the lens of a battle
  }
`;

/** Switches a part of a shader on or off. */
function define(material: THREE.ShaderMaterial, name: string, on: boolean): void {
  if (name in (material.defines ??= {}) === on) return;
  if (on) material.defines[name] = '';
  else delete material.defines[name];
  material.needsUpdate = true;
}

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
      define(material, 'HALF', !!half);
      define(material, 'HAZE', !!air);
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

/**
 * Smooths the edges of the finished picture, for levels that draw the world without extra samples (joining those
 * samples, and those of the depth, costs a card without memory of its own as much as the whole world). Follows the
 * edge through a pixel and mixes along it, after Timothy Lottes' FXAA; where there is no edge nothing is touched.
 * It also carries a picture drawn smaller than the screen up to its size without steps along slanted lines.
 */
const SMOOTH = /* glsl */ `
        uniform float uCrisp;
        // bright light is squeezed first, or one glowing pixel would outweigh all its neighbours
        vec3 squeezed(vec2 at) { vec3 c = max(texture2D(tDiffuse, at).rgb, vec3(0.0)); return c / (1.0 + max(c.r, max(c.g, c.b))); }
        float bright(vec3 c) { return sqrt(dot(c, vec3(0.299, 0.587, 0.114))); }
        vec3 smoothed(vec2 at) {
          vec2 px = 1.0 / vec2(textureSize(tDiffuse, 0));
          vec3 mid = squeezed(at);
          float m = bright(mid);
          vec3 cnw = squeezed(at + vec2(-1.0, 1.0) * px), cne = squeezed(at + px), csw = squeezed(at - px), cse = squeezed(at + vec2(1.0, -1.0) * px);
          float nw = bright(cnw), ne = bright(cne), sw = bright(csw), se = bright(cse);
          float low = min(m, min(min(nw, ne), min(sw, se))), high = max(m, max(max(nw, ne), max(sw, se)));
          if (high - low > max(0.02, high * 0.1)) {
            vec2 way = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
            float ease = max((nw + ne + sw + se) * 0.03125, 0.0078125);
            way = clamp(way / (min(abs(way.x), abs(way.y)) + ease), -6.0, 6.0) * px;
            vec3 a = 0.5 * (squeezed(at - way / 6.0) + squeezed(at + way / 6.0));
            vec3 b = 0.5 * a + 0.25 * (squeezed(at - way * 0.5) + squeezed(at + way * 0.5));
            float l = bright(b);
            mid = l < low || l > high ? a : b;
          }
          // brings back the fine drawing that mixing (or drawing smaller) took away, never beyond what stands around
          vec3 least = min(mid, min(min(cnw, cne), min(csw, cse))), most = max(mid, max(max(cnw, cne), max(csw, cse)));
          float edge = smoothstep(0.12, 0.5, (high - low) / max(high, 0.05)); // real edges stay as smooth as they are
          mid = clamp(mid + (mid - 0.25 * (cnw + cne + csw + cse)) * uCrisp * (1.0 - edge), least, most);
          return mid / max(1.0 - max(mid.r, max(mid.g, mid.b)), 1e-3);
        }
`;

/** Glow, colour and output in one: `grade` is the shader text of the colour grade, `vec3 graded(vec3 col)`. */
export class LastPass extends Pass {
  readonly uniforms: Record<string, THREE.IUniform>;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;

  constructor(private readonly bloom: UnrealBloomPass, grade: string, uniforms: Record<string, THREE.IUniform>) {
    super();
    this.uniforms = { ...THREE.UniformsUtils.clone(uniforms), tDiffuse: { value: null }, tGlow: { value: null }, tFilm: { value: filmCube() }, uCrisp: { value: 0.15 } };
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        #ifdef GLOW
        uniform sampler2D tGlow;
        #endif
        varying vec2 vUv;
        #ifdef TONE_MAPPING
        ${FILM_LOOK_GLSL}
        #endif
        ${grade}
        #ifdef SMOOTH
        ${SMOOTH}
        #endif
        void main() {
          #ifdef SMOOTH
          vec4 seen = vec4(smoothed(vUv), 1.0);
          #else
          vec4 seen = texture2D(tDiffuse, vUv);
          #endif
          #ifdef GLOW
          vec4 glow = texture2D(tGlow, vUv);
          seen.rgb += glow.rgb * glow.a;
          #endif
          #ifdef TONE_MAPPING
          gl_FragColor = vec4(filmLook(graded(seen.rgb)), 1.0);
          #else
          gl_FragColor = vec4(graded(seen.rgb), 1.0);
          #include <colorspace_fragment>
          #endif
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
    define(this.material, 'GLOW', here && this.bloom.enabled);
  }

  /** Smooths the edges here, when the world was drawn without extra samples for them. */
  smoothEdges(on: boolean, grown: boolean): void {
    define(this.material, 'SMOOTH', on);
    this.uniforms.uCrisp.value = grown ? 0.4 : 0.15;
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
