import * as THREE from 'three';
import { GROUND_NOISE } from '../rendering/groundCover';
import { matterLight } from './realMatter';

/**
 * Realistic picture (computers only): fire, sparks, water, light and shock waves of the attacks. The
 * simple picture builds them from glowing balls, prisms and tubes; here the same particles are drawn on
 * cards: sparks are streaks along their flight, fire is torn flame, water is drops and spray, and a
 * shock wave runs over the ground as a thin broken front. One shader draws them all, so that nothing
 * has to be compiled in the middle of a fight.
 */
export const enum Energy {
  Spark = 0,
  Mote = 1,
  Flash = 2,
  Front = 3,
  Flame = 4,
  Drop = 5,
  Spray = 6,
  Column = 7,
  Stain = 8,
  Slash = 9,
  Halo = 10,
  Mark = 11,
}

/** Seconds of effect time, for the shaders. */
export const energyTime = { value: 0 };
/** Moves flames, smoke and light on; seconds of effect time. */
export const setEnergyClock = (t: number): void => void (energyTime.value = t);

/** One card for everything that faces the camera or lies on the ground. */
export const energyCard = ((): THREE.BufferGeometry => {
  const g = new THREE.PlaneGeometry(2, 2);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3.2);
  return g;
})();

export interface EnergyLook {
  kind: Energy;
  /** Half the width of the card at scale 1, in metres. */
  size: number;
  /** Brightness of the hottest part. */
  power?: number;
  /** Flight of the particle in metres per second; read live. */
  along?: THREE.Vector3;
  /** Adds light instead of covering what is behind. */
  light?: boolean;
  /** Metres the card is pulled towards the lens, so that grass or a slope does not cut it. */
  lift?: number;
  /** Colour to use instead of the particle's own. */
  tint?: number;
  /** Shape control, by kind: Spark = seconds of flight a streak covers, Front = how much light trails behind, Flame = how far it trails behind its flight, Mark = fill 0..1. */
  shape?: { value: number };
}

/** Where the corners of a card go. Also used, for many cards at once, by effectCards.ts. */
export const CARD_VERTEX = /* glsl */ `
vCard = uv * 2.0 - 1.0;
vSide = 1.0;
vec4 mvPosition;
if ( uKind == 3 || uKind == 8 || uKind == 11 ) {
  // lies where the mesh lies
  mvPosition = modelViewMatrix * vec4( position * uSize, 1.0 );
} else if ( uKind == 7 || uKind == 9 || uKind == 10 ) {
  // keeps the shape of its mesh
  mvPosition = modelViewMatrix * vec4( position, 1.0 );
  vec3 across = normalize( normalMatrix * normal );
  vSide = abs( dot( across, normalize( - mvPosition.xyz ) ) );
  vCard = uKind == 9 ? position.xy : uKind == 10 ? vec2( - mvPosition.z, uv.y ) : uv;
} else {
  float size = length( modelMatrix[0].xyz ) * uSize;
  mvPosition = viewMatrix * vec4( modelMatrix[3].xyz, 1.0 );
  vec3 flight = mat3( viewMatrix ) * uAlong;
  float pace = length( flight.xy );
  vec2 ahead = pace > 0.05 ? flight.xy / pace : vec2( 0.0, 1.0 );
  vec2 across = vec2( ahead.y, - ahead.x );
  if ( uKind == 0 ) {
    float reach = max( size, pace * uShape );
    mvPosition.xy += across * position.x * size + ahead * ( position.y - 0.85 ) * reach;
  } else if ( uKind == 5 ) {
    float reach = size * ( 1.0 + min( pace * 0.20, 3.6 ) );
    mvPosition.xy += across * position.x * size + ahead * position.y * reach;
  } else if ( uKind == 4 ) {
    // flames trail behind what flies, and lick upwards when it stands still
    vec2 up = normalize( ahead * min( pace * 0.35, 1.0 ) * - uShape + vec2( ( uSeed - 0.5 ) * 0.9 * ( 1.0 - uShape ), 0.55 ) );
    mvPosition.xy += vec2( up.y, - up.x ) * position.x * size + up * ( position.y * 1.35 + 0.35 ) * size;
  } else {
    mvPosition.xy += position.xy * size;
  }
}
gl_Position = projectionMatrix * mvPosition;
{
  // the pull changes what may hide the card, not where it is seen
  vec4 pulled = projectionMatrix * vec4( mvPosition.xy, min( mvPosition.z + uLift, - 0.05 ), 1.0 );
  gl_Position.z = pulled.z / pulled.w * gl_Position.w;
}`;

