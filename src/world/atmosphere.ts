import * as THREE from 'three';
import { REALISTIC } from '../rendering/quality';
import type { ZoneId } from '../types/game';

/*
 * The valley's clock and weather. One game day lasts DAY_SECONDS of play; the sun and moon move
 * across the sky, every light and sky colour follows a keyframed palette, and the weather drifts
 * between clear, cloudy, rain and storm. Nothing here touches the scene: world/index.ts reads the
 * state each frame and applies it to lights, fog, sky, lamps and particles.
 */

export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'storm';
export type Precipitation = 'rain' | 'snow' | 'none';

/** Real seconds for one full day and night. */
export const DAY_SECONDS = 600;
export const NIGHT_START = 20.5;
export const NIGHT_END = 5.0;

export function isNightHour(hour: number): boolean {
  return hour >= NIGHT_START || hour < NIGHT_END;
}

export interface AtmosphereState {
  hour: number;
  /** 1 in full daylight, 0 in deep night. */
  daylight: number;
  /** How strongly lamps, windows and fireflies glow (0 by day, 1 at night or in a storm). */
  lamps: number;
  sunDir: THREE.Vector3;
  moonDir: THREE.Vector3;
  /** Direction towards whichever body lights the world and casts shadows. */
  lightDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  fogColor: THREE.Color;
  fogNear: number;
  fogFar: number;
  zenith: THREE.Color;
  mid: THREE.Color;
  horizon: THREE.Color;
  warm: THREE.Color;
  haze: THREE.Color;
  cloudTop: THREE.Color;
  cloudUnder: THREE.Color;
  /** Multiplier for unlit water colour. */
  waterLight: THREE.Color;
  /** Colour grade applied by the post-processing pass. */
  grade: THREE.Color;
  sunGlow: number;
  moonGlow: number;
  stars: number;
  exposure: number;
  envIntensity: number;
  bloomBoost: number;
  weather: WeatherKind;
  overcast: number;
  /** Strength of falling rain or snow right now (0..1), and which one falls here. */
  fall: number;
  precipitation: Precipitation;
  /** Lightning flash, 1 at the strike and fading within half a second. */
  flash: number;
}

interface Key {
  h: number;
  zenith: number; mid: number; horizon: number; warm: number; haze: number;
  light: number; lightI: number;
  hemiSky: number; hemiGround: number; hemiI: number;
  rim: number; rimI: number;
  fog: number;
  cloudTop: number; cloudUnder: number;
  water: number;
  grade: [number, number, number];
  exposure: number; env: number; bloom: number; stars: number; sunGlow: number;
}

const NIGHT: Omit<Key, 'h'> = {
  zenith: 0x050b24, mid: 0x0b1840, horizon: 0x1b2d5e, warm: 0x2a3a6e, haze: 0x0e1a33,
  light: 0x9db8ff, lightI: 0.42,
  hemiSky: 0x4f6cb4, hemiGround: 0x1e2c3e, hemiI: 0.4,
  rim: 0x5f7fd0, rimI: 0.2,
  fog: 0x16264a,
  cloudTop: 0x55648f, cloudUnder: 0x1c2647,
  water: 0x39508c,
  grade: [0.88, 0.94, 1.12],
  exposure: 1.04, env: 0.24, bloom: 0.16, stars: 1, sunGlow: 0,
};
const DAY: Omit<Key, 'h'> = {
  zenith: 0x145cd6, mid: 0x47a8f5, horizon: 0xade0fc, warm: 0xfae3b8, haze: 0x8fc7b8,
  light: 0xfff3d4, lightI: 1.48,
  hemiSky: 0xc2e8ff, hemiGround: 0x6ba353, hemiI: 0.62,
  rim: 0x8bcaff, rimI: 0.34,
  fog: 0xb7e4ff,
  cloudTop: 0xe6e3d9, cloudUnder: 0x8fb8e6,
  water: 0xffffff,
  grade: [1, 1, 1],
  exposure: 1.06, env: 0.72, bloom: 0, stars: 0, sunGlow: 1,
};

