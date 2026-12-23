import * as THREE from 'three';

/**
 * Realistic picture (computers only): materials for living things.
 *
 * Creatures and people are painted with flat palette colours. Here each one becomes a physical
 * material with a surface that suits what it is made of:
 *  - light that scatters under skin, leaves and fins (a soft, coloured terminator and a glow when
 *    the light is behind a thin edge), instead of the hard plastic falloff;
 *  - fine relief worked out on the model itself (pores, fur, bark, rock grain), which follows the
 *    body as it animates;
 *  - sheen for fur, feathers and cloth, a wet clear coat for water creatures, a glassy coat for
 *    crystal ones, and glossy eyes, claws and noses on every creature;
 *  - for people: skin, cloth, leather and metal told apart by colour.
 * At night a soft cool fill keeps creatures and people readable without lifting the whole scene.
 */

export type LivingFamily = 'skin' | 'fur' | 'wet' | 'plant' | 'velvet' | 'stone' | 'crystal' | 'bone';

interface FamilySpec {
  rough: number;
  sheen: number;
  sheenRough: number;
  clearcoat: number;
  clearcoatRough: number;
  iridescence: number;
  /** Colour of light scattered under the surface (multiplied by the surface colour). */
  sss: [number, number, number];
  /** How far light wraps past the terminator. */
  wrap: number;
  /** Light seen through thin edges when the light is behind them. */
  trans: number;
  /** Relief: frequency per metre, strength, and how much it roughens. */
  bumpFreq: number;
  bump: number;
  /** 0 smooth noise, 1 fine strands (fur), 2 cells (scales, rock grain). */
  pattern: number;
}

const FAMILIES: Record<LivingFamily, FamilySpec> = {
  skin: { rough: 0.5, sheen: 0.15, sheenRough: 0.6, clearcoat: 0.08, clearcoatRough: 0.4, iridescence: 0, sss: [1.0, 0.42, 0.3], wrap: 0.5, trans: 0.35, bumpFreq: 40, bump: 0.35, pattern: 0 },
  fur: { rough: 0.8, sheen: 1.0, sheenRough: 0.45, clearcoat: 0, clearcoatRough: 0.5, iridescence: 0, sss: [0.9, 0.6, 0.45], wrap: 0.6, trans: 0.25, bumpFreq: 95, bump: 0.9, pattern: 1 },
  wet: { rough: 0.32, sheen: 0, sheenRough: 0.5, clearcoat: 0.85, clearcoatRough: 0.12, iridescence: 0.12, sss: [0.45, 0.85, 1.0], wrap: 0.45, trans: 0.5, bumpFreq: 30, bump: 0.45, pattern: 2 },
  plant: { rough: 0.55, sheen: 0.2, sheenRough: 0.5, clearcoat: 0.3, clearcoatRough: 0.3, iridescence: 0, sss: [0.75, 1.0, 0.35], wrap: 0.55, trans: 0.7, bumpFreq: 34, bump: 0.45, pattern: 0 },
  velvet: { rough: 0.78, sheen: 0.8, sheenRough: 0.35, clearcoat: 0, clearcoatRough: 0.5, iridescence: 0, sss: [1.0, 0.75, 0.55], wrap: 0.6, trans: 0.4, bumpFreq: 60, bump: 0.5, pattern: 0 },
  stone: { rough: 0.86, sheen: 0, sheenRough: 0.5, clearcoat: 0, clearcoatRough: 0.5, iridescence: 0, sss: [0, 0, 0], wrap: 0.1, trans: 0, bumpFreq: 14, bump: 1.0, pattern: 2 },
  crystal: { rough: 0.2, sheen: 0, sheenRough: 0.5, clearcoat: 1.0, clearcoatRough: 0.04, iridescence: 0.45, sss: [0.6, 0.85, 1.0], wrap: 0.4, trans: 0.6, bumpFreq: 10, bump: 0.25, pattern: 2 },
  bone: { rough: 0.55, sheen: 0.1, sheenRough: 0.5, clearcoat: 0.2, clearcoatRough: 0.35, iridescence: 0, sss: [1.0, 0.85, 0.6], wrap: 0.35, trans: 0.2, bumpFreq: 28, bump: 0.55, pattern: 0 },
};

