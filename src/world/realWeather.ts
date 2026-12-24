import * as THREE from 'three';
import { LAMP_GLOW_GLSL, lampGlowUniforms } from '../rendering/nightLight';
import type { AtmosphereState } from './atmosphere';
import { SHELTER_GLSL, type Shelter } from './shelter';

/**
 * Computers: rain, snow, embers and lightning that look like the real thing.
 *
 * Every drop, splash and flake is worked out in the vertex shader from its number and the time, in a box that
 * moves with the camera but stays fixed to the ground, so the processor only sets a few numbers a frame. They
 * catch the light of the sky, of the lamps they fall past and of lightning, and stop at whatever is above them.
 */
export interface WeatherAmounts {
  drops: number;
  splashes: number;
  flakes: number;
}

export interface RealWeather {
  group: THREE.Group;
  /** Metres a second. Leaves, grass and fur may follow it. */
  wind: { x: number; z: number };
  /** The light of a stroke right now (0 = none), where it comes from, how far away it struck and how many there were. */
  bolt: { power: number; from: THREE.Vector3; away: number; count: number };
  setAmounts(a: WeatherAmounts): void;
  update(dt: number, elapsed: number, camera: THREE.PerspectiveCamera, air: AtmosphereState, height: number): void;
  dispose(): void;
}

const MAX: WeatherAmounts = { drops: 10000, splashes: 1500, flakes: 9000 };
const SEGMENTS = 220;

const COMMON = /* glsl */ `
  uniform vec3 uCam;
  uniform vec3 uAhead;
  uniform float uTime;
  uniform float uAmount;
  uniform vec2 uDrift;
  uniform vec3 uWind;
  uniform vec3 uSky;
  uniform vec2 uPixel;
  attribute vec4 aSeed;
  ${SHELTER_GLSL}
  ${LAMP_GLOW_GLSL}
  float h1( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
  // a place in a box round the camera that does not move when the camera does
  vec2 boxed( vec2 seed, float size, vec2 drift ) {
    vec2 middle = uCam.xz + uAhead.xz * size * 0.3;
    return middle + ( fract( seed + ( drift - middle ) / size ) - 0.5 ) * size;
  }
`;

const DROP_VERT = /* glsl */ `
  ${COMMON}
  varying vec2 vAt;
  varying vec4 vLight;
  void main() {
    bool close = aSeed.w < 0.6;
    float size = close ? 15.0 : 44.0, tall = close ? 10.0 : 24.0;
    float speed = 8.2 + aSeed.z * 2.6;
    vec3 p;
    p.xz = boxed( aSeed.xy, size, uDrift );
    p.y = uCam.y - tall * 0.38 + fract( h1( aSeed.x + aSeed.w ) - uTime * speed / tall ) * tall;
    vec3 way = vec3( uWind.x, -speed, uWind.z );
    vec3 tip = p - way * ( close ? 0.027 : 0.042 ) * ( 0.7 + 0.6 * aSeed.z );
    gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
    vAt = vec2( 0.0 ); vLight = vec4( 0.0 );
    if ( h1( aSeed.y * 3.7 + aSeed.x ) > uAmount || p.y < shelterAt( p.xz ) ) return;
    vec4 a = projectionMatrix * viewMatrix * vec4( p, 1.0 ), b = projectionMatrix * viewMatrix * vec4( tip, 1.0 );
    if ( a.w < 0.45 || b.w < 0.45 ) return;
    vec2 along = b.xy / b.w - a.xy / a.w;
    along.x *= uPixel.x / uPixel.y;
    vec2 side = normalize( vec2( -along.y, along.x ) + 1e-6 );
    // never thinner than a pixel: a far drop gets fainter instead
    float half_ = 0.0021 * projectionMatrix[ 1 ][ 1 ] / a.w * uPixel.y * 0.5, wide = max( half_, 0.7 );
    vec4 at = mix( a, b, position.y );
    at.xy += side * position.x * wide * 2.0 / uPixel * at.w;
    gl_Position = at;
    vAt = vec2( position.x, position.y );
    vec3 lit = uSky + lampGlow( p ) * 0.34;
    float faint = min( 1.0, half_ / wide ) * smoothstep( 0.45, 1.6, a.w ) * ( 1.0 - smoothstep( size * 0.42, size * 0.56, length( p.xz - uCam.xz ) ) );
    vLight = vec4( lit * 1.18, clamp( faint * 1.4 + 0.10, 0.0, 1.0 ) * ( close ? 0.78 : 0.74 ) );
  }
`;
const DROP_FRAG = /* glsl */ `
  varying vec2 vAt;
  varying vec4 vLight;
  void main() {
    // a falling drop is a small lens: bright along the middle, open at both ends
    float across = 1.0 - vAt.x * vAt.x, ends = smoothstep( 0.0, 0.18, vAt.y ) * smoothstep( 1.0, 0.45, vAt.y );
    float a = vLight.a * across * ends;
    if ( a < 0.004 ) discard;
    gl_FragColor = vec4( vLight.rgb * ( 0.8 + 0.5 * across ), a );
  }
`;