const KEYS: Key[] = [
  { h: 0, ...NIGHT },
  { h: 4.6, ...NIGHT },
  {
    h: 5.9,
    zenith: 0x27407f, mid: 0x6d7fc0, horizon: 0xf6b08a, warm: 0xffb070, haze: 0x8a7f92,
    light: 0xffb37a, lightI: 0.6,
    hemiSky: 0x9aa6d8, hemiGround: 0x4a4a52, hemiI: 0.48,
    rim: 0x8f9be0, rimI: 0.24,
    fog: 0xd3a596,
    cloudTop: 0xffc9a8, cloudUnder: 0x6a6a9a,
    water: 0xb9a9c4,
    grade: [1.06, 0.98, 0.95],
    exposure: 1.05, env: 0.42, bloom: 0.08, stars: 0.2, sunGlow: 0.8,
  },
  {
    h: 7.4,
    ...DAY,
    horizon: 0xc9e2f2, warm: 0xffd9a6, light: 0xffe6bd, lightI: 1.25, fog: 0xc4e0f2, env: 0.62,
    cloudTop: 0xf3e3cf, grade: [1.03, 1, 0.97],
  },
  { h: 9, ...DAY },
  { h: 16, ...DAY },
  {
    h: 17.8,
    ...DAY,
    zenith: 0x2a5fc0, mid: 0x7fb0e8, horizon: 0xffd9a0, warm: 0xffc070, haze: 0xa9a590,
    light: 0xffd49a, lightI: 1.28,
    hemiSky: 0xd6dcf2, hemiGround: 0x7a8a52, hemiI: 0.58,
    fog: 0xecd6b8,
    cloudTop: 0xffe2b8, cloudUnder: 0x8a94c8,
    water: 0xf2dcc4,
    grade: [1.06, 1, 0.93],
    env: 0.62, bloom: 0.04,
  },
  {
    h: 19.2,
    zenith: 0x2b3f8f, mid: 0x8a6fb5, horizon: 0xff9a5c, warm: 0xff7a3c, haze: 0x7a5a6a,
    light: 0xff9a5c, lightI: 0.82,
    hemiSky: 0xc79ad0, hemiGround: 0x5a4a4a, hemiI: 0.5,
    rim: 0xb08ad8, rimI: 0.28,
    fog: 0xd49a88,
    cloudTop: 0xffb08a, cloudUnder: 0x5a4f8a,
    water: 0xc79a9a,
    grade: [1.1, 0.97, 0.9],
    exposure: 1.05, env: 0.44, bloom: 0.1, stars: 0.08, sunGlow: 0.9,
  },
  {
    h: 20.4,
    zenith: 0x0d1a48, mid: 0x2a3a7a, horizon: 0x6a4f8a, warm: 0x9a5a6a, haze: 0x1c2444,
    light: 0x8fa8f0, lightI: 0.34,
    hemiSky: 0x6078c0, hemiGround: 0x222c40, hemiI: 0.44,
    rim: 0x6f84d4, rimI: 0.2,
    fog: 0x2c3566,
    cloudTop: 0x6a6a9a, cloudUnder: 0x24294f,
    water: 0x4a5a94,
    grade: [0.93, 0.94, 1.08],
    exposure: 1.04, env: 0.28, bloom: 0.14, stars: 0.7, sunGlow: 0.1,
  },
  { h: 21.6, ...NIGHT },
  { h: 24, ...NIGHT },
];

const COLOR_FIELDS = ['zenith', 'mid', 'horizon', 'warm', 'haze', 'hemiSky', 'hemiGround', 'fog', 'cloudTop', 'cloudUnder'] as const;

