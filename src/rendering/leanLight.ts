import * as THREE from 'three';

/**
 * Computers: the same light for less work (for the shadow of the sun see sunShadow.ts).
 *
 * The light of the sky is read from a picture of a cube laid flat. three finds the side of the cube and the spot on
 * it anew for each of the two sizes it mixes, by a tree of questions; here once, by arithmetic. Windows takes its
 * time to build every question into every program (over two minutes for all of the game's on a laptop).
 */

/** After every other change to three's light rules, and before the first material is built. */
export function installLeanLight(): void {
  const chunk = THREE.ShaderChunk;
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