const SPLASH_VERT = /* glsl */ `
  ${COMMON}
  varying vec3 vAt;
  varying vec4 vLight;
  void main() {
    float life = 0.20 + 0.16 * aSeed.z, turn = uTime / life + aSeed.w * 17.0, id = floor( turn ), age = turn - id;
    vec2 seed = vec2( h1( aSeed.x * 91.7 + id * 0.731 ), h1( aSeed.y * 57.3 + id * 0.913 ) );
    float size = aSeed.w < 0.55 ? 11.0 : 26.0;
    vec3 p;
    p.xz = boxed( seed, size, vec2( 0.0 ) );
    p.y = shelterAt( p.xz );
    gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
    vAt = vec3( 0.0 ); vLight = vec4( 0.0 );
    if ( h1( aSeed.x + aSeed.y * 3.1 ) > uAmount || p.y < -900.0 || p.y > uCam.y + 7.0 ) return;
    vec4 mid = viewMatrix * vec4( p + vec3( 0.0, 0.012, 0.0 ), 1.0 );
    float away = -mid.z;
    if ( away < 1.2 || away > size * 0.8 ) return;
    float big = ( 0.024 + 0.03 * h1( aSeed.z * 7.0 + id ) ) * ( 1.0 + 0.085 * away );
    mid.xy += vec2( position.x * big, ( position.y * 1.5 - 0.22 ) * big );
    mid.z += 0.05;
    gl_Position = projectionMatrix * mid;
    vAt = vec3( position.x, position.y * 1.5 - 0.22, age );
    vLight = vec4( uSky * 1.15 + lampGlow( p ) * 0.42, ( 1.0 - smoothstep( size * 0.45, size * 0.8, away ) ) * smoothstep( 1.2, 3.5, away ) * ( 0.27 + 0.28 * aSeed.z ) );
  }
`;
const SPLASH_FRAG = /* glsl */ `
  varying vec3 vAt;
  varying vec4 vLight;
  void main() {
    float t = vAt.z, a = 0.0;
    // the crown: droplets thrown up and out
    for ( int i = 0; i < 7; i ++ ) {
      float k = float( i ) / 6.0 * 2.0 - 1.0, own = fract( sin( float( i ) * 12.9 + vLight.a * 3.0 ) * 437.5 );
      vec2 at = vec2( k * ( 0.25 + 0.75 * t ), ( 0.7 + 0.8 * own ) * ( 2.3 * t - 2.5 * t * t ) );
      a += smoothstep( 0.115, 0.03, length( vAt.xy - at ) ) * ( 1.0 - 0.6 * t );
    }
    // the ring that runs out on the wet ground
    float ring = length( vec2( vAt.x, vAt.y * 3.4 ) );
    a += smoothstep( 0.13, 0.0, abs( ring - 0.12 - 0.8 * t ) ) * ( 1.0 - t ) * 0.55;
    a *= vLight.a * ( 1.0 - smoothstep( 0.7, 1.0, t ) );
    if ( a < 0.01 ) discard;
    gl_FragColor = vec4( vLight.rgb, min( a, 0.8 ) );
  }
`;