/** Night fill strength (0 by day), shared by every living material; set each frame from the light. */
export const livingFillUniform = { value: 0 };
/** Colour of that fill (moonlit sky). */
export const livingFillColor = { value: new THREE.Color(0.5, 0.58, 0.8) };

const FUR = ['yeti', 'alpaking', 'armabee', 'birb', 'pigeon', 'goleling'];
const VELVET = ['mush', 'cap', 'spore', 'shroom'];
const CRYSTAL = ['prism', 'diamon', 'shard', 'glaci', 'frost', 'hywirl', 'crystal'];
const BONE = ['skull', 'ossarok'];
const STONE = ['monolith', 'titanolith', 'spirelith', 'thornolith', 'totem', 'golem', 'avalanch'];
const WET = ['fish', 'frog', 'squidle', 'glub', 'tadbit', 'mire', 'toxileap', 'venoleap', 'tidal', 'abyss', 'deluge', 'marsh', 'maelstr'];

/** What a creature's body is made of, from its model and its type. */
export function creatureFamily(asset: string, type: string): LivingFamily {
  const has = (list: string[]): boolean => list.some((k) => asset.includes(k));
  if (has(BONE)) return 'bone';
  if (has(CRYSTAL)) return 'crystal';
  if (has(VELVET)) return 'velvet';
  if (has(FUR)) return 'fur';
  if (has(STONE)) return 'stone';
  if (has(WET)) return 'wet';
  switch (type) {
    case 'water':
      return 'wet';
    case 'grass':
      return 'plant';
    case 'rock':
      return 'stone';
    case 'wind':
    case 'normal':
      return 'fur';
    default:
      return 'skin';
  }
}

const VERT_DECL = /* glsl */ `
varying vec3 vLsRest;
varying vec3 vLsWorldN;
attribute float lsOcc;
varying float vLsOcc;
attribute float lsBody;
varying float vLsBody;
#ifdef LS_SHELL
attribute float lsShell;
attribute float lsFur;
attribute vec3 lsShellN;
uniform float uLsFurLen;
varying float vLsShell;
varying float vLsFur;
#endif
`;
const VERT_BODY = /* glsl */ `
vLsRest = position;
vLsOcc = lsOcc;
vLsBody = lsBody;
#ifdef LS_SHELL
vLsShell = lsShell;
vLsFur = lsFur;
// each layer of the coat floats a little further out along the skin's rest normal, and sags a bit
transformed += normalize(lsShellN) * uLsFurLen * lsShell;
transformed.y -= uLsFurLen * 0.3 * lsShell * lsShell;
#endif
`;
const VERT_NORMAL = /* glsl */ `
vLsWorldN = normalize(mat3(modelMatrix) * objectNormal);
`;

