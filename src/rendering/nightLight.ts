import * as THREE from 'three';
import { castLampShadows, LAMP_SHADE_GLSL, lampShade, type FightLight, type StandingLamp } from './lampShadow';
import { brightness, fallAt, NEAR, unblocked, wallsNear, type NightLamp, type Wall } from './nightLamps';

/**
 * Computers: every lantern, window, brazier, crystal and stream of lava lights what stands round it, all at
 * once and for the price of about one lamp.
 *
 * Lamps do not move, so what they throw on the world is worked out once, seen from above: one picture says how
 * much light of which colour arrives at each spot (walls already cast their shadows in it), a second one from
 * where it comes and how high the lamp hangs. The rule that reads them sits in three's own shader pieces, so
 * ground, walls, grass, people and creatures all follow it, each with its own way of catching light.
 * Bodies that move are not in the pictures; lampShadow.ts adds their shadows.
 */
export type { NightLamp } from './nightLamps';
/** Metres to one cell of the pictures. */
const CELL = 0.4;
const COLUMNS = 512;
/** The valley in the first rows, then the island, the desert, the Coral Isles, the jungle, the vale, the volcano, the hollow, the castles, the park, the library and the dale. */
const ROWS = { valley: 520, isle: 248, desert: 296, isles: 396, jungle: 420, vale: 440, volcano: 440, hollow: 440, castles: 440, park: 440, library: 520, dale: 520 };
export type NightArea = keyof typeof ROWS;
const FROM = { valley: 0, isle: ROWS.valley, desert: ROWS.valley + ROWS.isle, isles: ROWS.valley + ROWS.isle + ROWS.desert, jungle: ROWS.valley + ROWS.isle + ROWS.desert + ROWS.isles, vale: ROWS.valley + ROWS.isle + ROWS.desert + ROWS.isles + ROWS.jungle, volcano: ROWS.valley + ROWS.isle + ROWS.desert + ROWS.isles + ROWS.jungle + ROWS.vale, hollow: ROWS.valley + ROWS.isle + ROWS.desert + ROWS.isles + ROWS.jungle + ROWS.vale + ROWS.volcano, castles: ROWS.valley + ROWS.isle + ROWS.desert + ROWS.isles + ROWS.jungle + ROWS.vale + ROWS.volcano + ROWS.hollow, park: ROWS.valley + ROWS.isle + ROWS.desert + ROWS.isles + ROWS.jungle + ROWS.vale + ROWS.volcano + ROWS.hollow + ROWS.castles, library: ROWS.valley + ROWS.isle + ROWS.desert + ROWS.isles + ROWS.jungle + ROWS.vale + ROWS.volcano + ROWS.hollow + ROWS.castles + ROWS.park, dale: ROWS.valley + ROWS.isle + ROWS.desert + ROWS.isles + ROWS.jungle + ROWS.vale + ROWS.volcano + ROWS.hollow + ROWS.castles + ROWS.park + ROWS.library };
const HEIGHT = ROWS.valley + ROWS.isle + ROWS.desert + ROWS.isles + ROWS.jungle + ROWS.vale + ROWS.volcano + ROWS.hollow + ROWS.castles + ROWS.park + ROWS.library + ROWS.dale;
const picture = (): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Uint16Array(COLUMNS * HEIGHT * 4), COLUMNS, HEIGHT, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
};

let sum: THREE.DataTexture | null = null;
let way: THREE.DataTexture | null = null;
// plain objects on purpose: three copies vectors for each material, but passes plain objects on as they are
const now = { x: 0, y: 0, z: 0, w: 0 };
const area = { x: 0, y: 0, z: 1, w: 1 };
const places: Partial<Record<NightArea, { x: number; y: number; lamps: StandingLamp[] }>> = {};
let here: StandingLamp[] = [];