// sheets of rain farther off, where single drops can no longer be told apart
const VEIL_FRAG = /* glsl */ `
  uniform float uTime; uniform float uAmount; uniform vec3 uSky; uniform vec3 uWind; uniform float uRadius;
  varying vec3 vPlace;
  float h2( vec2 q ) { return fract( sin( dot( q, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float n2( vec2 q ) { vec2 i = floor( q ), f = fract( q ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h2( i + vec2( 0.0, 1.0 ) ), h2( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
  void main() {
    float around = atan( vPlace.z, vPlace.x ), lean = dot( vec2( -sin( around ), cos( around ) ), uWind.xz ) * 0.11;
    float u = around * uRadius + vPlace.y * lean, a = 0.0;
    for ( int k = 0; k < 3; k ++ ) {
      float f = 5.0 + float( k ) * 3.7, col = floor( u * f ), own = h2( vec2( col, float( k ) * 9.1 ) );
      float v = fract( vPlace.y * ( 0.24 + 0.1 * own ) + uTime * ( 2.1 + 0.7 * own ) + own * 13.0 ), across = abs( fract( u * f ) - 0.5 ) * 2.0;
      a += smoothstep( 0.0, 0.03, v ) * smoothstep( 0.30, 0.05, v ) * ( 1.0 - across ) * step( 0.35, own );
    }
    // gusts drive it past in curtains
    float curtain = n2( vec2( u * 0.09 + uTime * 0.55, vPlace.y * 0.05 + uTime * 0.3 ) );
    a *= ( 0.35 + 1.1 * curtain * curtain ) * uAmount * 0.15;
    a += uAmount * uAmount * 0.05 * curtain;
    a *= smoothstep( -9.0, -3.0, vPlace.y ) * smoothstep( 22.0, 10.0, vPlace.y );
    if ( a < 0.003 ) discard;
    gl_FragColor = vec4( uSky, a );
  }
`;

const FLAKE_VERT = /* glsl */ `
  ${COMMON}
  uniform float uSize;
  uniform float uSpeed;
  varying vec3 vAt;
  varying vec4 vLight;
  void main() {
    // a few pass right in front of the eye, out of focus
    bool lens = aSeed.w < 0.004;
    float size = lens ? 3.4 : aSeed.w < 0.36 ? 11.0 : aSeed.w < 0.76 ? 26.0 : 56.0, tall = lens ? 3.0 : min( 24.0, size * 0.8 );
    float speed = uSpeed * ( 0.7 + 0.7 * aSeed.z ), spin = uTime * ( 0.6 + aSeed.z ) + aSeed.x * 40.0;
    vec3 p;
    p.xz = boxed( aSeed.xy, size, uDrift * ( 0.75 + 0.5 * aSeed.z ) );
    p.y = uCam.y - tall * 0.42 + fract( h1( aSeed.x + aSeed.w ) - uTime * speed / tall ) * tall;
    p += vec3( sin( spin * 1.7 ) + 0.5 * sin( spin * 0.6 + aSeed.y * 9.0 ), 0.25 * sin( spin * 2.3 ), cos( spin * 1.3 + aSeed.z * 5.0 ) ) * 0.17;
    gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
    vAt = vec3( 0.0 ); vLight = vec4( 0.0 );
    if ( h1( aSeed.y * 3.7 + aSeed.x ) > uAmount || p.y < shelterAt( p.xz ) ) return;
    vec4 at = projectionMatrix * viewMatrix * vec4( p, 1.0 );
    if ( at.w < ( lens ? 0.35 : 0.9 ) ) return;
    float r = uSize * ( 0.0065 + 0.0135 * aSeed.z * aSeed.z ) * ( lens ? 2.4 : 1.0 );
    float px = r * projectionMatrix[ 1 ][ 1 ] / at.w * uPixel.y * 0.5, wide = max( px, 0.85 );
    // blurred along its way across the picture
    vec4 next = projectionMatrix * viewMatrix * vec4( p + vec3( uWind.x, -speed, uWind.z ) * 0.016, 1.0 );
    vec2 way = ( next.xy / next.w - at.xy / at.w ) * uPixel * 0.5;
    float len = length( way );
    vec2 dir = len > 0.01 ? way / len : vec2( 0.0, 1.0 );
    vec2 corner = vec2( position.x, position.y * 2.0 - 1.0 );
    at.xy += ( dir * corner.y * ( wide + len * 0.5 ) + vec2( -dir.y, dir.x ) * corner.x * wide ) * 2.0 / uPixel * at.w;
    gl_Position = at;
    vAt = vec3( corner, lens ? 2.0 : aSeed.x );
    float seen = lens ? 0.08 : min( 1.0, px * px / ( wide * wide ) * 1.3 + 0.12 ) * 0.92;
    vLight = vec4( uSky + lampGlow( p ) * 0.16, seen * ( 1.0 - smoothstep( size * 0.42, size * 0.56, length( p.xz - uCam.xz ) ) ) );
  }
`;
const FLAKE_FRAG = /* glsl */ `
  varying vec3 vAt;
  varying vec4 vLight;
  void main() {
    float d = length( vAt.xy ), a;
    if ( vAt.z > 1.5 ) a = smoothstep( 1.0, 0.82, d ) * ( 0.75 + 0.45 * smoothstep( 0.6, 0.95, d ) );
    else {
      // soft clumps, none quite round
      float turn = atan( vAt.y, vAt.x );
      a = smoothstep( 1.0, 0.25, d * ( 1.0 + 0.13 * sin( turn * 2.0 + vAt.z * 43.0 ) ) );
    }
    a *= vLight.a;
    if ( a < 0.006 ) discard;
    gl_FragColor = vec4( vLight.rgb, a );
  }
`;