const FRAG_COMMON = /* glsl */ `
varying vec3 vLsRest;
varying vec3 vLsWorldN;
uniform float uLsScale;
uniform float uLsBumpFreq;
uniform float uLsBump;
uniform float uLsPattern;
uniform vec3 uLsSss;
uniform float uLsWrap;
uniform float uLsTrans;
uniform float uLsFill;
uniform vec3 uLsFillColor;
uniform float uLsPeople;
uniform float uLsMetalLook;
uniform float uLsDetail;
uniform float uLsTone;
varying float vLsOcc;
varying float vLsBody;
// creatures: relief and colour detail only on the body's own colours; people keep it everywhere
float lsBodyMask() { return mix(1.0, smoothstep(0.3, 0.7, vLsBody), uLsDetail); }
#ifdef LS_SHELL
varying float vLsShell;
varying float vLsFur;
uniform float uLsStrandFreq;
#endif
float lsH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float lsNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lsH(i), lsH(i + vec3(1,0,0)), f.x), mix(lsH(i + vec3(0,1,0)), lsH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(lsH(i + vec3(0,0,1)), lsH(i + vec3(1,0,1)), f.x), mix(lsH(i + vec3(0,1,1)), lsH(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// cell pattern: distance to the nearest feature point (scales, grain)
float lsCells(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); float d = 1.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(float(x), float(y), float(z));
    vec3 r = o + vec3(lsH(i + o), lsH(i + o + 7.1), lsH(i + o + 13.7)) - f;
    d = min(d, dot(r, r));
  }
  return sqrt(d);
}
// nearest feature point: distance and that point's own random number (one hair each)
vec2 lsCellsId(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); float d = 8.0; float id = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(float(x), float(y), float(z));
    vec3 r = o + vec3(lsH(i + o), lsH(i + o + 7.1), lsH(i + o + 13.7)) - f;
    float dd = dot(r, r);
    if (dd < d) { d = dd; id = lsH(i + o + 3.3); }
  }
  return vec2(sqrt(d), id);
}
float lsHeight(vec3 p) {
  if (uLsPattern > 1.5) return lsCells(p) * 0.7 + lsNoise(p * 2.3) * 0.3;
  if (uLsPattern > 0.5) {
    // fur: fine strands, long along the body's up axis, with clumps
    float strands = lsNoise(p * vec3(1.0, 0.18, 1.0)) * 0.65 + lsNoise(p * vec3(2.6, 0.4, 2.6)) * 0.35;
    return strands * (0.6 + 0.4 * lsNoise(p * 0.12));
  }
  return lsNoise(p) * 0.6 + lsNoise(p * 2.7) * 0.4;
}
vec3 lsPerturb(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir) {
  vec3 sx = dFdx(surfPos); vec3 sy = dFdy(surfPos);
  vec3 r1 = cross(sy, surfNorm); vec3 r2 = cross(surfNorm, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  return normalize(abs(det) * surfNorm - grad);
}
float lsHue(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)); float mn = min(c.r, min(c.g, c.b)); float d = mx - mn;
  if (d < 1e-4) return 0.0;
  float h = mx == c.r ? mod((c.g - c.b) / d, 6.0) : (mx == c.g ? (c.b - c.r) / d + 2.0 : (c.r - c.g) / d + 4.0);
  return h / 6.0;
}
float lsRelief = 0.0;
float lsGloss = 0.0;
float lsSkin = 1.0;
`;

/** Fur shells: keep only the fragments where a hair stands at this height in the coat. */
const FRAG_SHELL = /* glsl */ `
#ifdef LS_SHELL
{
  vec3 sc0 = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
  float mx0 = max(sc0.r, max(sc0.g, sc0.b)); float mn0 = min(sc0.r, min(sc0.g, sc0.b));
  float lum0 = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  // no hair on eyes, pupils, noses, claws or teeth: only on the coat colours
  // and none inside the body (teeth roots and mouth insides that would poke through the skin)
  if (lum0 < 0.035 || vLsFur < 0.5 || vLsOcc > 0.5) discard;
  vec3 sp = vLsRest * uLsScale * uLsStrandFreq;
  // far away the coat thins to its first layers instead of shimmering
  float px = length(fwidth(sp));
  if (vLsShell > 1.0 - smoothstep(0.6, 1.6, px) * 0.75) discard;
  vec2 c = lsCellsId(sp);
  float h = 0.35 + 0.65 * c.y;
  if (vLsShell > h) discard;
  float r = 0.5 * (1.0 - vLsShell / h) + 0.04;
  if (c.x > r) discard;
  // roots in the shade of the coat, tips catching the light
  diffuseColor.rgb *= mix(0.55, 1.08, vLsShell / h) * (0.9 + 0.2 * c.y);
}
#endif
`;

/** After the base normal: relief from the model's own rest shape. */
const FRAG_NORMAL = /* glsl */ `
{
  vec3 lp = vLsRest * uLsScale * uLsBumpFreq;
  float h = lsHeight(lp);
  lsRelief = h;
  // fade the relief out before it gets finer than a pixel, so far bodies stay clean instead of sparkling
  float px = length(fwidth(lp));
  float keep = 1.0 - smoothstep(0.35, 0.9, px);
  // height in metres: about a tenth of a pattern cell at full strength
  vec2 dh = vec2(dFdx(h), dFdy(h)) * (uLsBump * 0.32 / uLsBumpFreq) * keep * lsBodyMask();
  normal = lsPerturb(-vViewPosition, normal, dh, faceDirection);
}
`;

