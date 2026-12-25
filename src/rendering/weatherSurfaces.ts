import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * Computers: what rain and snow do to everything they fall on.
 *
 * - Wet streets and puddles mirror the houses and lamps that stand round them. The mirror is the last picture
 *   that was drawn: a wet spot follows its reflected ray through that picture until it meets something. What
 *   the picture does not hold (behind the camera, above its edge) is taken from the sky, as before.
 * - People, creatures and trees (materials with the define WET_BODY) get darker and glossier in the rain.
 * - On the heights snow settles on whatever faces up.
 *
 * The rules sit in three's own shader pieces, so every lit material follows them.
 */
// plain objects on purpose: three copies vectors for each material, but passes plain objects on as they are
/** x: how wet bodies are, y: strength of the mirror, z: depth of the snow (0..1), w: rain falling now. */
const now = { x: 0, y: 0, z: 0, w: 0 };
/** Where snow stays: west, north, east, south edge (metres). */
/** rgb = the clouds as a mirror shows them, w = how much of the sky they cover. */
const clouds = { x: 0.3, y: 0.3, z: 0.3, w: 0 };
const heights = { x: 34, y: -176, z: 96, w: -126 };
/** Whether snow settles there when the weather is bad. */
export const onHeights = (x: number, z: number): boolean => x > heights.x && x < heights.z && z > heights.y && z < heights.w;
const lastView = new Float32Array(16);
const mirrorSize = { x: 1, y: 1 };
let mirror: THREE.WebGLRenderTarget | null = null;
let copy: FullScreenQuad | null = null;
let fresh = false;
/** Size of the last picture; nothing before one was drawn. */
const drawn = { width: 0, height: 0 };
/** The picture changes its size: the last one is gone. */
export const forgetView = (): void => {
  drawn.width = 0;
};
let wanted = false;
/** Is anything wet enough to mirror? */
export const wetMirrorWanted = (): boolean => wanted;

const NOISE = /* glsl */ `
  float wxHash( vec2 q ) { return fract( sin( dot( q, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float wxNoise( vec2 q ) {
    vec2 i = floor( q ), f = fract( q );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( wxHash( i ), wxHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( wxHash( i + vec2( 0.0, 1.0 ) ), wxHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
  }
`;