/** What is painted on it. */
export const CARD_FRAGMENT = /* glsl */ `
{
  vec3 tint = diffuseColor.rgb;
  float a = 0.0;
  vec3 c = tint;
  float r = length( vCard );
  float seed = uSeed;
  if ( uKind == 0 ) { // spark: white hot in the middle, its own colour at the rim
    float w = vCard.x * vCard.x, l = smoothstep( - 1.0, 0.75, vCard.y ) * smoothstep( 1.0, 0.86, vCard.y );
    float core = exp( - w * 26.0 ) * l, glow = exp( - w * 5.0 ) * l * l * 0.22 * smoothstep( 1.0, 0.6, abs( vCard.x ) );
    c = mix( tint, vec3( 1.0 ), core * core * 0.75 ) * uPower;
    a = core + glow;
  } else if ( uKind == 1 ) { // mote
    float core = exp( - r * r * 34.0 ), glow = exp( - r * r * 6.0 ) * 0.16 * smoothstep( 1.0, 0.7, r );
    c = mix( tint, vec3( 1.0 ), core * 0.7 ) * uPower;
    a = core + glow;
  } else if ( uKind == 2 ) { // flash: a hot heart and torn light around it
    float turn = atan( vCard.y, vCard.x );
    float torn = groundNoise( vec2( turn * 3.2 + seed, r * 2.0 - uTime * 3.0 + seed ) ) * 0.6 + groundNoise( vec2( turn * 9.0 - seed, r * 3.0 ) ) * 0.4;
    float heart = exp( - r * r * 15.0 ), rim = exp( - r * 3.6 ) * ( 0.25 + 1.1 * torn * torn ) * smoothstep( 1.0, 0.35, r );
    c = mix( tint, vec3( 1.0 ), saturate( heart * 1.2 ) ) * uPower;
    a = heart + rim * 0.75;
  } else if ( uKind == 3 ) { // the front of a shock wave, seen by the dust and light it carries
    float turn = atan( vCard.y, vCard.x );
    float rough = groundNoise( vec2( turn * 5.0 + seed, uTime * 2.0 ) ) - 0.5, fine = groundNoise( vec2( turn * 24.0 - seed, r * 9.0 - uTime * 4.0 ) );
    float f = r - 0.80 - rough * 0.045;
    float edge = f > 0.0 ? exp( - f * f * 2600.0 ) : exp( f * 26.0 );
    float trail = f > 0.0 ? 0.0 : exp( f * 5.0 ) * uShape * fine;
    c = mix( tint, vec3( 1.0 ), edge * edge * 0.35 ) * uPower;
    a = ( edge * ( 0.30 + 0.70 * fine ) + trail * 0.35 ) * smoothstep( 0.98, 0.88, r );
  } else if ( uKind == 4 ) { // flame
    vec2 p = vCard * vec2( 1.25, 0.95 ) + vec2( 0.0, 0.18 );
    float lift = uTime * 3.4 + seed * 9.0;
    vec2 q = p * 1.9 + vec2( seed * 13.0, - lift );
    float w = groundNoise( q ), n = groundNoise( q * 2.1 + w * 1.6 ) * 0.50 + groundNoise( q * 4.7 - w ) * 0.30 + groundNoise( q * vec2( 13.0, 8.0 ) + w * 3.0 ) * 0.14 + w * 0.30;
    float high = saturate( p.y * 0.5 + 0.5 );
    float body = 1.0 - length( vec2( p.x * ( 1.0 + high * 1.1 ), p.y < 0.0 ? p.y * 1.25 : p.y * 0.86 ) );
    float heat = saturate( body * 1.55 + ( n - 0.62 ) * ( 1.0 + 1.7 * high ) );
    heat *= smoothstep( 1.0, 0.8, r );
    // the colours of a wood fire, hotter where it is dense; thin at the rim, where the air shows through
    c = mix( vec3( 0.55, 0.030, 0.0 ), vec3( 0.95, 0.125, 0.004 ), smoothstep( 0.05, 0.35, heat ) );
    c = mix( c, vec3( 1.0, 0.25, 0.010 ), smoothstep( 0.38, 0.68, heat ) );
    c = mix( c, vec3( 1.25, 0.55, 0.055 ), smoothstep( 0.66, 1.0, heat ) ) * uPower;
    a = smoothstep( 0.03, 0.62, heat );
    a *= a * 0.45 + 0.55;
  } else if ( uKind == 5 ) { // a drop of water: clear in the middle, bright at the rim, sky on top
    float d = 1.0 - r;
    vec3 n = vec3( vCard, sqrt( max( 0.0, 1.0 - r * r ) ) );
    float rim = pow( 1.0 - n.z, 2.2 ), sky = smoothstep( - 0.2, 0.9, n.y );
    float glint = pow( max( 0.0, dot( n, normalize( vec3( - 0.35, 0.62, 0.70 ) ) ) ), 60.0 );
    float ripple = groundNoise( vCard * vec2( 3.0, 1.6 ) + seed * 11.0 );
    c = mix( tint * vec3( 0.30, 0.42, 0.50 ), vec3( 0.86, 0.95, 1.0 ), saturate( 0.18 + 0.7 * rim + 0.30 * sky + ( ripple - 0.5 ) * 0.9 ) ) * uMatter * 1.15 + glint * 3.0 * uMatter;
    a = smoothstep( 0.0, 0.22, d ) * saturate( 0.55 + 0.45 * rim + 0.25 * sky + glint );
  } else if ( uKind == 6 ) { // spray: a cloud of drops too small to tell apart
    float s = sin( seed * 6.283 ), k = cos( seed * 6.283 );
    vec2 p = mat2( k, - s, s, k ) * vCard + seed * 7.0;
    float n = groundNoise( p * 1.9 ) * 0.5 + groundNoise( p * 5.0 ) * 0.3 + groundNoise( p * 17.0 ) * 0.2;
    float body = smoothstep( 1.0, 0.1, r + ( n - 0.5 ) * 1.2 ) * smoothstep( 1.0, 0.75, r );
    c = mix( vec3( 0.84, 0.94, 1.0 ), tint, 0.24 ) * uMatter * ( 1.0 + 0.25 * vCard.y + 0.3 * ( n - 0.5 ) );
    a = body * 0.85;
  } else if ( uKind == 7 ) { // a column of light or water: streaks that race upwards, no hard walls
    float n = groundNoise( vec2( vCard.x * 26.0 + seed * 9.0, vCard.y * 3.0 - uTime * 7.0 ) ) * 0.6 + groundNoise( vec2( vCard.x * 70.0, vCard.y * 7.0 - uTime * 11.0 ) ) * 0.4;
    float wall = pow( vSide, 1.6 ), high = smoothstep( 1.0, 0.25, vCard.y + ( n - 0.5 ) * 0.5 ) * smoothstep( 0.0, 0.06, vCard.y );
    c = mix( tint, vec3( 1.0 ), n * n * 0.4 ) * uPower;
    a = wall * high * ( 0.25 + 1.1 * n * n );
  } else if ( uKind == 8 ) { // what stays on the ground: soaked, scorched or dusty
    float n = groundNoise( vCard * 2.3 + seed * 17.0 ) * 0.5 + groundNoise( vCard * 6.0 + seed ) * 0.3 + groundNoise( vCard * 19.0 ) * 0.2;
    a = smoothstep( 0.92, 0.35, r + ( n - 0.5 ) * 0.75 );
    c = tint * uMatter * ( 0.75 + 0.5 * n );
  } else if ( uKind == 9 ) { // a blade of air
    float turn = atan( vCard.y, vCard.x ) / 1.38, reach = length( vCard );
    float n = groundNoise( vec2( turn * 3.0 - uTime * 4.0, reach * 34.0 + seed * 9.0 ) );
    float tips = smoothstep( 1.0, 0.25, abs( turn ) );
    float edge = smoothstep( 0.40, 0.555, reach );
    c = mix( tint, vec3( 1.0 ), 0.55 ) * uPower;
    a = tips * tips * ( edge * edge * 0.85 + 0.12 ) * ( 0.25 + 0.95 * n );
  } else if ( uKind == 10 ) { // light around a bolt
    // none of it right in front of the lens, and no cut ends
    a = pow( vSide, 3.0 ) * smoothstep( 2.0, 6.0, vCard.x ) * smoothstep( 0.0, 0.10, vCard.y ) * smoothstep( 1.0, 0.86, vCard.y );
    c = tint * uPower;
  } else { // the marks that show who fights and where a blow will land
    float turn = atan( vCard.y, vCard.x ), wide = fwidth( r );
    float line = smoothstep( 0.020 + wide, 0.006, abs( r - 0.86 ) );
    float glow = exp( - abs( r - 0.86 ) * 22.0 ) * 0.30;
    float veil = r < 0.86 ? smoothstep( 0.25, 0.86, r ) * 0.10 : 0.0;
    float runes = 0.80 + 0.20 * sin( turn * 3.0 - uTime * 1.6 );
    float filled = uShape <= 0.0 ? 0.0 : smoothstep( uShape * 0.86 + 0.02, uShape * 0.86 - 0.03, r ) * ( 0.16 + 0.34 * smoothstep( uShape * 0.86 - 0.35, uShape * 0.86, r ) );
    c = tint * uPower;
    a = ( line * runes + glow + veil + filled ) * smoothstep( 1.0, 0.93, r );
  }
  diffuseColor.rgb = max( c, vec3( 0.0 ) );
  diffuseColor.a *= saturate( a );
  if ( diffuseColor.a < 0.003 ) discard;
  // fire hides part of what is behind it, or many flames would add up to plain white
  if ( uKind == 4 ) { diffuseColor.rgb *= diffuseColor.a; diffuseColor.a *= 0.84; }
}`;

