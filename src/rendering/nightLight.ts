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
/** The valley in the first rows, the island in the rest. */
const ROWS = { valley: 520, isle: 248 };
export type NightArea = keyof typeof ROWS;
const HEIGHT = ROWS.valley + ROWS.isle;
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
  // the light over a fight is one of three's own; `fightLit` = how much of it gets past the bodies. Worked out once
  // and handed to that light, not once for every light three knows: Windows builds each copy into each program.
  THREE.ShaderChunk.lights_fragment_begin = `
#ifdef NIGHT_LIGHT
  float fightLit = 1.0, fightPast = 1.0;
#endif
${THREE.ShaderChunk.lights_fragment_begin.replace('PointLight pointLight;', `$&
	#ifdef NIGHT_LIGHT
	if ( uNight.w > 0.0 ) fightPast = fightShade( uNightMaps[ 2 ], cameraPosition + geometryPosition * mat3( viewMatrix ), uNight.w );
	#endif`).replace('getPointLightInfo( pointLight, geometryPosition, directLight );', `$&
		#ifdef NIGHT_LIGHT
		if ( uNight.w > 0.0 && directLight.visible && isFightLight( cameraPosition + pointLight.position * mat3( viewMatrix ) ) ) {
			directLight.color *= fightPast;
			fightLit = fightPast;
		}
		#endif`)}`;
  THREE.ShaderChunk.lights_fragment_begin += /* glsl */ `
#if defined( NIGHT_LIGHT ) && defined( RE_Direct )
  if ( uNight.x > 0.0 ) {
    mat3 nightTurn = mat3( viewMatrix );
    vec3 nightAt = cameraPosition + geometryPosition * nightTurn;
    vec3 nightOut = geometryNormal * nightTurn;
    vec2 nightCell = ( nightAt.xz + nightOut.xz * 0.35 - uNightArea.xy ) * uNightArea.zw;
    vec4 nightSum = texture2D( uNightMaps[ 0 ], nightCell );
    if ( nightSum.r + nightSum.b > 0.002 && nightCell.x > 0.0 && nightCell.x < 1.0 ) {
      vec4 nightWay = texture2D( uNightMaps[ 1 ], nightCell );
      float rise = nightWay.z - nightAt.y;
      vec2 lampAt = nightAt.xz + nightWay.xy;
      float fire = sin( uNight.y * 9.0 + lampAt.x * 1.7 ) * sin( uNight.y * 5.3 + lampAt.y * 1.3 ) + 0.5 * sin( uNight.y * 23.0 + lampAt.x + lampAt.y );
      vec3 falls = nightSum.rgb * uNight.x * ( 1.0 + 0.16 * nightSum.a * fire ) * ( nightWay.w + ${NEAR.toFixed(1)} ) / ( nightWay.w + rise * rise + ${NEAR.toFixed(1)} );
      // 1 = all from one side, 0 = from all round
      float oneSided = clamp( length( nightWay.xy ) / sqrt( nightWay.w + 0.01 ), 0.0, 1.0 );
      directLight.direction = normalize( ( viewMatrix * vec4( nightWay.x, rise + 0.05, nightWay.y, 0.0 ) ).xyz );
      float open = uNight.z > 0.0 ? lampShade( uNightMaps[ 2 ], nightAt, dot( nightSum.rgb, vec3( 0.3, 0.6, 0.1 ) ), uNight.z ) : 1.0;
      // many lamps round an arena would wash the shadows of the fighters off the ground
      open *= mix( 1.0, fightLit, 0.6 * max( nightOut.y, 0.0 ) );
      directLight.color = falls * mix( 0.6, 1.0, oneSided ) * open;
      directLight.visible = true;
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      // what the lit surroundings throw back
      reflectedLight.indirectDiffuse += falls * ( 0.45 + 0.55 * open ) * ( 0.16 + 0.24 * ( 1.0 - oneSided ) ) * BRDF_Lambert( material.diffuseColor );
    }
  }
#endif
`;
}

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
  const rows = ROWS[place], from = place === 'valley' ? 0 : ROWS.valley;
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