const DECLARE = /* glsl */ `
#ifdef STANDARD
  #define WEATHER
  uniform vec4 uWeather;
  uniform vec4 uWeatherHeights;
  uniform vec4 uWeatherSky;
  uniform mat4 uWeatherView;
  uniform vec2 uWeatherSize;
  uniform sampler2D uWeatherMirror[ 1 ];
  ${NOISE}
  float wxDrift( vec2 q ) { return wxNoise( q * 0.55 ) * 0.34 + wxNoise( q * 1.7 ) * 0.34 + wxNoise( q * 5.1 ) * 0.22 + wxNoise( q * 19.0 ) * 0.1; }
  // uneven wet stones draw every lamp out into a long upright streak
  vec3 wetStreak( vec2 uv, float lod, float reach ) {
    vec3 sum = min( texture2DLodEXT( uWeatherMirror[ 0 ], uv, lod ).rgb, vec3( 24.0 ) );
    if ( reach < 0.004 ) return sum;
    float all = 1.0;
    for ( int k = 1; k < 3; k ++ ) {
      float off = float( k ) * reach * 1.4, w = 1.0 - 0.32 * float( k );
      vec2 step_ = vec2( 0.0, off );
      sum += w * ( min( texture2DLodEXT( uWeatherMirror[ 0 ], uv + step_, lod ).rgb, vec3( 24.0 ) ) + min( texture2DLodEXT( uWeatherMirror[ 0 ], uv - step_, lod ).rgb, vec3( 24.0 ) ) );
      all += 2.0 * w;
    }
    return sum / all;
  }
  // the ray from a wet spot through the last picture; a = how sure it is. One loop after the other and one look at the
  // streaks in the end: loops inside loops take Windows seconds to build
  vec4 wetMirror( vec3 from, vec3 dir, float rough ) {
    float jitter = wxHash( gl_FragCoord.xy + uWeather.w );
    float t = 0.12 + 0.18 * jitter, back = 0.0, sure = 0.0, lod = 0.0;
    vec2 at = vec2( 0.0 );
    bool hit = false;
    // stones blur what they mirror: longer strides will do
    bool stones = rough > 0.02;
    int strides = stones ? 11 : 18, closer = stones ? 2 : 4;
    for ( int i = 0; i < strides; i ++ ) {
      vec4 c = uWeatherView * vec4( from + dir * t, 1.0 );
      vec2 uv = c.xy / c.w * 0.5 + 0.5;
      if ( c.w < 0.05 || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 ) break;
      float gap = c.w - texture2DLodEXT( uWeatherMirror[ 0 ], uv, 0.0 ).a;
      hit = gap > 0.02 && gap < 0.35 + t * 0.32;
      if ( hit ) break;
      back = t;
      t *= stones ? 1.66 : 1.42;
    }
    if ( hit ) {
      // closer in, between the last free step and this one
      for ( int k = 0; k < closer; k ++ ) {
        float m = ( back + t ) * 0.5;
        vec4 q = uWeatherView * vec4( from + dir * m, 1.0 );
        if ( q.w > texture2DLodEXT( uWeatherMirror[ 0 ], q.xy / q.w * 0.5 + 0.5, 0.0 ).a + 0.02 ) t = m; else back = m;
      }
      vec4 c = uWeatherView * vec4( from + dir * t, 1.0 );
      at = c.xy / c.w * 0.5 + 0.5;
      vec2 rim = smoothstep( vec2( 0.0 ), vec2( 0.07 ), at ) * smoothstep( vec2( 0.0 ), vec2( 0.07 ), 1.0 - at );
      // rough stones smear what they mirror, the more the farther away it is
      lod = max( clamp( log2( 1.0 + rough * t * uWeatherSize.y / max( c.w, 0.5 ) * 0.55 ), 0.0, 5.0 ), rough * 9.0 );
      sure = rim.x * rim.y;
    }
    if ( sure == 0.0 ) {
      // nothing in the way: the clouds themselves, where the last picture shows them
      vec4 c = uWeatherView * vec4( from + dir * 420.0, 1.0 );
      at = c.xy / max( c.w, 0.01 ) * 0.5 + 0.5;
      lod = 1.0 + rough * 8.0;
      vec2 rim = smoothstep( vec2( 0.0 ), vec2( 0.12 ), at ) * smoothstep( vec2( 0.0 ), vec2( 0.12 ), 1.0 - at );
      if ( c.w > 1.0 && rim.x * rim.y > 0.0 ) sure = rim.x * rim.y * smoothstep( 40.0, 90.0, texture2DLodEXT( uWeatherMirror[ 0 ], at, lod ).a );
    }
    return sure > 0.0 ? vec4( wetStreak( at, lod, stones ? 0.02 + rough * 0.17 : 0.0 ), sure ) : vec4( 0.0 );
  }
#endif
`;

