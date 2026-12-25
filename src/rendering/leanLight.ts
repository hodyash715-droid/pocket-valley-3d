import * as THREE from 'three';

/**
 * Computers: the same light for less work. Every lit point of the picture asks each lamp and the sun for their
 * share; most answers are nothing at all, and three works them out in full regardless.
 *
 * - A light that brings nothing to a point (too far, switched off, in full shadow) is not worked out.
 * - The soft edge of the sun's shadow takes sixteen looks at the shadow map. Four at the rim of that patch come
 *   first: when they agree, as they do nearly everywhere, the point is wholly lit or wholly shaded.
 * - The light of the sky is read from a picture of a cube laid flat. three finds the side of the cube and the spot on
 *   it anew for each of the two sizes it mixes, by a tree of questions; here once, by arithmetic. Windows takes its
 *   time to build every question into every program (over two minutes for all of the game's on a laptop).
 */
const LIT = 'if ( directLight.color.r + directLight.color.g + directLight.color.b > 0.0 )';

const swap = (text: string, from: string, to: string): string => {
  if (!text.includes(from)) throw new Error('three.js changed: the light rules have to be looked at again');
  return text.replace(from, to);
};

/** After every other change to three's light rules, and before the first material is built. */
export function installLeanLight(): void {
  const chunk = THREE.ShaderChunk;
  // the loops over the lamps and over the sun and sky; the light of the night map adds itself after them
  chunk.lights_fragment_begin = chunk.lights_fragment_begin.replace(/\n\t\tRE_Direct\( directLight,/g, `\n\t\t${LIT} RE_Direct( directLight,`);

  let shadow = chunk.shadowmap_pars_fragment;
  const from = shadow.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), to = shadow.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', from);
  if (from < 0 || to < 0) throw new Error('three.js changed: the shadow rule has to be looked at again');
  let soft = shadow.slice(from, to);
  const at = (x: string, y: string): string => `texture2DCompare( shadowMap, uv + vec2( ${x}, ${y} ), shadowCoord.z )`;
  // the four corners of the patch are read once and used again below
  soft = swap(soft, 'shadow = (', `float c00 = ${at('-dx', '-dy')}, c10 = ${at('2.0 * dx', '-dy')}, c01 = ${at('-dx', '2.0 * dy')}, c11 = ${at('2.0 * dx', '2.0 * dy')};
			float corners = c00 + c10 + c01 + c11;
			if ( corners == 0.0 || corners == 4.0 ) shadow = corners * 0.25;
			else shadow = (`);
  const [head, tail] = [soft.slice(0, soft.indexOf('else shadow = (')), soft.slice(soft.indexOf('else shadow = ('))];
  soft = head + [['-dx', '-dy', 'c00'], ['2.0 * dx', '-dy', 'c10'], ['-dx', '2.0 * dy', 'c01'], ['2.0 * dx', '2.0 * dy', 'c11']].reduce((t, [x, y, c]) => swap(t, at(x, y), c), tail);
  shadow = shadow.slice(0, from) + soft + shadow.slice(to);
  chunk.shadowmap_pars_fragment = shadow;
  chunk.cube_uv_reflection_fragment = withPlainSkyLook(chunk.cube_uv_reflection_fragment);
}

/** Same numbers as three's own `textureCubeUV`; the rest of its rules stay for those who make the picture. */
function withPlainSkyLook(rules: string): string {
  const from = rules.indexOf('vec4 textureCubeUV('), to = rules.lastIndexOf('#endif');
  if (from < 0 || to < from) throw new Error('three.js changed: the sky light has to be looked at again');
  return rules.slice(0, from) + /* glsl */ `
	vec3 skyLook( sampler2D envMap, vec2 spot, vec2 side, float mipInt ) {
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 ), faceSize = exp2( max( mipInt, cubeUV_minMipLevel ) );
		highp vec2 uv = spot * ( faceSize - 2.0 ) + 1.0 + side * faceSize;
		uv += vec2( filterInt * 3.0 * cubeUV_minTileSize, 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize ) );
		return textureLod( envMap, uv * vec2( CUBEUV_TEXEL_WIDTH, CUBEUV_TEXEL_HEIGHT ), 0.0 ).rgb;
	}

	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		vec3 far = abs( sampleDir ), way = vec3( sampleDir.x > 0.0 ? 1.0 : - 1.0, sampleDir.y > 0.0 ? 1.0 : - 1.0, sampleDir.z > 0.0 ? 1.0 : - 1.0 );
		float isX = far.x > far.z && far.x > far.y ? 1.0 : 0.0, isZ = far.x <= far.z && far.z > far.y ? 1.0 : 0.0, isY = 1.0 - isX - isZ;
		vec2 spot = isX * vec2( way.x * sampleDir.z, sampleDir.y ) + isY * vec2( - sampleDir.x, - way.y * sampleDir.z ) + isZ * vec2( - way.z * sampleDir.x, sampleDir.y );
		spot = 0.5 * spot / dot( far, vec3( isX, isY, isZ ) ) + 0.5;
		vec2 side = vec2( isY + 2.0 * isZ, dot( way, vec3( isX, isY, isZ ) ) > 0.0 ? 0.0 : 1.0 );
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP ), mipInt = floor( mip );
		return vec4( mix( skyLook( envMap, spot, side, mipInt ), skyLook( envMap, spot, side, mipInt + 1.0 ), mip - mipInt ), 1.0 );
	}
` + rules.slice(to);
}
