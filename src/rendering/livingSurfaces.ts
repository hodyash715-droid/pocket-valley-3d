import * as THREE from 'three';
import { hideTiles, SKIN_COAT, SKIN_COAT_END, SKIN_COAT_LIGHT, SKIN_COAT_MATERIAL, SKIN_COAT_SKY, SKIN_COMMON, SKIN_EMBER, SKIN_GONE, SKIN_MATERIAL, SKIN_NORMAL, SKIN_SWAY, SKIN_VERT_BODY, SKIN_VERT_DECL, type CreatureSkin } from './creatureSkin';

/**
 * Realistic picture (computers only): materials for living things.
 *
 * Creatures and the simple people are painted with flat palette colours. Here each one becomes a
 * physical material with a surface that suits what it is made of:
 *  - light that scatters under skin, leaves and fins (a soft, coloured terminator and a glow when
 *    the light is behind a thin edge), instead of the hard plastic falloff;
 *  - for creatures: hide, scales, coat and living eyes (see creatureSkin.ts), with sheen for fur and
 *    feathers, a wet film for water creatures and a glassy coat for crystal ones;
 *  - for people: fine relief, and skin, cloth, leather and metal told apart by colour.
 * At night a soft cool fill keeps creatures and people readable without lifting the whole scene.
 */

export type LivingFamily = 'skin' | 'fur' | 'wet' | 'plant' | 'velvet' | 'stone' | 'crystal' | 'bone' | 'metal';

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
}

const FAMILIES: Record<LivingFamily, FamilySpec> = {
  skin: { rough: 0.5, sheen: 0.15, sheenRough: 0.6, clearcoat: 0.08, clearcoatRough: 0.4, iridescence: 0, sss: [1.0, 0.42, 0.3], wrap: 0.5, trans: 0.35 },
  fur: { rough: 0.8, sheen: 1.0, sheenRough: 0.45, clearcoat: 0, clearcoatRough: 0.5, iridescence: 0, sss: [0.9, 0.6, 0.45], wrap: 0.6, trans: 0.25 },
  wet: { rough: 0.5, sheen: 0, sheenRough: 0.5, clearcoat: 0.5, clearcoatRough: 0.24, iridescence: 0.06, sss: [0.45, 0.85, 1.0], wrap: 0.45, trans: 0.5 },
  plant: { rough: 0.55, sheen: 0.2, sheenRough: 0.5, clearcoat: 0.12, clearcoatRough: 0.3, iridescence: 0, sss: [0.75, 1.0, 0.35], wrap: 0.55, trans: 0.7 },
  velvet: { rough: 0.78, sheen: 0.8, sheenRough: 0.35, clearcoat: 0, clearcoatRough: 0.5, iridescence: 0, sss: [1.0, 0.75, 0.55], wrap: 0.6, trans: 0.4 },
  stone: { rough: 0.86, sheen: 0, sheenRough: 0.5, clearcoat: 0, clearcoatRough: 0.5, iridescence: 0, sss: [0, 0, 0], wrap: 0.1, trans: 0 },
  crystal: { rough: 0.2, sheen: 0, sheenRough: 0.5, clearcoat: 1.0, clearcoatRough: 0.04, iridescence: 0.45, sss: [0.6, 0.85, 1.0], wrap: 0.4, trans: 0.6 },
  bone: { rough: 0.55, sheen: 0.1, sheenRough: 0.5, clearcoat: 0.2, clearcoatRough: 0.35, iridescence: 0, sss: [1.0, 0.85, 0.6], wrap: 0.35, trans: 0.2 },
  metal: { rough: 0.36, sheen: 0, sheenRough: 0.5, clearcoat: 0.3, clearcoatRough: 0.2, iridescence: 0, sss: [0, 0, 0], wrap: 0.12, trans: 0 },
};

/** Models without a baked shine: the shine that tells the hide shader what the body is made of. */
const PLAIN_ROUGH: Record<LivingFamily, number> = { skin: 0.5, fur: 0.8, wet: 0.5, plant: 0.45, velvet: 0.78, stone: 0.88, crystal: 0.14, bone: 0.62, metal: 0.36 };

/** Night fill strength (0 by day), shared by every living material; set each frame from the light. */
export const livingFillUniform = { value: 0 };
/** Colour of that fill (moonlit sky). */
export const livingFillColor = { value: new THREE.Color(0.5, 0.58, 0.8) };