/** Before the first material is built. */
export function installNightLight(): void {
  sum = picture();
  way = picture();
  const lib = THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, { value: unknown }> }>;
  for (const kind of ['physical', 'standard', 'lambert', 'phong']) Object.assign(lib[kind].uniforms, { uNight: { value: now }, uNightArea: { value: area }, uNightMaps: { value: [sum, way, lampShade.picture] }, uLampShade: { value: lampShade.slots } });
  THREE.ShaderChunk.lights_pars_begin += /* glsl */ `
#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
  #define NIGHT_LIGHT
  uniform vec4 uNight;
  uniform vec4 uNightArea;
  uniform sampler2D uNightMaps[ 3 ];
${LAMP_SHADE_GLSL}#endif
`;
  THREE.ShaderChunk.lights_fragment_begin = oneLightLoop(THREE.ShaderChunk.lights_fragment_begin);
}

/**
 * three writes the whole rule of how light meets a surface into the program once for every lamp, and the night light
 * would be one more: seven times in all, in every one of the game's programs, and Windows needs seconds for each.
 * Here it stands there once, in one loop over lamps, sun, sky and night light. Everything that has to look at a
 * picture with soft edges (the sun's shadow) is worked out before the loop.
 */
function oneLightLoop(rules: string): string {
  const cut = (from: string, to: string): [string, string, string] => {
    const a = rules.indexOf(from), b = rules.indexOf(to, a);
    if (a < 0 || b < 0) throw new Error('three.js changed: the light rules have to be looked at again');
    return [rules.slice(0, a), rules.slice(a, b), rules.slice(b)];
  };
  const [head, , middle] = cut('#if ( NUM_POINT_LIGHTS > 0 )', '#if ( NUM_SPOT_LIGHTS > 0 )');
  rules = middle;
  const [spots, , rest] = cut('#if ( NUM_DIR_LIGHTS > 0 )', '#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  return head + spots + LIGHT_LOOP + rest;
}

const LIGHT_LOOP = /* glsl */ `
#if defined( RE_Direct )
  float sunPast = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    if ( receiveShadow ) sunPast = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
  #endif
  // before the lights
  int lightCount = NUM_POINT_LIGHTS + NUM_DIR_LIGHTS;
  #ifdef NIGHT_LIGHT
  mat3 nightTurn = mat3( viewMatrix );
  vec3 nightAt = cameraPosition + geometryPosition * nightTurn, nightOut = geometryNormal * nightTurn, nightFalls = vec3( 0.0 ), nightTo = vec3( 0.0, 1.0, 0.0 );
  float nightTotal = 0.0, nightOpen = 1.0, nightSided = 0.0, fightLit = 1.0;
  if ( uNight.x > 0.0 ) {
    vec2 nightCell = ( nightAt.xz + nightOut.xz * 0.35 - uNightArea.xy ) * uNightArea.zw;
    vec4 nightSum = textureLod( uNightMaps[ 0 ], nightCell, 0.0 );
    if ( nightSum.r + nightSum.b > 0.002 && nightCell.x > 0.0 && nightCell.x < 1.0 ) {
      vec4 nightWay = textureLod( uNightMaps[ 1 ], nightCell, 0.0 );
      float rise = nightWay.z - nightAt.y;
      vec2 lampAt = nightAt.xz + nightWay.xy;
      float fire = sin( uNight.y * 9.0 + lampAt.x * 1.7 ) * sin( uNight.y * 5.3 + lampAt.y * 1.3 ) + 0.5 * sin( uNight.y * 23.0 + lampAt.x + lampAt.y );
      nightFalls = nightSum.rgb * uNight.x * ( 1.0 + 0.16 * nightSum.a * fire ) * ( nightWay.w + ${NEAR.toFixed(1)} ) / ( nightWay.w + rise * rise + ${NEAR.toFixed(1)} );
      // 1 = all from one side, 0 = from all round
      nightSided = clamp( length( nightWay.xy ) / sqrt( nightWay.w + 0.01 ), 0.0, 1.0 );
      nightTo = normalize( ( viewMatrix * vec4( nightWay.x, rise + 0.05, nightWay.y, 0.0 ) ).xyz );
      nightTotal = dot( nightSum.rgb, vec3( 0.3, 0.6, 0.1 ) );
      lightCount ++;
    }
  }
  // the light over a fight is one of three's own; fightLit = how much of it gets past the bodies
  vec2 past = pastBodies( uNightMaps[ 2 ], nightAt, nightTotal, nightTotal > 0.0 ? int( uNight.z ) : 0, int( uNight.w ) );
  #endif
  int firstLight = 0;
  #if NUM_POINT_LIGHTS > 0
  // three's own lamps burn in a fight only
  vec3 burning = vec3( 0.0 );
  for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) burning += pointLights[ i ].color;
  if ( burning == vec3( 0.0 ) ) firstLight = NUM_POINT_LIGHTS;
  #endif
  #if defined( NIGHT_LIGHT ) && defined( STANDARD )
  float ownRough = material.roughness;
  #endif
  for ( int lightNo = firstLight; lightNo < lightCount; lightNo ++ ) {
    #if NUM_POINT_LIGHTS > 0
    if ( lightNo < NUM_POINT_LIGHTS ) {
      PointLight pointLight = pointLights[ lightNo ];
      getPointLightInfo( pointLight, geometryPosition, directLight );
      #ifdef NIGHT_LIGHT
      if ( uNight.w > 0.0 && directLight.visible && isFightLight( cameraPosition + pointLight.position * nightTurn ) ) {
        directLight.color *= past.y;
        fightLit = past.y;
      }
      #endif
    } else
    #endif
    #if NUM_DIR_LIGHTS > 0
    if ( lightNo < NUM_POINT_LIGHTS + NUM_DIR_LIGHTS ) {
      DirectionalLight directionalLight = directionalLights[ lightNo - NUM_POINT_LIGHTS ];
      getDirectionalLightInfo( directionalLight, directLight );
      if ( lightNo == NUM_POINT_LIGHTS ) directLight.color *= sunPast;
    } else
    #endif
    {
      #ifdef NIGHT_LIGHT
      // many lamps round an arena would wash the shadows of the fighters off the ground
      nightOpen = past.x * mix( 1.0, fightLit, 0.6 * max( nightOut.y, 0.0 ) );
      directLight.direction = nightTo;
      directLight.color = nightFalls * mix( 0.6, 1.0, nightSided ) * nightOpen;
      directLight.visible = true;
      #ifdef STANDARD
      // a ring of lamps has no middle lamp: light from all round leaves no sharp spot on a polished floor
      material.roughness = mix( max( ownRough, 0.9 ), ownRough, nightSided );
      #endif
      #endif
    }
    // a light that brings nothing to this point (too far, switched off, in full shadow) is not worked out
    if ( directLight.color.r + directLight.color.g + directLight.color.b > 0.0 ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
  #ifdef NIGHT_LIGHT
  #ifdef STANDARD
  material.roughness = ownRough;
  #endif
  // what the lit surroundings throw back
  reflectedLight.indirectDiffuse += nightFalls * ( 0.45 + 0.55 * nightOpen ) * ( 0.16 + 0.24 * ( 1.0 - nightSided ) ) * BRDF_Lambert( material.diffuseColor );
  #endif
#endif

`;

/** For drops and flakes in the air: `lampGlow( place )` = the light of the lamps that arrives there. */
export const LAMP_GLOW_GLSL = /* glsl */ `
  uniform vec4 uNight;
  uniform vec4 uNightArea;
  uniform sampler2D uNightMaps[ 2 ];
  vec3 lampGlow( vec3 at ) {
    vec2 cell = ( at.xz - uNightArea.xy ) * uNightArea.zw;
    if ( uNight.x <= 0.0 || cell.x < 0.0 || cell.x > 1.0 || cell.y < 0.0 || cell.y > 1.0 ) return vec3( 0.0 );
    vec4 way = texture2D( uNightMaps[ 1 ], cell );
    float rise = way.z - at.y;
    return texture2D( uNightMaps[ 0 ], cell ).rgb * uNight.x * ( way.w + ${NEAR.toFixed(1)} ) / ( way.w + rise * rise + ${NEAR.toFixed(1)} );
  }
`;
export const lampGlowUniforms = (): Record<string, THREE.IUniform> => ({ uNight: { value: now }, uNightArea: { value: area }, uNightMaps: { value: [sum, way] } });

/** Works out the light of all lamps of an area. Costs about a tenth of a second; call it once. */
export function bakeNightLight(place: NightArea, lamps: readonly NightLamp[], walls: readonly Wall[]): void {
  if (!sum || !way || !lamps.length) return;
  const rows = ROWS[place], from = FROM[place];
  const box = new THREE.Box2();
  for (const l of lamps) box.expandByPoint(new THREE.Vector2(l.x, l.z));
  const x0 = (box.min.x + box.max.x) / 2 - (COLUMNS * CELL) / 2, z0 = (box.min.y + box.max.y) / 2 - (rows * CELL) / 2;
  const E = new Float32Array(COLUMNS * rows * 4), W = new Float32Array(COLUMNS * rows * 5);
  const standing: StandingLamp[] = [];
  for (const l of lamps) {
    const r = l.reach, bright = brightness(l.light), close = wallsNear(l, walls);
    standing.push({ lamp: l, bright, walls: close });
    const c0 = Math.max(0, Math.floor((l.x - r - x0) / CELL)), c1 = Math.min(COLUMNS - 1, Math.ceil((l.x + r - x0) / CELL));
    const r0 = Math.max(1, Math.floor((l.z - r - z0) / CELL)), r1 = Math.min(rows - 2, Math.ceil((l.z + r - z0) / CELL));
    for (let j = r0; j <= r1; j++)
      for (let i = c0; i <= c1; i++) {
        const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL, dx = l.x - x, dz = l.z - z, d2 = dx * dx + dz * dz;
        const e = fallAt(l, x, z);
        if (e <= 0) continue;
        const k = (j * COLUMNS + i), w = e * bright;
        // from where: walls are left out here, or the edge of a shadow would mix with "nowhere"
        W[k * 5] += w * dx; W[k * 5 + 1] += w * dz; W[k * 5 + 2] += w * l.y; W[k * 5 + 3] += w * d2; W[k * 5 + 4] += w;
        const seen = e * unblocked(l.x, l.z, x, z, close);
        E[k * 4] += seen * l.light[0]; E[k * 4 + 1] += seen * l.light[1]; E[k * 4 + 2] += seen * l.light[2]; E[k * 4 + 3] += w * (l.flicker ?? 0);
      }
  }
  const half = THREE.DataUtils.toHalfFloat, a = sum.image.data as unknown as Uint16Array, b = way.image.data as unknown as Uint16Array;
  for (let k = 0; k < COLUMNS * rows; k++) {
    const o = (from * COLUMNS + k) * 4, w = W[k * 5 + 4];
    for (let c = 0; c < 3; c++) a[o + c] = half(Math.min(1000, E[k * 4 + c]));
    a[o + 3] = half(w > 0 ? E[k * 4 + 3] / w : 0);
    for (let c = 0; c < 4; c++) b[o + c] = half(w > 0 ? W[k * 5 + c] / w : 0);
  }
  sum.needsUpdate = way.needsUpdate = true;
  places[place] = { x: x0, y: z0 - from * CELL, lamps: standing };
  showNightLight(place);
}

/** Which area the player is in. */
export function showNightLight(place: NightArea): void {
  const p = places[place];
  if (!p) return;
  here = p.lamps;
  area.x = p.x;
  area.y = p.y;
  area.z = 1 / (COLUMNS * CELL);
  area.w = 1 / (HEIGHT * CELL);
}

/** Every frame: how lit the lamps are (0..1) and the time for the flicker of fires. */
export function setNightLight(lamps: number, elapsed: number): void {
  now.x = lamps < 0.01 ? 0 : lamps;
  now.y = elapsed % 1000;
}

/** Every frame before the picture is drawn: the shadows of people and creatures near `focus` in the light of the lamps and of a fight. */
export function shadeNightLight(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: { x: number; z: number }, fight: FightLight | null, elapsed: number): void {
  castLampShadows(renderer, scene, camera, now.x > 0 ? here : [], focus, fight, elapsed);
  now.z = lampShade.used;
  now.w = lampShade.fight;
}