const EMBER_VERT = /* glsl */ `
  ${COMMON}
  varying vec3 vAt;
  varying vec4 vLight;
  void main() {
    float size = aSeed.w < 0.5 ? 14.0 : 34.0, tall = 11.0, speed = 0.5 + 1.5 * aSeed.z, up = fract( h1( aSeed.x + aSeed.w ) + uTime * speed / tall );
    float spin = uTime * ( 0.9 + 1.4 * aSeed.z ) + aSeed.x * 40.0;
    vec3 sway = vec3( sin( spin ) + 0.6 * sin( spin * 2.3 + aSeed.y * 7.0 ), 0.0, cos( spin * 0.8 + 2.0 ) + 0.6 * sin( spin * 1.9 ) ) * 0.42;
    vec3 way = vec3( cos( spin ) * 0.5 + uWind.x * 0.4, speed, -sin( spin * 0.8 ) * 0.4 + uWind.z * 0.4 );
    vec3 p;
    p.xz = boxed( aSeed.xy, size, uDrift * 0.4 ) + sway.xz * up;
    float floor_ = shelterAt( p.xz );
    p.y = max( floor_, uCam.y - 8.0 ) + up * tall;
    gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
    vAt = vec3( 0.0 ); vLight = vec4( 0.0 );
    if ( h1( aSeed.y * 3.7 + aSeed.x ) > uAmount || floor_ < -900.0 ) return;
    vec4 at = projectionMatrix * viewMatrix * vec4( p, 1.0 ), next = projectionMatrix * viewMatrix * vec4( p + way * 0.03, 1.0 );
    if ( at.w < 0.8 ) return;
    float r = 0.004 + 0.008 * aSeed.z * aSeed.x, px = r * projectionMatrix[ 1 ][ 1 ] / at.w * uPixel.y * 0.5, wide = max( px, 0.8 );
    vec2 line = ( next.xy / next.w - at.xy / at.w ) * uPixel * 0.5;
    float len = length( line );
    vec2 dir = len > 0.01 ? line / len : vec2( 0.0, 1.0 ), corner = vec2( position.x, position.y * 2.0 - 1.0 );
    at.xy += ( dir * corner.y * ( wide * 1.5 + len ) + vec2( -dir.y, dir.x ) * corner.x * wide * 1.5 ) * 2.0 / uPixel * at.w;
    gl_Position = at;
    // white-hot when it leaves the ground, dull red when it dies
    float heat = ( 1.0 - up ) * ( 0.7 + 0.3 * sin( uTime * 13.0 + aSeed.x * 90.0 ) );
    vec3 glow = mix( vec3( 0.9, 0.10, 0.01 ), vec3( 3.4, 1.35, 0.32 ), heat ) * ( 0.5 + 2.6 * heat );
    vAt = vec3( corner, 0.0 );
    vLight = vec4( glow, min( 1.0, px / wide * 1.4 + 0.1 ) * smoothstep( 0.0, 0.05, up ) * smoothstep( 1.0, 0.75, up ) * ( 1.0 - smoothstep( size * 0.42, size * 0.56, length( p.xz - uCam.xz ) ) ) );
  }
`;
const EMBER_FRAG = /* glsl */ `
  varying vec3 vAt;
  varying vec4 vLight;
  void main() {
    float d = length( vAt.xy ), a = ( smoothstep( 0.55, 0.1, d ) + 0.25 * smoothstep( 1.0, 0.0, d ) ) * vLight.a;
    if ( a < 0.004 ) discard;
    gl_FragColor = vec4( vLight.rgb * a, 1.0 );
  }
`;