const FUR = ['yeti', 'alpaking', 'armabee', 'birb', 'pigeon', 'goleling', 'dunekit', 'duneflit', 'mira', 'toastail', 'blazoon', 'scorchimp', 'solarilla', 'helioking', 'tickoo', 'clockoo', 'pendulark', 'belfrook', 'chronarch', 'capybub', 'simmerbara', 'capyburn', 'geysabara', 'thermarch', 'sporquill', 'toadbristle', 'thornmorel', 'myceliarch', 'badgit', 'stripick', 'lodestripe', 'delvadger', 'motherlode', 'plipus', 'paddlepus', 'plashypus', 'fathompus', 'tarnarch', 'lampin', 'glimlop', 'lanterlop', 'beaconhare', 'pharolop', 'crestling', 'gryflet', 'gryphant', 'heraldryx', 'sovrynx', 'ermlet', 'squirmine', 'stoatguard', 'paladermine', 'ermonarch', 'goat-', 'stitchpup', 'patchund', 'quilthound', 'mastitch', 'threadbaron', 'coon-', 'conkit', 'chestnip', 'russetail', 'autumnace', 'octoberon', 'leaflit', 'folibat', 'paperbat', 'hardbat', 'vampyrus', 'owl-'];
const VELVET = ['mush', 'cap', 'spore', 'shroom', 'hexlet', 'dusthex'];
const CRYSTAL = ['prism', 'diamon', 'shard', 'glaci', 'frost', 'hywirl'];
const BONE = ['skull', 'ossarok'];
const STONE = ['monolith', 'titanolith', 'spirelith', 'thornolith', 'totem', 'golem', 'avalanch'];
const WET = ['olotl', 'volcaxol', 'ohmlet', 'coilusk', 'solenail', 'dynamollusk', 'galvanaut', 'fish', 'frog', 'squidle', 'glub', 'tadbit', 'mire', 'toxileap', 'venoleap', 'tidal', 'abyss', 'deluge', 'marsh', 'maelstr', 'pincrit', 'quartzclaw', 'geodermit', 'amethyrant', 'crystaloss', 'blinkjel', 'lampelle', 'medus', 'aurorei', 'whispup', 'cumulump', 'nimbusk', 'stormtusk', 'skymarch'];

/** Rock or wool by type, but in the flesh: the hide of elephants, boars and long-necked dinosaurs. */
const HIDE = ['trumpip', 'elefern', 'mossodon', 'templephant', 'monumoth', 'scorihog', 'hogsidian', 'warthrock', 'eruptusk', 'necklet', 'mufflong', 'scarvosaur', 'purladon', 'brontowool'];

/** What a creature's body is made of, from its model and its type. */
export function creatureFamily(asset: string, type: string): LivingFamily {
  const has = (list: string[]): boolean => list.some((k) => asset.includes(k));
  if (has(HIDE)) return 'skin';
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
    case 'metal':
      return 'metal';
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
#ifdef LS_SHELL
vLsShell = lsShell;
vLsFur = lsFur;
// each layer of the coat floats a little further out along the skin's rest normal; the hair lies back and down
transformed += normalize(lsShellN) * uLsFurLen * lsFur * lsShell;
transformed += vec3(0.0, -0.55, -0.35) * uLsFurLen * lsFur * lsShell * lsShell;
#endif
`;
const VERT_NORMAL = /* glsl */ `
vLsWorldN = normalize(mat3(modelMatrix) * objectNormal);
`;

const FRAG_COMMON = /* glsl */ `
varying vec3 vLsRest;
varying vec3 vLsWorldN;
uniform float uLsScale;
uniform vec3 uLsSss;
uniform float uLsWrap;
uniform float uLsTrans;
uniform float uLsFill;
uniform vec3 uLsFillColor;
uniform float uLsMetalLook;
uniform float uLsDetail;
varying float vLsOcc;
#ifdef LS_SHELL
varying float vLsShell;
varying float vLsFur;
#endif
float lsH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float lsNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lsH(i), lsH(i + vec3(1,0,0)), f.x), mix(lsH(i + vec3(0,1,0)), lsH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(lsH(i + vec3(0,0,1)), lsH(i + vec3(1,0,1)), f.x), mix(lsH(i + vec3(0,1,1)), lsH(i + vec3(1,1,1)), f.x), f.y), f.z);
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

/** People, after the base normal: relief from the model's own rest shape. */
const FRAG_NORMAL = /* glsl */ `
{
  const float FREQ = 40.0;
  vec3 lp = vLsRest * uLsScale * FREQ;
  float h = lsNoise(lp) * 0.6 + lsNoise(lp * 2.7) * 0.4;
  lsRelief = h;
  // fade the relief out before it gets finer than a pixel, so far bodies stay clean instead of sparkling
  float px = length(fwidth(lp));
  float keep = 1.0 - smoothstep(0.35, 0.9, px);
  // height in metres: about a tenth of a pattern cell at full strength
  vec2 dh = vec2(dFdx(h), dFdy(h)) * (0.112 / FREQ) * keep;
  normal = lsPerturb(-vViewPosition, normal, dh, faceDirection);
}
`;

/** People, after the physical material is set up: per-colour tweaks (eyes, skin, cloth and metal). */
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
  /** People: model units to metres, and how readily plain greys read as metal (armour). */
  person?: { worldScale: number; metalLook: number };
  /** Creatures: what the body wears and what looks out of it. */
  skin?: CreatureSkin;
  /** Creatures: rebuilt model whose own shine is baked into a map. */
  baked?: boolean;
  /** Creatures: this is a layer of the coat, with hair this long (mesh units). */
  coat?: number;
}

