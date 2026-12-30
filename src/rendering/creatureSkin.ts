import * as THREE from 'three';
import { fetchAgain } from '../assets/fetchAgain';
import { REALISTIC } from './quality';
import { GRASS_ALPHA } from './groundCover';

/**
 * Realistic picture (computers only): what creatures wear and what they look out of.
 *
 *  - Hide: folds and pebbles of soft skin, fine scales, coat streaks and stony grain come from four
 *    tiles laid on the body from three sides in its rest pose, so they need no unwrapping and move
 *    with it. Which one a spot wears is read from the shine the model was baked with.
 *  - Coat: thin layers above the skin keep only the spots where a hair stands (creatureDetail.ts).
 *  - Eyes: the models' eyes are plain balls with a painted bar. Here the ball gets eyelids in the
 *    colour of the skin round it, and in the gap between them a wet eye: a cornea with an iris behind
 *    it, a pupil that suits the animal and a white that darkens under the lids.
 */

// only the app build and the dev server carry the tiles: the one-file game stays its old size
const urls: Record<string, string> =
  import.meta.env.MODE === 'app' || import.meta.env.DEV
    ? (import.meta.glob('../assets/creatures/hd-*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>)
    : {};

/** One spot of flat, even hide: stands in until the tiles are here. */
const blank = new THREE.DataArrayTexture(new Uint8Array(16).fill(128), 1, 1, 4);
blank.needsUpdate = true;
export const hideTiles = { value: blank };
let loading: Promise<void> | null = null;

/** Loads the hide tiles (computers only). Never rejects: without them bodies stay smooth. */
export function loadCreatureHides(): Promise<void> {
  const url = REALISTIC ? Object.values(urls)[0] : undefined;
  if (!url) return Promise.resolve();
  loading ??= (async () => {
    const res = await fetchAgain(url);
    if (!res.ok) throw new Error(`creature hides: ${res.status}`);
    const bmp = await createImageBitmap(await res.blob());
    const size = bmp.width;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = bmp.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2D canvas unavailable');
    ctx.drawImage(bmp, 0, 0);
    bmp.close?.();
    const tex = new THREE.DataArrayTexture(new Uint8Array(ctx.getImageData(0, 0, size, canvas.height).data.buffer), size, size, canvas.height / size);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    hideTiles.value = tex;
  })().catch((err) => {
    console.warn('The creatures\' close-up skin could not load; keeping it smooth.', err);
  });
  return loading;
}

/** True once a coat of hair can be drawn. */
export const creatureHidesReady = (): boolean => hideTiles.value !== blank;

/** What one creature's material knows about its body (the arrays are shared by its materials). */
export interface CreatureSkin {
  /** Metres in one unit of the mesh's rest shape. */
  unit: number;
  /** How deep the folds of the hide are (1 = a toad's). */
  fold: number;
  scaled: boolean;
  /** Has parts of bare metal and painted tin. */
  metal?: boolean;
  coated: boolean;
  /** Eyelids open above and below (radians round the ball), gaze to the side and up. */
  eyeLive: Float32Array;
  /** Frown, pupil size, pupil shape (0 round, 1 upright slit, 2 lying bar), unused. */
  eyeLook: Float32Array;
  iris: THREE.Color;
  irisInner: THREE.Color;
  lid: THREE.Color;
  /** Hair: how far the tips lean (mesh units) and the time; the wind's push; and how far the body has gone to dust (0..1). */
  sway: Float32Array;
  wind: Float32Array;
  gone: Float32Array;
  /** Tails, capes and scarves without bones: where the end trails to (mesh units) and where they begin behind the
   *  body (rest units, 0 = none); then the side to side wave (mesh units) and its moment. */
  tail: Float32Array;
  tailWave: Float32Array;
}

export const SKIN_VERT_DECL = /* glsl */ `
attribute vec4 lsEye;
attribute float lsWear;
uniform vec4 uLsTail;
uniform vec4 uLsTailWave;
#ifdef LS_SHELL
uniform vec4 uLsSway;
uniform vec3 uLsWind;
#endif
varying vec4 vLsEye;
varying vec3 vLsRestN;
varying float vLsWear;
`;
export const SKIN_VERT_BODY = /* glsl */ `
vLsEye = lsEye;
vLsRestN = normal;
vLsWear = lsWear;
`;

/** After the skeleton: tails swing after the body, hair tips trail behind it and ripple in the wind. */
export const SKIN_SWAY = /* glsl */ `
if (uLsTail.w > 0.0) {
  // measured in lengths of its own start: twice as far back is well out on the tail
  float out_ = clamp(-position.z / uLsTail.w - 1.0, 0.0, 2.6);
  float bend = out_ * out_ / (0.8 + out_ * 0.7);
  transformed += (uLsTail.xyz + uLsTailWave.xyz * sin(uLsTailWave.w - out_ * 1.7)) * bend;
}
#ifdef LS_SHELL
{
  float give = lsFur * lsShell * lsShell;
  vec3 at = position * (0.075 / uLsFurLen);
  float wave = 0.5 + 0.5 * sin(dot(at, vec3(5.1, 7.3, 4.3)) - uLsSway.w * 3.4) * (0.6 + 0.4 * sin(dot(at, vec3(-13.0, 9.0, 11.0)) + uLsSway.w * 5.3));
  transformed += (uLsSway.xyz * (0.8 + 0.4 * wave) + uLsWind * wave * 1.6) * give;
}
#endif
`;

/** A beaten creature goes to dust: grain by grain, glowing where it lets go. */
export const SKIN_GONE = /* glsl */ `
float lsEmber = 0.0;
if (uLsGone > 0.0) {
  vec3 grain = vLsRest * uLsUnit;
  float edge = mix(0.16, 0.86, uLsGone); // where nearly all of the grain lies
  float left = lsNoise(grain * 9.0) * 0.6 + lsNoise(grain * 31.0) * 0.4 - edge;
  if (left < 0.0) discard;
  lsEmber = (1.0 - smoothstep(0.0, 0.09, left)) * smoothstep(0.0, 0.1, uLsGone);
}
`;
export const SKIN_EMBER = /* glsl */ `
totalEmissiveRadiance += lsEmber * lsEmber * mix(uLsIrisInner, vec3(1.0, 0.92, 0.8), 0.45) * 1.7;
`;

export const SKIN_COMMON = /* glsl */ `
uniform float uLsGone;
precision highp sampler2DArray;
varying vec4 vLsEye;
varying vec3 vLsRestN;
varying float vLsWear;
uniform sampler2DArray uLsHide;
uniform float uLsUnit;
uniform float uLsBaked;
uniform float uLsPlainRough;
uniform float uLsScaled;
uniform float uLsCoated;
uniform float uLsFold;
uniform float uLsMetal;
uniform vec4 uLsEyeLive;
uniform vec4 uLsEyeLook;
uniform vec3 uLsIris;
uniform vec3 uLsIrisInner;
uniform vec3 uLsLid;
float lsBall = 0.0;   // wet eye
float lsLid = 0.0;    // eyelid
float lsTooth = 0.0;  // teeth, tusks and claws
float lsCav = 1.0;    // 0 in the grooves of the hide, 1 on its ridges
float lsGrip = 0.0;   // how much hide there is here at all
float lsMetal = 0.0;  // bare metal: brass, copper, steel, iron
float lsEnamel = 0.0; // painted tin
float lsWool = 0.0;   // fur, feathers, velvet: what catches light with a soft bloom
float sq(float x) { return x * x; }

// one tile laid on from three sides: slope of the relief in rest space, and its height.
// Most spots face one side only: sides that would hardly show are not read at all
vec4 lsLaid(vec3 p, vec3 dx, vec3 dy, vec3 w, float tile) {
  vec4 sum = vec4(0.0);
  if (w.x > 0.0) { vec3 x = textureGrad(uLsHide, vec3(p.zy, tile), dx.zy, dy.zy).rgb; sum += w.x * vec4(0.0, x.g - 0.5, x.r - 0.5, x.b); }
  if (w.y > 0.0) { vec3 y = textureGrad(uLsHide, vec3(p.xz, tile), dx.xz, dy.xz).rgb; sum += w.y * vec4(y.r - 0.5, 0.0, y.g - 0.5, y.b); }
  if (w.z > 0.0) { vec3 z = textureGrad(uLsHide, vec3(p.xy, tile), dx.xy, dy.xy).rgb; sum += w.z * vec4(z.r - 0.5, z.g - 0.5, 0.0, z.b); }
  return sum;
}
`;

/** Replaces the normal map step: the eye, its lids, and the hide's own relief and colour. */
export const SKIN_NORMAL = /* glsl */ `
vec3 lsFlat = normal;
#include <normal_fragment_maps>
#ifdef LS_SHELL
{
  // hair that stands up behind the edge of the body still shows its near side: no sparks there
  vec3 V = normalize(vViewPosition);
  normal = normalize(normal + V * max(0.0, 0.35 - dot(normal, V)));
}
#else
{
  // the baked shine, or what the paint is made of, or simply the kind of animal
  if (vLsWear > 0.0) roughnessFactor = vLsWear;
  float rr = vLsWear > 0.0 ? vLsWear : mix(uLsPlainRough, roughnessFactor, uLsBaked);
  vec3 m = vLsRest * uLsUnit;
  vec3 mx = dFdx(m);
  vec3 my = dFdy(m);
  vec3 seen = -vViewPosition;
  vec2 lift = vec2(0.0);   // relief worked out here, as height change per pixel (metres)
  float R = length(vLsEye.xyz);
  if (R > 1e-4) {
    vec3 e = vLsEye.xyz / R;
    // ---- lids: two folds of skin that turn about the corners of the eye
    float gap = sqrt(max(0.0, 1.0 - sq(e.x / 0.92)));
    float inner = 0.5 - 0.5 * vLsEye.w * e.x / 0.92;
    float low = -uLsEyeLive.y * gap;
    float top = max(low, (uLsEyeLive.x - uLsEyeLook.x * inner) * gap);
    float turn = atan(e.y, e.z);
    float d = min(top - turn, turn - low);
    float aa = fwidth(d) + 1e-4;
    lsBall = smoothstep(-aa, aa, d);
    lsLid = 1.0 - lsBall;
    float out_ = max(0.0, -d);
    // a rolled rim and two creases: slope across the lid, worked out so it stays smooth from pixel to pixel
    float rim = (out_ - 0.09) / 0.085, fold = (out_ - 0.30) / 0.06, fold2 = (out_ - 0.48) / 0.05;
    float steep = -2.0 * rim * exp(-rim * rim) * 0.055 / 0.085 + 2.0 * fold * exp(-fold * fold) * 0.03 / 0.06 + 2.0 * fold2 * exp(-fold2 * fold2) * 0.016 / 0.05;
    lift = -vec2(dFdx(d), dFdy(d)) * steep * R * uLsUnit * lsLid;
    // ---- the eye behind the cornea: where does this line of sight meet the iris?
    vec3 ex = dFdx(vLsEye.xyz);
    vec3 vx = dFdx(seen);
    vec3 t = normalize(ex - e * dot(e, ex));
    vec3 T = normalize(vx - lsFlat * dot(lsFlat, vx));
    vec3 V = normalize(vViewPosition);
    vec3 look = t * dot(V, T) + cross(e, t) * dot(V, cross(lsFlat, T)) + e * dot(V, lsFlat);
    vec3 gz = normalize(vec3(uLsEyeLive.z, uLsEyeLive.w, 1.0));
    vec3 gx = normalize(vec3(gz.z, 0.0, -gz.x));
    vec3 gy = cross(gz, gx);
    vec3 g = vec3(dot(e, gx), dot(e, gy), dot(e, gz));
    vec3 ray = refract(-vec3(dot(look, gx), dot(look, gy), dot(look, gz)), g, 0.75);
    float down = max(0.0, g.z - 0.72) / max(0.3, -ray.z);
    vec2 q = (g + ray * down).xy;
    float r = length(q);
    const float IRIS = 0.64;
    float k = r / IRIS;
    vec2 dir = q / max(r, 1e-4);
    float f1 = lsNoise(vec3(dir * 7.0, k * 2.2));
    float f2 = lsNoise(vec3(dir * 23.0, k * 3.5 + 9.0));
    vec3 iris = mix(uLsIrisInner, uLsIris, smoothstep(0.3, 0.8, k + (f1 - 0.5) * 0.45));
    iris *= 0.45 + 1.1 * f2 * (0.55 + 0.9 * f1);
    iris *= 1.0 - 0.9 * smoothstep(0.78, 1.0, k);
    // light coming in from above gathers in the lower half
    iris *= mix(0.5, 1.7, 1.0 - smoothstep(-0.75, 0.55, q.y / IRIS));
    vec2 hole = uLsEyeLook.z < 0.5 ? vec2(uLsEyeLook.y) : uLsEyeLook.z < 1.5 ? vec2(uLsEyeLook.y * 0.42, 0.86) : vec2(0.8, uLsEyeLook.y * 0.6);
    float pupil = length(q / (IRIS * hole));
    float edge = fwidth(pupil) + 0.05;
    iris *= smoothstep(1.0 - edge, 1.0 + edge, pupil);
    float vein = smoothstep(0.86, 1.0, 1.0 - abs(2.0 * lsNoise(vec3(q * 7.0, 3.0) + lsNoise(vec3(q * 5.0, 8.0)) * 1.4) - 1.0));
    vec3 white = mix(vec3(0.50, 0.43, 0.34), vec3(0.36, 0.09, 0.06), vein * 0.45) * mix(1.0, 0.45, smoothstep(0.55, 0.95, abs(e.x)));
    vec3 eye = mix(white, iris, 1.0 - smoothstep(IRIS - 0.02, IRIS + 0.035, r));
    eye *= mix(0.2, 1.0, smoothstep(-0.02, 0.38, top - turn)) * mix(0.55, 1.0, smoothstep(0.0, 0.16, turn - low));
    vec3 skin = uLsLid * mix(0.28, 1.0, smoothstep(0.0, 0.07, out_)) * (1.0 - 0.3 * exp(-sq((out_ - 0.30) / 0.06)));
    diffuseColor.rgb = mix(skin, eye, lsBall);
    normal = lsFlat;
    rr = 0.5;
  } else {
    lsTooth = 1.0 - smoothstep(0.08, 0.115, rr);
  }
  // ---- what is this spot made of?
  float soft = smoothstep(0.40, 0.47, rr) * (1.0 - smoothstep(0.575, 0.6, rr));
  float horn = smoothstep(0.34, 0.36, rr) * (1.0 - smoothstep(0.40, 0.47, rr));
  if (uLsMetal > 0.5 && R <= 1e-4) {   // machines: the shine tells bare metal from paint, and neither has a hide
    lsMetal = smoothstep(0.135, 0.15, rr) * (1.0 - smoothstep(0.32, 0.335, rr));
    lsEnamel = smoothstep(0.335, 0.345, rr) * (1.0 - smoothstep(0.42, 0.44, rr));
    horn *= 1.0 - lsEnamel;
  }
  float hard = smoothstep(0.575, 0.6, rr) * (1.0 - smoothstep(0.67, 0.7, rr));
  float down_ = smoothstep(0.67, 0.7, rr) * (1.0 - smoothstep(0.855, 0.875, rr));
  float rock = smoothstep(0.855, 0.875, rr);
  float coat = down_ * uLsCoated;
  float cap = down_ - coat;
  vec3 w = vLsRestN * vLsRestN;
  w = max(w * w - 0.03, 0.0);
  w /= w.x + w.y + w.z;
  float isSkin = step(0.5, soft + cap);
  float scaly = isSkin * uLsScaled * (1.0 - step(1e-4, R));
  float grip = (soft + cap * 0.55 + horn * 0.3 + hard * 0.6 + rock * 0.85) * (1.0 - lsBall);
  float tile = coat > 0.5 ? 2.0 : isSkin > 0.5 ? (scaly > 0.5 ? 1.0 : 0.0) : 3.0;
  // tiles a metre, and how steep the relief is
  float often = tile > 2.5 ? 2.0 : scaly > 0.5 ? 3.6 : 2.0;
  vec4 a = lsLaid(m * often, mx * often, my * often, w, tile);
  often *= 3.3;
  // the finer copy only counts where it is large enough to see
  vec4 b = a;
  if (grip > 0.05 && length(mx) * often < 0.05) b = lsLaid(m * often + 0.37, mx * often, my * often, w, tile);
  if (coat < 0.5) {
    vec3 slope = (a.xyz * (scaly > 0.5 ? 1.1 : tile > 2.5 ? 2.4 : 2.1) + b.xyz * 0.8) * grip * uLsFold;
    lift += vec2(dot(slope, mx), dot(slope, my));
    lsCav = mix(1.0, smoothstep(0.05, 0.75, a.w * 0.72 + b.w * 0.28), grip);
  } else {
    lsCav = mix(1.0, 0.45 + 0.75 * a.w, coat);
  }
  lsGrip = grip;
  lsWool = coat + cap;
  // the baked relief of soft skin and coats is a coarse pattern: the hide takes its place
  float keep = mix(1.0, mix(0.1, 0.85, uLsScaled), soft + cap);
  keep = mix(keep, 0.12, coat);
  keep = mix(keep, 0.3, horn);
  if (R <= 1e-4) normal = normalize(mix(lsFlat, normal, keep));
  normal = lsPerturb(seen, normal, lift, faceDirection);
  // ---- colour: no animal is one flat paint. Broad patches, a darker back, freckles, deep grooves
  float body = (1.0 - lsBall) * (1.0 - lsTooth) * (1.0 - 0.75 * lsEnamel) * smoothstep(0.34, 0.4, rr);
  float broad = lsNoise(m * 3.1 + 3.1);
  float back = smoothstep(-0.35, 0.9, vLsRestN.y - vLsRestN.z * 0.35);
  float fleck = smoothstep(0.62, 0.78, lsNoise(m * 13.0) * 0.8 + broad * 0.2);
  vec3 tint = mix(vec3(0.76, 0.80, 0.88), vec3(1.17, 1.08, 0.96), broad) * mix(1.08, 0.80, back);
  tint *= 1.0 - 0.32 * fleck * (0.35 + 0.65 * back) * (soft + cap + coat * 0.5);
  diffuseColor.rgb *= mix(vec3(1.0), tint, body);
  diffuseColor.rgb *= mix(1.0, mix(0.5, 1.22, lsCav), max(grip * 0.8, coat));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), 0.1 * body);
  // teeth and claws: old ivory with a grain, darker where they were chewed on
  if (lsTooth > 0.0) {
    float grain = lsNoise(m * vec3(60.0, 9.0, 60.0)) * 0.6 + lsNoise(m * 21.0) * 0.4;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.9, 0.66) * (0.6 + 0.6 * grain), lsTooth);
  }
}
#endif
`;

/** After the physical material is set up: how each part shines. */
export const SKIN_MATERIAL = /* glsl */ `
#ifndef LS_SHELL
{
  float dark = 1.0 - smoothstep(0.012, 0.04, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
  // grooves are dull, ridges are polished by use
  material.roughness = clamp(material.roughness + (0.62 - lsCav) * 0.38 * lsGrip, 0.04, 1.0);
  material.roughness = mix(material.roughness, 0.36, lsTooth);
  material.roughness = mix(material.roughness, 0.55, lsLid);
  material.roughness = mix(material.roughness, 0.22, lsBall);
  material.specularF90 *= mix(1.0, 0.35 + 0.65 * lsCav, lsGrip);
  material.specularColor *= mix(1.0, 0.35 + 0.65 * lsCav, lsGrip) * mix(1.0, 0.45, lsLid);
  material.specularF90 *= mix(1.0, 0.3, lsLid);
  // metal has no colour under its skin: it colours what it mirrors, and handling leaves it a little uneven
  material.diffuseColor *= 1.0 - 0.72 * lsMetal;
  material.specularColor = mix(material.specularColor, min(diffuseColor.rgb * 1.25 + 0.04, 1.0), lsMetal);
  material.roughness = mix(material.roughness, clamp(material.roughness + (lsNoise(vLsRest * uLsUnit * 7.0) - 0.4) * 0.28, 0.10, 0.6), lsMetal);
  #ifdef USE_CLEARCOAT
  // what is wet on a body follows its relief; the eye's own film is smooth and always there
  material.clearcoat = mix(max(min(material.clearcoat, mix(1.0, 0.5, lsGrip)) * mix(1.0, lsCav, lsGrip), max(dark * 0.3, lsTooth * 0.3) * (1.0 - lsGrip)), 1.0, lsBall);
  material.clearcoat = mix(max(material.clearcoat, lsEnamel * 0.85), 0.05, lsLid);
  material.clearcoatRoughness = mix(mix(max(material.clearcoatRoughness, 0.24), 0.13, lsEnamel), 0.03, lsBall);
  clearcoatNormal = normalize(mix(normal, clearcoatNormal, lsBall));
  #endif
  #ifdef USE_SHEEN
  material.sheenColor = mix(vec3(0.12), material.diffuseColor * 0.8, lsWool) * lsCav * (1.0 - max(lsBall, lsTooth));
  #endif
  lsGloss = max(lsBall, lsTooth * 0.5);
}
#endif
`;

/** Coat layers: hair does not mirror the sky at its edges. */
export const SKIN_COAT_MATERIAL = /* glsl */ `
material.specularF90 = 0.2;
material.specularColor *= 0.5;
`;
/** Coat layers: soft light only, wrapped round the body and shining through at its edges. A dozen layers lie on each other here. */
export const SKIN_COAT_LIGHT = /* glsl */ `
void RE_Direct_Coat( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  float lit = max( 0.0, ( dot( geometryNormal, directLight.direction ) + 0.35 ) / 1.35 );
  float back = pow( saturate( dot( geometryViewDir, -normalize( directLight.direction + geometryNormal * 0.45 ) ) ), 3.0 ) * uLsTrans;
  reflectedLight.directDiffuse += directLight.color * material.diffuseColor * ( lit + back ) * RECIPROCAL_PI;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Coat
`;
/** Coat layers: the sky's light, without its mirror image. */
export const SKIN_COAT_SKY = /* glsl */ `
#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
iblIrradiance += getIBLIrradiance( geometryNormal );
#endif
`;

/** Coat layers: single hairs would catch the contact shadows as black specks (see postfx.ts). */
export const SKIN_COAT_END = `gl_FragColor.a = ${GRASS_ALPHA};`;

/** Coat layers: keep only the spots where a hair stands at this height. */
export const SKIN_COAT = /* glsl */ `
vec3 lsCoatM = vLsRest * uLsUnit;
{
  const vec2 LAID = vec2(1.15, 0.45);
  vec3 sp = lsCoatM * 2.9;
  vec3 dx = dFdx(sp);
  vec3 dy = dFdy(sp);
  vec3 n = abs(vLsRestN);
  bool sx = n.x > n.y && n.x > n.z;
  bool sy = !sx && n.y > n.z;
  vec2 uv = sx ? sp.zy : sy ? sp.xz : sp.xy;
  vec2 ux = sx ? dx.zy : sy ? dx.xz : dx.xy;
  vec2 uy = sx ? dy.zy : sy ? dy.xz : dy.xy;
  vec3 hair = textureGrad(uLsHide, vec3(uv * LAID, 2.0), ux * LAID, uy * LAID).rgb;
  // the longest hair this spot could have: most of the outer layers end here
  if (vLsFur < 0.1 || vLsShell > (0.55 + 0.53 * hair.g) * vLsFur) discard;
  // locks inside the tufts; hair lies along the body, so both are longer than they are wide
  vec3 lock = textureGrad(uLsHide, vec3(uv * LAID * 2.7 + 0.31, 2.0), ux * LAID * 2.7, uy * LAID * 2.7).rgb;
  float tuft = hair.g * 0.55 + lock.g * 0.45;
  // hairs a pixel: far away single hairs give way to whole locks, so nothing shimmers
  float many = smoothstep(0.35, 1.1, max(length(ux), length(uy)) * 112.0);
  float len = mix(hair.r * (0.55 + 0.6 * tuft), 0.12 + 0.95 * tuft, many) * vLsFur;
  if (vLsShell > len) discard;
  float up = vLsShell / max(len, 0.05);
  float broad = lsNoise(lsCoatM * 3.1 + 3.1);
  float back = smoothstep(-0.35, 0.9, vLsRestN.y - vLsRestN.z * 0.35);
  // seen edge on, light comes through the thin outer hair
  float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
  diffuseColor.rgb *= mix(vec3(0.78, 0.82, 0.88), vec3(1.16, 1.08, 0.97), broad) * mix(1.08, 0.82, back);
  // roots in the shade of the coat, tips catching the light, every hair a shade of its own
  diffuseColor.rgb *= mix(0.42, 1.5, max(up, rim * rim * 0.8) * (0.3 + 0.7 * tuft)) * (0.80 + 0.40 * lock.b);
}
`;