/** After the physical material is set up: per-colour tweaks (eyes, people's skin, cloth and metal). */
const FRAG_MATERIAL = /* glsl */ `
{
  vec3 sc = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
  float mx = max(sc.r, max(sc.g, sc.b)); float mn = min(sc.r, min(sc.g, sc.b));
  float sat = mx > 1e-3 ? (mx - mn) / mx : 0.0;
  float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  // near-black parts (pupils, noses, claws, mouths) are wet and glossy
  lsGloss = 1.0 - smoothstep(0.012, 0.04, lum);
  material.roughness = mix(material.roughness, 0.08, lsGloss);
  #ifdef USE_CLEARCOAT
  material.clearcoat = max(material.clearcoat, lsGloss);
  material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.03, lsGloss);
  #endif
  // the relief also breaks up the shine a little
  material.roughness = clamp(material.roughness + (lsRelief - 0.5) * 0.12, 0.04, 1.0);
  if (uLsPeople > 0.5) {
    float hue = lsHue(sc);
    float skin = smoothstep(0.0, 0.03, hue) * (1.0 - smoothstep(0.1, 0.13, hue)) * smoothstep(0.18, 0.3, sat) * (1.0 - smoothstep(0.62, 0.75, sat)) * smoothstep(0.42, 0.55, mx);
    float grey = (1.0 - smoothstep(0.06, 0.14, sat)) * smoothstep(0.3, 0.45, mx) * (1.0 - smoothstep(0.88, 0.97, mx));
    float gold = smoothstep(0.1, 0.12, hue) * (1.0 - smoothstep(0.16, 0.19, hue)) * smoothstep(0.45, 0.6, sat) * smoothstep(0.7, 0.85, mx);
    float metal = max(grey * uLsMetalLook, gold);
    lsSkin = skin;
    material.roughness = mix(material.roughness, 0.58, skin);
    material.roughness = mix(material.roughness, 0.32, metal);
    material.diffuseColor *= 1.0 - metal * 0.85;
    material.specularColor = mix(material.specularColor, diffuseColor.rgb * 1.1, metal);
    #ifdef USE_SHEEN
    // cloth: everything that is neither skin nor metal gets a soft fabric sheen
    material.sheenColor *= (1.0 - skin) * (1.0 - metal) * (1.0 - lsGloss);
    #endif
  } else {
    #ifdef USE_SHEEN
    material.sheenColor *= 1.0 - lsGloss;
    #endif
    // colour detail: no living thing is one flat paint colour
    vec3 lp2 = vLsRest * uLsScale;
    float keepD = (1.0 - lsGloss) * uLsDetail * uLsTone * lsBodyMask();
    // broad mottling and a slight shift of shade across the body
    float mot = lsNoise(lp2 * 3.1) * 0.6 + lsNoise(lp2 * 7.7) * 0.4;
    float tone = 1.0 + (mot - 0.5) * 0.22 * keepD;
    if (uLsPattern > 1.5) {
      // scales, plates and grain: darker seams between the cells
      float cells = lsCells(lp2 * uLsBumpFreq);
      tone *= 1.0 - smoothstep(0.55, 0.85, cells) * 0.2 * keepD;
    } else if (uLsPattern > 0.5) {
      // fur: every tuft a slightly different shade
      tone *= 1.0 + (lsRelief - 0.5) * 0.3 * keepD;
    } else {
      // skin, leaves, caps: fine freckles and veins
      float fine = lsNoise(lp2 * uLsBumpFreq * 0.18) * 0.6 + lsNoise(lp2 * uLsBumpFreq * 0.07) * 0.4;
      tone *= 1.0 + (fine - 0.5) * 0.09 * keepD;
    }
    material.diffuseColor *= tone;
  }
}
`;

const FRAG_LIGHT = /* glsl */ `
void RE_Direct_Living( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  float nl = dot( geometryNormal, directLight.direction );
  float w = uLsWrap;
  // light scattered under the surface carries past the terminator, tinted by the flesh beneath
  float wrapped = max( 0.0, ( nl + w ) / ( 1.0 + w ) ) - max( nl, 0.0 );
  vec3 deep = material.diffuseColor * uLsSss * lsSkin * ( 1.0 - lsGloss );
  // thin edges glow when the light is behind them
  float back = pow( saturate( dot( geometryViewDir, -normalize( directLight.direction + geometryNormal * 0.45 ) ) ), 3.0 ) * uLsTrans;
  reflectedLight.directDiffuse += directLight.color * deep * ( wrapped * 0.9 + back ) * RECIPROCAL_PI;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Living
`;