/** Before the material is worked out: snow on top, water in the coat. */
const SETTLE = /* glsl */ `
#ifdef WEATHER
  vec3 wxAt = cameraPosition - vViewPosition * mat3( viewMatrix );
  vec3 wxOut = normal * mat3( viewMatrix );
  #ifdef WET_BODY
  if ( uWeather.x > 0.01 ) {
    // soaked from the top: head and shoulders first, then runnels down the sides
    float run = wxNoise( vec2( wxAt.x * 9.0 + wxAt.z * 7.0, wxAt.y * 1.6 ) );
    float soak = uWeather.x * clamp( 0.42 + 0.5 * wxOut.y + 0.55 * run, 0.0, 1.0 );
    diffuseColor.rgb *= 1.0 - 0.5 * soak;
    roughnessFactor = mix( roughnessFactor, max( 0.16, roughnessFactor * 0.42 ), soak );
  }
  #endif
  #ifndef NO_SNOW
  if ( uWeather.z > 0.01 ) {
    vec2 in0 = smoothstep( vec2( -2.0 ), vec2( 3.0 ), wxAt.xz - uWeatherHeights.xy ) * smoothstep( vec2( -2.0 ), vec2( 3.0 ), uWeatherHeights.zw - wxAt.xz );
    float place = in0.x * in0.y;
    if ( place > 0.0 ) {
      float lumps = wxDrift( wxAt.xz ), deep = uWeather.z * place;
      #ifdef WET_BODY
      deep *= 0.62; // warm bodies and swaying twigs keep less of it
      #endif
      float lie = smoothstep( 0.0, 0.34, deep * 1.5 * smoothstep( 0.18, 0.82, wxOut.y ) - lumps * 0.86 );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.85, 0.86, 0.88 ) * ( 0.72 + 0.4 * lumps ), lie );
      roughnessFactor = mix( roughnessFactor, 0.72, lie );
      metalnessFactor *= 1.0 - lie;
      #ifndef WET_BODY
      // soft drifts: the snow has a shape of its own
      vec2 slope = vec2( wxDrift( wxAt.xz + vec2( 0.07, 0.0 ) ), wxDrift( wxAt.xz + vec2( 0.0, 0.07 ) ) ) - lumps;
      vec3 drift = normalize( nonPerturbedNormal * mat3( viewMatrix ) - vec3( slope.x, 0.0, slope.y ) * 2.6 );
      normal = normalize( mix( normal, mat3( viewMatrix ) * drift, lie * 0.85 ) );
      #endif
      diffuseColor.a = mix( diffuseColor.a, max( diffuseColor.a, 0.98 ), lie * step( 0.5, diffuseColor.a ) );
    }
  }
  #endif
#endif
`;

/** What the wet ground mirrors, in place of the sky that would stand there. */
const MIRROR = /* glsl */ `
#if defined( WEATHER ) && defined( RE_IndirectSpecular ) && ! defined( WET_BODY )
  if ( uWeatherSky.a > 0.01 ) radiance = mix( radiance, uWeatherSky.rgb, uWeatherSky.a ); // grey clouds, not blue sky
  if ( uWeather.y > 0.01 && material.roughness < 0.52 ) {
    vec3 wxN = normalize( geometryNormal * mat3( viewMatrix ) );
    if ( wxN.y > 0.72 ) {
      vec3 wxFrom = cameraPosition - vViewPosition * mat3( viewMatrix );
      // stones are uneven: only part of their tilt reaches the mirror, or it would break into crumbs
      vec3 wxFlat = normalize( mix( vec3( 0.0, 1.0, 0.0 ), wxN, material.roughness < 0.19 ? 0.8 : 0.38 ) );
      vec3 wxRay = reflect( normalize( wxFrom - cameraPosition ), wxFlat );
      vec4 seen = wetMirror( wxFrom + vec3( 0.0, 0.03, 0.0 ), wxRay, max( 0.0, material.roughness - 0.15 ) * 1.2 );
      float gloss = 1.0 - smoothstep( 0.24, 0.52, material.roughness );
      // lamps in wet stone at night: the eye sees them far stronger than this film of water alone would show
      seen.rgb *= mix( 1.9, 1.0, smoothstep( 0.04, 0.28, uWeatherSky.g ) );
      radiance = mix( radiance, seen.rgb, seen.a * gloss * uWeather.y * smoothstep( 0.72, 0.86, wxN.y ) );
    }
  }
#endif
`;

