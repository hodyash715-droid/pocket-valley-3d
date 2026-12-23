import * as THREE from 'three';

/**
 * Computers: while creatures fight, nothing may stand between the lens and them. Posts, walls and signs in
 * a cone from the camera to the fight open up like a fine sieve; their shadows stay.
 *
 * The rule sits in three's own shader pieces, so every lit material follows it without knowing. People and
 * creatures carry the define ALWAYS_SEEN and are left alone. The value is a plain object on purpose: three
 * copies vectors for each material, but passes plain objects on as they are.
 */
const sight = { x: 0, y: 0, z: -1, w: 0 };
const centre = new THREE.Vector3();
let open = 0;

export function installSightline(): void {
  const lib = THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, { value: unknown }> }>;
  for (const kind of ['physical', 'standard', 'lambert', 'phong']) lib[kind].uniforms.uSight = { value: sight };
  THREE.ShaderChunk.clipping_planes_pars_fragment += /* glsl */ `
#if ( defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG ) ) && ! defined( ALWAYS_SEEN )
  #define CLEAR_VIEW
  uniform vec4 uSight;
#endif
`;
  THREE.ShaderChunk.clipping_planes_fragment += /* glsl */ `
#ifdef CLEAR_VIEW
  if ( uSight.w > 0.0 ) {
    float sightLength = length( uSight.xyz );
    vec3 sightWay = uSight.xyz / sightLength;
    float along = dot( -vViewPosition, sightWay );
    float aside = length( -vViewPosition - sightWay * along );
    float along01 = along / sightLength;
    float gap = uSight.w * ( 1.0 - smoothstep( 0.60, 0.72, along01 ) ) * ( 1.0 - smoothstep( 0.75, 1.0, aside / mix( 1.5, 1.9, along01 ) ) );
    if ( gap > 0.0 && gap * 1.02 > fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) ) discard;
  }
#endif
`;
}

/** Call once a frame with the point the fight is about, or null. */
export function aimSightline(camera: THREE.Camera, at: THREE.Vector3 | null, dt: number): void {
  open += ((at ? 1 : 0) - open) * (1 - Math.exp(-6 * dt));
  if (!at || open < 0.01) {
    sight.w = 0;
    if (!at) open = 0;
    return;
  }
  camera.updateMatrixWorld();
  centre.copy(at);
  centre.y += 0.9;
  centre.applyMatrix4(camera.matrixWorldInverse);
  sight.x = centre.x;
  sight.y = centre.y;
  sight.z = centre.z;
  sight.w = open;
}

/** Draws something with another camera (a mirror picture), for which the rule does not hold. */
export function withoutSightline(draw: () => void): void {
  const w = sight.w;
  sight.w = 0;
  draw();
  sight.w = w;
}