const BOLT_VERT = /* glsl */ `
  attribute vec3 aNext; attribute vec3 aLook; uniform vec2 uPixel; varying vec2 vAt; varying float vSide;
  void main() {
    vec4 a = projectionMatrix * viewMatrix * vec4( position, 1.0 ), b = projectionMatrix * viewMatrix * vec4( aNext, 1.0 );
    vec2 line = ( b.xy / b.w - a.xy / a.w ) * vec2( uPixel.x / uPixel.y, 1.0 ), side = normalize( vec2( -line.y, line.x ) + 1e-6 );
    vec4 at = aLook.y > 0.5 ? b : a;
    float px = max( 1.1, aLook.z * projectionMatrix[ 1 ][ 1 ] / at.w * uPixel.y * 0.5 ) * 4.0;
    at.xy += side * aLook.x * px * 2.0 / uPixel * at.w;
    gl_Position = a.w < 1.0 || b.w < 1.0 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : at;
    vSide = aLook.x; vAt = vec2( aLook.z, 0.0 );
  }
`;
const BOLT_FRAG = /* glsl */ `
  uniform float uPower; varying float vSide; varying vec2 vAt;
  void main() {
    float d = abs( vSide ), core = smoothstep( 0.34, 0.12, d ), glow = pow( 1.0 - d, 2.5 ) * 0.16;
    gl_FragColor = vec4( ( vec3( 9.0, 10.0, 13.0 ) * core + vec3( 2.4, 3.0, 6.5 ) * glow ) * uPower * min( 1.0, vAt.x * 2.6 + 0.12 ), 1.0 );
  }
`;

/** Turns the world's light into what a drop or flake throws towards the eye. */
export function skyLight(out: THREE.Color, air: AtmosphereState, bolt: number): THREE.Color {
  const dim = 0.10 + 0.62 * air.daylight;
  out.copy(air.horizon).lerp(air.hemiSky, 0.5).multiplyScalar(dim);
  const grey = out.r * 0.3 + out.g * 0.5 + out.b * 0.2;
  out.lerp(new THREE.Color(grey, grey * 1.02, grey * 1.07), 0.6);
  out.r += bolt * 0.9;
  out.g += bolt * 1.0;
  out.b += bolt * 1.2;
  return out;
}