let flat: THREE.DataTexture | null = null;
/** A normal map that changes nothing. */
function flatMap(): THREE.DataTexture {
  if (!flat) {
    flat = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
    flat.needsUpdate = true;
  }
  return flat;
}

/** Turn a model's standard material into its realistic living version (computers only). */
export function makeLivingMaterial(src: THREE.MeshStandardMaterial, opts: LivingOptions): THREE.MeshPhysicalMaterial {
  const f = FAMILIES[opts.family];
  const { skin, person } = opts;
  const hair = opts.coat !== undefined;
  const baked = !!opts.baked && !!src.roughnessMap && !hair;
  const mat = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(mat, src);
  mat.metalness = 0;
  // a baked roughness map already holds the surface's own shine
  mat.roughness = baked ? 1 : hair ? FAMILIES.fur.rough : f.rough;
  // a trace of sheen on everything and a flat map where a rebuilt model has none: that way all of them share one picture
  // program, and the graphics card need not build another in the middle of play when a new kind walks in
  mat.sheen = hair ? 0 : Math.max(0.001, f.sheen); // hair is drawn many times over: only what shows
  if (baked && !mat.normalMap) mat.normalMap = flatMap();
  mat.sheenRoughness = f.sheenRough;
  mat.sheenColor.setRGB(1, 1, 1);
  // a hair of clear coat keeps the coat path compiled so eyes can be glossy on any creature
  mat.clearcoat = hair ? 0 : Math.max(0.001, f.clearcoat);
  mat.clearcoatRoughness = f.clearcoatRough;
  mat.iridescence = hair ? 0 : f.iridescence;
  mat.iridescenceIOR = 1.6;
  mat.envMapIntensity = 1;
  mat.defines = { ...(mat.defines ?? {}), ALWAYS_SEEN: '' }; // see rendering/sightline.ts
  if (hair) {
    mat.defines.LS_SHELL = '';
    mat.side = THREE.FrontSide; // the far side of the coat, seen from within, would light up along the edges
  }
  const uniforms: Record<string, THREE.IUniform> = {
    uLsSss: { value: new THREE.Vector3(...f.sss) },
    uLsWrap: { value: f.wrap },
    uLsTrans: { value: f.trans },
    uLsFill: livingFillUniform,
    uLsFillColor: livingFillColor,
    uLsScale: { value: person?.worldScale ?? 1 },
    uLsMetalLook: { value: person?.metalLook ?? 0 },
    uLsDetail: { value: person ? 0 : 1 },
    uLsFurLen: { value: opts.coat ?? 0 },
  };
  if (skin) {
    Object.assign(uniforms, {
      uLsHide: hideTiles,
      uLsUnit: { value: skin.unit },
      uLsBaked: { value: baked ? 1 : 0 },
      uLsPlainRough: { value: PLAIN_ROUGH[opts.family] },
      uLsScaled: { value: skin.scaled ? 1 : 0 },
      uLsFold: { value: skin.fold },
      uLsMetal: { value: skin.metal ? 1 : 0 },
      uLsCoated: { value: skin.coated ? 1 : 0 },
      uLsEyeLive: { value: skin.eyeLive },
      uLsEyeLook: { value: skin.eyeLook },
      uLsIris: { value: skin.iris },
      uLsIrisInner: { value: skin.irisInner },
      uLsLid: { value: skin.lid },
      uLsSway: { value: skin.sway },
      uLsWind: { value: skin.wind },
      uLsTail: { value: skin.tail },
      uLsTailWave: { value: skin.tailWave },
      uLsGone: { get value() { return skin.gone[0]; } },
    });
  }
  mat.userData.living = uniforms;
  mat.defines = { ...mat.defines, WET_BODY: '' };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_DECL}${skin ? SKIN_VERT_DECL : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BODY}${skin ? SKIN_VERT_BODY : ''}`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${skin ? SKIN_SWAY : ''}`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>\n${VERT_NORMAL}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_COMMON}${skin ? SKIN_COMMON : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${skin ? SKIN_GONE : ''}${hair ? SKIN_COAT : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${skin ? SKIN_EMBER : ''}`)
      .replace('#include <normal_fragment_maps>', skin ? SKIN_NORMAL : `#include <normal_fragment_maps>\n${FRAG_NORMAL}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${hair ? SKIN_COAT_MATERIAL : skin ? SKIN_MATERIAL : FRAG_MATERIAL}`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${hair ? SKIN_COAT_LIGHT : FRAG_LIGHT}`)
      .replace('#include <lights_fragment_maps>', hair ? SKIN_COAT_SKY : '#include <lights_fragment_maps>')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${FRAG_FILL}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${hair ? SKIN_COAT_END : ''}`);
  };
  mat.customProgramCacheKey = () => `living-v5${skin ? (hair ? '-coat' : '-skin') : ''}`;
  return mat;
}