const FRAG_FILL = /* glsl */ `
// soft moonlit fill: keeps faces and bodies readable at night
reflectedLight.indirectDiffuse += material.diffuseColor * uLsFillColor * uLsFill * ( 0.55 + 0.45 * normalize( vLsWorldN ).y );
{
  // the body's own shade baked into each vertex: creases, armpits, under the chin
  float occ = clamp( vLsOcc, 0.0, 1.0 ) * uLsDetail;
  #ifdef LS_SHELL
  occ = max( occ, ( 1.0 - vLsShell ) * 0.45 );
  #endif
  reflectedLight.indirectDiffuse *= 1.0 - occ * 0.85;
  reflectedLight.indirectSpecular *= 1.0 - occ * 0.75;
  reflectedLight.directDiffuse *= 1.0 - occ * 0.3;
}
`;

interface LivingOptions {
  family: LivingFamily;
  /** Model units to metres. */
  worldScale: number;
  people?: boolean;
  /** People only: how readily plain greys read as metal (armour). */
  metalLook?: number;
  /** Rebuilt model with baked detail textures: no procedural relief or colour detail on top. */
  baked?: boolean;
  /** Fur shell layer material: hair length in model units and strands per metre. */
  shell?: { furLen: number; strandFreq: number };
}

/** Turn a model's standard material into its realistic living version (computers only). */
export function makeLivingMaterial(src: THREE.MeshStandardMaterial, opts: LivingOptions): THREE.MeshPhysicalMaterial {
  const f = FAMILIES[opts.family];
  const mat = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(mat, src);
  mat.metalness = 0;
  // a baked roughness map already holds the surface's own shine
  mat.roughness = opts.baked && src.roughnessMap ? 1 : f.rough;
  mat.sheen = f.sheen;
  mat.sheenRoughness = f.sheenRough;
  mat.sheenColor.setRGB(1, 1, 1);
  // a hair of clear coat keeps the coat path compiled so eyes can be glossy on any creature
  mat.clearcoat = Math.max(0.001, f.clearcoat);
  mat.clearcoatRoughness = f.clearcoatRough;
  mat.iridescence = f.iridescence;
  mat.iridescenceIOR = 1.6;
  mat.envMapIntensity = 1;
  mat.defines = { ...(mat.defines ?? {}), ALWAYS_SEEN: '' }; // see rendering/sightline.ts
  const uniforms = {
    uLsScale: { value: opts.worldScale },
    uLsBumpFreq: { value: f.bumpFreq },
    uLsBump: { value: opts.baked ? 0 : f.bump },
    uLsPattern: { value: f.pattern },
    uLsSss: { value: new THREE.Vector3(...f.sss) },
    uLsWrap: { value: f.wrap },
    uLsTrans: { value: f.trans },
    uLsFill: livingFillUniform,
    uLsFillColor: livingFillColor,
    uLsPeople: { value: opts.people ? 1 : 0 },
    uLsMetalLook: { value: opts.metalLook ?? 0 },
    uLsDetail: { value: opts.people ? 0 : 1 },
    uLsTone: { value: opts.baked ? 0 : 1 },
    uLsFurLen: { value: opts.shell?.furLen ?? 0 },
    uLsStrandFreq: { value: opts.shell?.strandFreq ?? 90 },
  };
  if (opts.shell) {
    mat.defines = { ...(mat.defines ?? {}), LS_SHELL: '' };
    mat.sheen = Math.max(mat.sheen, 0.8);
  }
  mat.userData.living = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_DECL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BODY}`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>\n${VERT_NORMAL}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_COMMON}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_SHELL}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${FRAG_MATERIAL}`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${FRAG_LIGHT}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${FRAG_FILL}`);
  };
  mat.customProgramCacheKey = () => (opts.shell ? 'living-v2-shell' : 'living-v2');
  return mat;
}