export function createRealWeather(shelter: Shelter): RealWeather {
  const group = new THREE.Group();
  group.name = 'WeatherFx';
  const shared = {
    uCam: { value: new THREE.Vector3() },
    uAhead: { value: new THREE.Vector3() },
    uTime: { value: 0 },
    uDrift: { value: new THREE.Vector2() },
    uWind: { value: new THREE.Vector3() },
    uSky: { value: new THREE.Color() },
    uPixel: { value: new THREE.Vector2(1280, 720) },
    uShelter: { value: shelter.texture },
    uShelterPlace: { value: shelter.place },
    ...lampGlowUniforms(),
  };
  const kept: { dispose(): void }[] = [];

  /** Many small cards that differ only by four random numbers. */
  const cards = (most: number, order: number, vertexShader: string, fragmentShader: string, extra: Record<string, THREE.IUniform> = {}, blending: THREE.Blending = THREE.NormalBlending) => {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const seeds = new Float32Array(most * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    geo.instanceCount = most;
    const amount = { value: 0 };
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { ...shared, uAmount: amount, ...extra }, vertexShader, fragmentShader, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.visible = false;
    group.add(mesh);
    kept.push(geo, mat);
    return { mesh, geo, mat, set: (v: number) => { amount.value = v; mesh.visible = v > 0.01; } };
  };

  const drops = cards(MAX.drops, 7, DROP_VERT, DROP_FRAG);
  const splashes = cards(MAX.splashes, 6, SPLASH_VERT, SPLASH_FRAG);
  const flakeSize = { value: 1 }, flakeSpeed = { value: 1.1 }, flakeSky = { value: new THREE.Color() };
  const flakes = cards(MAX.flakes, 7, FLAKE_VERT, FLAKE_FRAG, { uSize: flakeSize, uSpeed: flakeSpeed, uSky: flakeSky });
  const embers = cards(1400, 7, EMBER_VERT, EMBER_FRAG, {}, THREE.AdditiveBlending);

  const veils = [19, 41].map((radius, i) => {
    const geo = new THREE.CylinderGeometry(radius, radius, 32, 40, 1, true);
    const amount = { value: 0 };
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide,
      uniforms: { ...shared, uAmount: amount, uRadius: { value: radius } },
      vertexShader: 'varying vec3 vPlace; void main() { vPlace = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: VEIL_FRAG,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5 - i;
    mesh.visible = false;
    group.add(mesh);
    kept.push(geo, mat);
    return { mesh, amount };
  });

  // ---- Lightning: one stroke, made anew for every strike ----
  const at = new Float32Array(SEGMENTS * 12), next = new Float32Array(SEGMENTS * 12), look = new Float32Array(SEGMENTS * 12), idx = new Uint16Array(SEGMENTS * 6);
  for (let i = 0; i < SEGMENTS; i++) {
    look.set([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], i * 12);
    idx.set([0, 1, 2, 0, 2, 3].map((k) => k + i * 4), i * 6);
  }
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(at, 3));
  boltGeo.setAttribute('aNext', new THREE.BufferAttribute(next, 3));
  boltGeo.setAttribute('aLook', new THREE.BufferAttribute(look, 3));
  boltGeo.setIndex(new THREE.BufferAttribute(idx, 1));
  const boltPower = { value: 0 };
  const boltMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uPixel: shared.uPixel, uPower: boltPower }, vertexShader: BOLT_VERT, fragmentShader: BOLT_FRAG });
  const boltMesh = new THREE.Mesh(boltGeo, boltMat);
  boltMesh.frustumCulled = false;
  boltMesh.visible = false;
  boltMesh.renderOrder = 4;
  group.add(boltMesh);
  kept.push(boltGeo, boltMat);

  const bolt = { power: 0, from: new THREE.Vector3(0, 1, 0), away: 0, count: 0 };
  const wind = { x: 0, z: 0 };
  let used = 0, since = 99, seenFlash = 0, inSight = false;
  let strokes: { at: number; bright: number }[] = [];
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), ahead = new THREE.Vector3();

  const branch = (from: THREE.Vector3, to: THREE.Vector3, wide: number, depth: number): void => {
    const steps = depth === 0 ? 46 : 12 + Math.floor(Math.random() * 10), span = from.distanceTo(to) / steps;
    const a = from.clone(), b = new THREE.Vector3();
    let bend = 0, lean = 0;
    for (let i = 1; i <= steps && used < SEGMENTS; i++) {
      bend = bend * 0.72 + (Math.random() - 0.5) * span * 1.5;
      lean = lean * 0.72 + (Math.random() - 0.5) * span * 1.5;
      b.lerpVectors(from, to, i / steps);
      b.x += bend * (1 - i / steps) + (Math.random() - 0.5) * span * 0.7;
      b.z += lean * (1 - i / steps) + (Math.random() - 0.5) * span * 0.7;
      b.y += (Math.random() - 0.5) * span * 0.5;
      const w = wide * (depth === 0 ? 1 : 1 - 0.8 * (i / steps));
      for (let k = 0; k < 4; k++) {
        const o = (used * 4 + k) * 3;
        at.set([a.x, a.y, a.z], o);
        next.set([b.x, b.y, b.z], o);
        look[o + 2] = w;
      }
      used++;
      if (depth < 2 && i > 3 && i < steps - 4 && Math.random() < (depth === 0 ? 0.17 : 0.1)) {
        const off = new THREE.Vector3((Math.random() - 0.5) * 1.6, -0.55 - Math.random() * 0.6, (Math.random() - 0.5) * 1.6).multiplyScalar(span * (8 + Math.random() * 9));
        branch(b.clone(), b.clone().add(off), w * 0.42, depth + 1);
      }
      a.copy(b);
    }
  };
  const strike = (camera: THREE.PerspectiveCamera): void => {
    // two of three fall where the player is looking
    camera.getWorldDirection(ahead);
    const facing = Math.atan2(ahead.x, ahead.z);
    inSight = Math.random() < 0.68;
    const turn = inSight ? facing + (Math.random() - 0.5) * 0.95 : facing + Math.PI + (Math.random() - 0.5) * 3.4;
    const away = Math.random() < 0.5 ? 60 + Math.random() * 60 : 150 + Math.random() * 130; // in front of the mountains or behind them
    p1.set(camera.position.x + Math.sin(turn) * away, camera.position.y - 14, camera.position.z + Math.cos(turn) * away);
    p0.set(p1.x + (Math.random() - 0.5) * 60, camera.position.y + 62 + away * 0.26, p1.z + (Math.random() - 0.5) * 60);
    used = 0;
    branch(p0, p1, (0.34 + Math.random() * 0.16) * Math.min(1, 0.3 + away / 215), 0);
    boltGeo.setDrawRange(0, used * 6);
    for (const name of ['position', 'aNext', 'aLook']) boltGeo.attributes[name].needsUpdate = true;
    bolt.from.subVectors(p0, camera.position).setY(0).normalize().setY(0.75).normalize();
    bolt.away = away;
    bolt.count++;
    strokes = [{ at: 0, bright: 0.75 + Math.random() * 0.25 }];
    // never more than three flashes in a second: more can harm people who are sensitive to flicker
    for (let t = 0.07 + Math.random() * 0.06, n = 1 + Math.floor(Math.random() * 2); n > 0; n--, t += 0.06 + Math.random() * 0.12) strokes.push({ at: t, bright: 0.45 + Math.random() * 0.55 });
    since = 0;
  };

  return {
    group,
    wind,
    bolt,
    setAmounts(a) {
      drops.geo.instanceCount = Math.min(MAX.drops, a.drops);
      splashes.geo.instanceCount = Math.min(MAX.splashes, a.splashes);
      flakes.geo.instanceCount = Math.min(MAX.flakes, a.flakes);
    },
    update(dt, elapsed, camera, air, height) {
      const rain = air.precipitation === 'rain' ? air.fall : 0, snow = air.precipitation === 'snow' ? air.fall : 0, ash = air.precipitation === 'ash' ? air.fall : 0;
      // wind: a breeze that grows with the weather, in slow gusts
      const gust = 0.5 + 0.5 * Math.sin(elapsed * 0.31 + 1.4 * Math.sin(elapsed * 0.13)) , stormy = Math.max(0, rain - 0.7) / 0.3, blow = rain * 1.1 + snow * 1.3 + stormy * 2.4 + 0.25;
      const speed = blow * (0.55 + 0.85 * gust);
      wind.x = 0.92 * speed;
      wind.z = 0.38 * speed;

      camera.getWorldPosition(shared.uCam.value);
      camera.getWorldDirection(shared.uAhead.value).setY(0).normalize();
      shared.uTime.value = elapsed % 3600;
      shared.uDrift.value.x += wind.x * dt;
      shared.uDrift.value.y += wind.z * dt;
      shared.uWind.value.set(wind.x, 0, wind.z);
      shared.uPixel.value.set(height * camera.aspect, height);

      if (air.flash > seenFlash + 0.3 && since > 2.5) strike(camera);
      seenFlash = air.flash;
      since += dt;
      let power = 0;
      for (const s of strokes) if (since >= s.at) power = Math.max(power, s.bright * Math.exp(-(since - s.at) * 17));
      if (since > 1.2) power = 0;
      bolt.power = power < 0.01 ? 0 : power;
      boltPower.value = Math.min(1, power * 1.6);
      boltMesh.visible = power > 0.02;

      skyLight(shared.uSky.value, air, power * 1.4);
      drops.set(rain > 0.01 ? Math.min(1, 0.12 + rain * 0.88) : 0);
      splashes.set(rain > 0.01 ? Math.min(1, 0.1 + rain * 0.9) : 0);
      for (const v of veils) {
        v.amount.value = rain;
        v.mesh.visible = rain > 0.05;
        v.mesh.position.copy(shared.uCam.value);
      }
      flakes.set(snow > 0.01 ? snow : ash * 0.35);
      if (snow > 0.01) {
        flakeSky.value.copy(shared.uSky.value).multiplyScalar(1.25);
        const dark = 1 - air.daylight;
        flakeSky.value.r += dark * 0.055;
        flakeSky.value.g += dark * 0.07;
        flakeSky.value.b += dark * 0.1;
        flakeSize.value = 1.25;
        flakeSpeed.value = 1.15;
      } else if (ash > 0.01) {
        flakeSky.value.copy(shared.uSky.value).multiplyScalar(0.34);
        flakeSize.value = 0.62;
        flakeSpeed.value = 0.5;
      }
      embers.set(Math.min(1, ash * 1.4));
    },
    dispose() {
      group.removeFromParent();
      for (const k of kept) k.dispose();
    },
  };
}