/** Before the first material is built. */
export function installWeatherSurfaces(): void {
  mirror = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const lib = THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, { value: unknown }> }>;
  for (const kind of ['physical', 'standard'])
    Object.assign(lib[kind].uniforms, {
      uWeather: { value: now },
      uWeatherHeights: { value: heights },
      uWeatherSky: { value: clouds },
      uWeatherView: { value: lastView },
      uWeatherSize: { value: mirrorSize },
      uWeatherMirror: { value: [mirror.texture] },
    });
  THREE.ShaderChunk.lights_physical_pars_fragment = DECLARE + THREE.ShaderChunk.lights_physical_pars_fragment;
  THREE.ShaderChunk.lights_physical_fragment = SETTLE + THREE.ShaderChunk.lights_physical_fragment;
  THREE.ShaderChunk.lights_fragment_maps += MIRROR;
}

export interface SurfaceWeather {
  /** How soaked the world is, how hard it rains right now, how deep the snow lies on the heights (all 0..1). */
  wet: number;
  rain: number;
  snow: number;
  /** What the clouds overhead look like in a mirror, and how much of the sky they cover. */
  sky: THREE.Color;
  cover: number;
}

/** Every frame. */
export function setSurfaceWeather(w: SurfaceWeather, mirrorOn: boolean, elapsed: number): void {
  now.x = w.wet;
  now.z = w.snow;
  clouds.x = w.sky.r;
  clouds.y = w.sky.g;
  clouds.z = w.sky.b;
  clouds.w = w.cover * Math.min(1, w.wet * 3);
  now.w = (elapsed * 7.31) % 61;
  wanted = mirrorOn && w.wet > 0.1;
  now.y = mirrorOn && fresh ? THREE.MathUtils.smoothstep(w.wet, 0.12, 0.6) : 0;
}

/** Draws something that stands indoors, such as the creature book: no rain, snow or clouds on it. */
export function indoors(draw: () => void): void {
  const { x, y, z } = now, cover = clouds.w;
  now.x = now.y = now.z = clouds.w = 0;
  draw();
  now.x = x;
  now.y = y;
  now.z = z;
  clouds.w = cover;
}

/** Before a picture is drawn: keeps the last one as the mirror of the next. Nothing to do in dry weather. */
export function keepMirror(renderer: THREE.WebGLRenderer, last: THREE.WebGLRenderTarget, camera: THREE.PerspectiveCamera, asked: boolean): void {
  // (a picture that has only just changed its size was not drawn yet: reading it now would spoil it for good)
  if (!mirror || !asked || !last.depthTexture || drawn.width !== last.width || drawn.height !== last.height) {
    fresh = false;
    return;
  }
  const w = Math.max(2, last.width >> 1), h = Math.max(2, last.height >> 1);
  if (mirror.width !== w || mirror.height !== h) mirror.setSize(w, h);
  copy ??= new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: { tColour: { value: null }, tDepth: { value: null }, uNear: { value: 0.1 }, uFar: { value: 100 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D tColour; uniform sampler2D tDepth; uniform float uNear; uniform float uFar;
        void main() {
          float z = texture2D( tDepth, vUv ).x;
          float away = uNear * uFar / ( uFar - z * ( uFar - uNear ) );
          vec3 c = texture2D( tColour, vUv ).rgb;
          // a broken value must not live on from picture to picture
          if ( ! ( c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0 ) ) c = vec3( 0.0 );
          gl_FragColor = vec4( min( c, vec3( 60.0 ) ), min( away, 6e4 ) );
        }`,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const u = (copy.material as THREE.ShaderMaterial).uniforms;
  u.tColour.value = last.texture;
  u.tDepth.value = last.depthTexture;
  u.uNear.value = camera.near;
  u.uFar.value = camera.far;
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(mirror);
  copy.render(renderer);
  renderer.setRenderTarget(before);
  mirrorSize.x = w;
  mirrorSize.y = h;
  fresh = true;
}

const m = new THREE.Matrix4();
/** After a picture was drawn: from where it was seen, and how large it is. */
export function rememberView(camera: THREE.PerspectiveCamera, picture: THREE.WebGLRenderTarget): void {
  drawn.width = picture.width;
  drawn.height = picture.height;
  lastView.set(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements);
}