const ca = new THREE.Color();
const cb = new THREE.Color();
function mixHex(out: THREE.Color, a: number, b: number, t: number): THREE.Color {
  return out.copy(ca.setHex(a)).lerp(cb.setHex(b), t);
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Zones where water never falls as rain. */
function precipitationFor(zone: ZoneId): Precipitation {
  if (zone === 'ember-pass' || zone === 'ember-hall') return 'none'; // the ember country is dry
  if (zone === 'sunwell-oasis' || zone === 'amber-dunes' || zone === 'echo-canyon' || zone === 'sun-hall') return 'none'; // so is the desert
  if (zone === 'whisper-grotto' || zone === 'pearl-hall') return 'none'; // under the rock
  if (zone === 'diggleby' || zone === 'toadstool-wood' || zone === 'stillmere' || zone === 'ring-hall') return 'none'; // so is all of Umber Hollow
  if (zone === 'feathergate' || zone === 'marble-spans' || zone === 'rime-gardens' || zone === 'loft-hall') return 'none'; // Loftwhistle is above all weather
  if (zone === 'cloud-summit' || zone === 'starfall-plateau' || zone.startsWith('frostveil')) return 'snow';
  return 'rain';
}

export interface Atmosphere {
  state: AtmosphereState;
  update(dt: number, zone: ZoneId): void;
  setHour(hour: number): void;
  /** Forces a weather; pass null to hand control back to the sky. `instant` skips the slow change. */
  setWeather(kind: WeatherKind | null, instant?: boolean): void;
  /** Stops or restarts the clock (the title screen keeps a fixed morning). */
  setPaused(paused: boolean): void;
}

export function createAtmosphere(startHour = 9): Atmosphere {
  const state: AtmosphereState = {
    hour: startHour,
    daylight: 1,
    lamps: 0,
    sunDir: new THREE.Vector3(0.4, 0.8, 0.45).normalize(),
    moonDir: new THREE.Vector3(-0.4, 0.8, -0.3).normalize(),
    lightDir: new THREE.Vector3(0.4, 0.8, 0.45).normalize(),
    sunColor: new THREE.Color(), sunIntensity: 1,
    hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), hemiIntensity: 0.6,
    rimColor: new THREE.Color(), rimIntensity: 0.3,
    fogColor: new THREE.Color(), fogNear: 52, fogFar: 155,
    zenith: new THREE.Color(), mid: new THREE.Color(), horizon: new THREE.Color(), warm: new THREE.Color(), haze: new THREE.Color(),
    cloudTop: new THREE.Color(), cloudUnder: new THREE.Color(),
    waterLight: new THREE.Color(1, 1, 1),
    grade: new THREE.Color(1, 1, 1),
    sunGlow: 1, moonGlow: 0, stars: 0,
    exposure: 1.06, envIntensity: 0.72, bloomBoost: 0,
    weather: 'clear', overcast: 0, fall: 0, precipitation: 'rain', flash: 0,
  };

  let paused = false;
  let forced: WeatherKind | null = null;
  let weatherTimer = 70 + Math.random() * 80;
  let rainLevel = 0;
  let nextStrike = 6;
  const grey = new THREE.Color();
  const storm = new THREE.Color(0x56606e);

  const pickWeather = (): WeatherKind => {
    const r = Math.random();
    if (r < 0.52) return 'clear';
    if (r < 0.74) return 'cloudy';
    if (r < 0.93) return 'rain';
    return 'storm';
  };

  const compute = (zone: ZoneId, dt: number): void => {
    const hour = ((state.hour % 24) + 24) % 24;
    state.hour = hour;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].h <= hour) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const t = smooth(a.h, b.h, hour);
    const num = (k: 'lightI' | 'hemiI' | 'rimI' | 'exposure' | 'env' | 'bloom' | 'stars' | 'sunGlow') => a[k] + (b[k] - a[k]) * t;

    for (const f of COLOR_FIELDS) {
      const target = f === 'fog' ? state.fogColor : state[f as Exclude<typeof f, 'fog'>];
      mixHex(target, a[f], b[f], t);
    }
    mixHex(state.sunColor, a.light, b.light, t);
    mixHex(state.rimColor, a.rim, b.rim, t);
    mixHex(state.waterLight, a.water, b.water, t);
    state.grade.setRGB(a.grade[0] + (b.grade[0] - a.grade[0]) * t, a.grade[1] + (b.grade[1] - a.grade[1]) * t, a.grade[2] + (b.grade[2] - a.grade[2]) * t);
    state.sunIntensity = num('lightI');
    state.hemiIntensity = num('hemiI');
    state.rimIntensity = num('rimI');
    state.exposure = num('exposure');
    state.envIntensity = num('env');
    state.bloomBoost = num('bloom');
    state.stars = num('stars');
    state.sunGlow = num('sunGlow');
    state.daylight = 1 - state.stars;

    // Sun: rises in the east (+x) at 6, stands south of overhead at noon, sets in the west at 18.
    const sunAngle = ((hour - 6) / 12) * Math.PI;
    state.sunDir.set(Math.cos(sunAngle) * 0.82, Math.sin(sunAngle), 0.42).normalize();
    const moonAngle = (((hour - 18 + 24) % 24) / 12) * Math.PI;
    state.moonDir.set(Math.cos(moonAngle) * 0.7, Math.sin(moonAngle) * 0.9 + 0.12, -0.36).normalize();
    state.moonGlow = smooth(0.02, 0.2, state.moonDir.y) * (1 - smooth(0.0, 0.18, state.sunDir.y));

    // The shadow light follows the sun while it is up, then the moon. Its strength dips to
    // nothing at the hand-over so shadows never visibly jump from one side to the other.
    const SWITCH = 0.06;
    const useSun = state.sunDir.y > SWITCH;
    state.lightDir.copy(useSun ? state.sunDir : state.moonDir);
    state.lightDir.y = Math.max(state.lightDir.y, 0.34); // no endless shadows at dawn and dusk
    state.lightDir.normalize();
    state.sunIntensity *= smooth(0, 0.09, Math.abs(state.sunDir.y - SWITCH));

    // ---- Weather ----
    if (!paused) {
      weatherTimer -= dt;
      if (weatherTimer <= 0 && !forced) {
        state.weather = pickWeather();
        weatherTimer = state.weather === 'clear' ? 110 + Math.random() * 130 : 60 + Math.random() * 80;
      }
    }
    if (forced) state.weather = forced;
    const wantOvercast = state.weather === 'clear' ? 0 : state.weather === 'cloudy' ? 0.55 : state.weather === 'rain' ? 0.85 : 1;
    const wantRain = state.weather === 'rain' ? 0.7 : state.weather === 'storm' ? 1 : 0;
    const ease = Math.min(1, dt / 9);
    state.overcast += (wantOvercast - state.overcast) * ease;
    rainLevel += (wantRain - rainLevel) * ease;

    state.precipitation = precipitationFor(zone);
    // The heights get flurries under any cloud.
    const base = state.precipitation === 'snow' ? state.overcast * 0.45 : 0;
    state.fall = state.precipitation === 'none' ? 0 : Math.min(1, Math.max(base, rainLevel));

    const oc = state.overcast;
    if (oc > 0.001) {
      const dim = 1 - oc * 0.5;
      for (const c of [state.zenith, state.mid, state.horizon, state.warm, state.haze, state.fogColor, state.cloudTop, state.cloudUnder]) {
        const l = c.r * 0.3 + c.g * 0.5 + c.b * 0.2;
        grey.setRGB(l, l * 1.02, l * 1.08).lerp(storm, 0.25 * state.daylight);
        c.lerp(grey, oc * 0.78).multiplyScalar(c === state.cloudTop || c === state.cloudUnder ? 1 - oc * 0.35 : 1 - oc * 0.12);
      }
      state.sunIntensity *= 1 - oc * 0.62;
      state.hemiIntensity *= 1 + oc * 0.12;
      state.sunGlow *= 1 - oc * 0.9;
      state.moonGlow *= 1 - oc * 0.85;
      state.stars *= 1 - oc;
      state.envIntensity *= dim;
      state.waterLight.multiplyScalar(1 - oc * 0.3);
      state.grade.lerp(grey.setRGB(0.94, 0.98, 1.04), oc * 0.6);
    }
    state.fogNear = 52 - oc * 14 - rainLevel * 14;
    state.fogFar = 155 - oc * 25 - rainLevel * 38;

    // Lightning: a bright flicker now and then while the storm is overhead.
    if (state.weather === 'storm' && rainLevel > 0.8 && state.precipitation === 'rain') {
      nextStrike -= dt;
      if (nextStrike <= 0) {
        state.flash = 1;
        nextStrike = 5 + Math.random() * 9;
      }
    }
    state.flash = Math.max(0, state.flash - dt * 2.6);
    // (computers draw the stroke itself, and its light comes from there)
    if (state.flash > 0.01 && !REALISTIC) {
      const f = state.flash * (0.6 + 0.4 * Math.sin(state.flash * 40));
      state.hemiIntensity += f * 1.5;
      state.exposure += f * 0.25;
    }

    state.lamps = Math.min(1, Math.max(1 - smooth(0.1, 0.55, state.daylight), oc > 0.8 ? (oc - 0.8) * 3 : 0));
  };

  compute('starter-town', 0);

  return {
    state,
    update(dt, zone) {
      if (!paused) state.hour += (dt * 24) / DAY_SECONDS;
      compute(zone, dt);
    },
    setHour(hour) {
      state.hour = hour;
    },
    setWeather(kind, instant) {
      forced = kind;
      if (kind) state.weather = kind;
      if (kind && instant) {
        state.overcast = kind === 'clear' ? 0 : kind === 'cloudy' ? 0.55 : kind === 'rain' ? 0.85 : 1;
        rainLevel = kind === 'rain' ? 0.7 : kind === 'storm' ? 1 : 0;
      }
    },
    setPaused(value) {
      paused = value;
    },
  };
}