/** Turns a plain see-through material into one of the kinds above. */
export function dressEnergy(mat: THREE.MeshBasicMaterial, look: EnergyLook): THREE.MeshBasicMaterial {
  const light = look.light ?? true;
  mat.transparent = true;
  mat.depthWrite = false;
  mat.blending = light ? THREE.AdditiveBlending : THREE.NormalBlending;
  if (look.kind === Energy.Flame) {
    mat.blending = THREE.CustomBlending;
    mat.blendSrc = THREE.OneFactor;
    mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  }
  mat.side = THREE.DoubleSide;
  mat.fog = false;
  const own = {
    uKind: { value: look.kind },
    uSize: { value: look.size },
    uPower: { value: look.power ?? 1 },
    uAlong: { value: look.along ?? new THREE.Vector3() },
    uLift: { value: look.lift ?? 0 },
    uShape: look.shape ?? { value: 0 },
    uSeed: { value: Math.random() },
    uTime: energyTime,
    uMatter: matterLight,
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform int uKind;\nuniform float uSize, uLift, uShape, uSeed;\nuniform vec3 uAlong;\nvarying vec2 vCard;\nvarying float vSide;'
      )
      .replace('#include <project_vertex>', CARD_VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform int uKind;\nuniform float uPower, uSeed, uTime, uShape;\nuniform vec3 uMatter;\nvarying vec2 vCard;\nvarying float vSide;\n${GROUND_NOISE}`
      )
      .replace('#include <color_fragment>', CARD_FRAGMENT);
  };
  mat.customProgramCacheKey = () => 'pv-energy-1';
  return mat;
}

/** Same as `dressEnergy`, for a new material. */
export const energyMaterial = (color: THREE.ColorRepresentation, look: EnergyLook, opacity = 1): THREE.MeshBasicMaterial => dressEnergy(new THREE.MeshBasicMaterial({ color, opacity }), look);

/** Colours that burn: red to orange, without the yellow of lightning or gold. */
export const isFire = (hex: number): boolean => {
  const r = hex >> 16, g = (hex >> 8) & 255, b = hex & 255;
  return r > 215 && b < 40 && g < 196 && hex !== 0xffb000;
};
/** Colours of water and wind: bluer than red. */
export const isWater = (hex: number): boolean => (hex & 255) > (hex >> 16) + 6 && (hex & 255) >= ((hex >> 8) & 255);

/** Colours of leaves and grass. */
export const isGreen = (hex: number): boolean => ((hex >> 8) & 255) > (hex >> 16) + 12 && ((hex >> 8) & 255) > (hex & 255) + 40;

/** What a particle of the simple picture becomes. Null = it stays as it is. */
export function energyFor(o: {
  shape: 'ball' | 'splinter' | 'ring' | 'streak' | 'column' | 'disc' | 'blade';
  color: number;
  additive: boolean;
  glow: number;
  scale: number;
  lifetime: number;
  gravity: number;
  /** Lies level, close to the ground. */
  grounded: boolean;
}): EnergyLook | null {
  const { color, scale } = o;
  const water = isWater(color);
  switch (o.shape) {
    case 'ball':
      if (o.additive) {
        if (isFire(color)) return { kind: Energy.Flame, size: 0.40, power: 0.95, shape: { value: scale > 3 ? 1 : 0.25 } };
        // short-lived large balls are the flash of a blow
        if (scale > 1.3 && o.lifetime < 0.3) return { kind: Energy.Flash, size: 0.62, power: 3.2 };
        if (water) return { kind: Energy.Spray, size: 0.42, light: false };
        return scale > 1.3 ? { kind: Energy.Flash, size: 0.45, power: 2.6 } : { kind: Energy.Mote, size: 0.22, power: 3.4 };
      }
      return o.glow > 0 ? { kind: Energy.Drop, size: 0.085, light: false } : null;
    case 'splinter':
      if (!o.additive) return null;
      if (isFire(color) && o.gravity < 0) return { kind: Energy.Flame, size: 0.30, power: 1.0, shape: { value: 0.2 } };
      if (water) return { kind: Energy.Drop, size: 0.055, light: false };
      return { kind: Energy.Spark, size: 0.034, power: 4.2, shape: { value: 0.034 } };
    case 'streak':
      return { kind: Energy.Spark, size: 0.032, power: 4.6, shape: { value: 0.045 } };
    case 'ring':
      // a ring of dust: the ground itself, not light
      if (!o.additive) return { kind: Energy.Front, size: 0.55 / 0.8, power: 0.5, light: false, lift: 0.3, shape: { value: 1.6 } };
      // the front stands at 0.80 of the card; the tube of the simple ring at 0.55 m
      return { kind: Energy.Front, size: 0.55 / 0.8, power: o.grounded ? 1.7 : 0.22, lift: o.grounded ? 0.3 : 0, shape: { value: o.grounded ? 0.55 : 0.15 } };
    case 'column':
      return { kind: Energy.Column, size: 1, power: 0.9 };
    case 'disc':
      // what is wet turns dark; what grows leaves crushed green behind
      return { kind: Energy.Stain, size: 1.15, light: false, lift: 0.12, tint: water ? 0x2c3338 : isGreen(color) ? 0x36401f : undefined };
    case 'blade':
      return { kind: Energy.Slash, size: 1, power: 1.3 };
  }
}
