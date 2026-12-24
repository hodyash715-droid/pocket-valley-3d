import type { AudioEngineAPI } from '../types/game';
import { createLayer, createLoader, type Load } from './recordings';

/**
 * Computers: what the weather sounds like. Real recordings of rain, wind and thunder (public domain, see
 * CREDITS.md) follow the same numbers that draw the weather: how hard it rains, each gust, every stroke of
 * lightning. Nothing is loaded before it is first needed; a file that is missing is simply not heard.
 */
const FILES = import.meta.glob('../assets/weather/hd-*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const urlOf = (name: string): string | undefined => FILES[`../assets/weather/hd-${name}.mp3`];

const NEAR = [1, 2, 3, 4, 5].map((n) => `thunder-near-${n}`);
const FAR = [1, 2, 3, 4].map((n) => `thunder-far-${n}`);
/** The world is a small one: thunder comes as if the strokes were this many times farther away. */
const STRETCH = 3.2;

export interface WeatherHeard {
  /** 0 to 1. */
  rain: number;
  snow: number;
  /** Metres a second, with its gusts. */
  wind: number;
  /** 0 = open sky, 1 = under a roof. */
  cover: number;
  /** How far the weather steps back behind the game, 0 to 1 (a battle is louder than the rain). */
  level: number;
}

export interface WeatherSound {
  update(dt: number, heard: WeatherHeard): void;
  /** A stroke of lightning so many metres away; side -1 = left, 1 = right. */
  thunder(metres: number, side: number): void;
  dispose(): void;
}

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const ease = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function createWeatherSound(audio: AudioEngineAPI): WeatherSound {
  let ctx: AudioContext | null = null;
  let gone = false;
  let load: Load = () => Promise.resolve(null);

  const build = (out: AudioNode) => {
    const c = ctx!;
    load = createLoader(c, urlOf);
    const makeLayer = (name: string, into: AudioNode) => createLayer(c, load, name, into);
    const all = c.createGain();
    all.gain.value = 0;
    all.connect(out);
    // rain and wind step back for a moment when thunder rolls over them, as they do for the ear
    const bed = c.createGain();
    bed.connect(all);
    // a roof takes the hiss of the rain away and leaves its drumming
    const roof = c.createBiquadFilter();
    roof.type = 'lowpass';
    roof.frequency.value = 18000;
    roof.Q.value = 0.4;
    roof.connect(bed);
    const whistle = c.createBiquadFilter();
    whistle.type = 'lowpass';
    whistle.frequency.value = 600;
    whistle.Q.value = 0.5;
    whistle.connect(bed);
    return {
      all,
      bed,
      roof,
      whistle,
      soft: makeLayer('rain-soft', roof),
      hard: makeLayer('rain-hard', roof),
      drum: makeLayer('rain-roof', bed),
      breeze: makeLayer('wind-breeze', bed),
      howl: makeLayer('wind-howl', whistle),
    };
  };
  let mix: ReturnType<typeof build> | null = null;
  let waited = 0, cover = 0, level = 0, ready = false;
  const rolling: { gain: GainNode; source: AudioBufferSourceNode }[] = [];
  let last = '';

  const away = (): void => {
    if (document.hidden && ctx && mix) {
      level = 0;
      mix.all.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    }
  };
  document.addEventListener('visibilitychange', away);

  return {
    update(dt, heard) {
      if (gone) return;
      if (!mix) {
        // the browser allows sound only after the first key or click
        const air = audio.openAir();
        if (!air) return;
        ctx = air.ctx;
        mix = build(air.out);
      }
      waited += dt;
      if (waited < 0.1 || !ctx || ctx.state !== 'running') return;
      const step = waited, now = ctx.currentTime;
      waited = 0;
      const silent = audio.isMuted() || document.hidden;
      const want = silent ? 0 : heard.level;
      if (Math.abs(want - level) > 0.01) {
        level = want;
        mix.all.gain.setTargetAtTime(want, now, 0.5);
      }
      if (silent && level === 0) return; // a muted game does not fetch what it will not play
      const rain = clamp(heard.rain), snow = clamp(heard.snow);
      cover += (clamp(heard.cover) - cover) * Math.min(1, step / 0.35);
      const open = 1 - 0.45 * cover;
      // a shower patters; the harder it falls, the more it becomes one great rush
      mix.soft.set(ease(0.02, 0.45, rain) * (1 - 0.45 * ease(0.6, 1, rain)) * 0.62 * open, step);
      mix.hard.set(Math.pow(ease(0.3, 1, rain), 1.25) * (0.4 + 0.02 * heard.wind) * open, step);
      mix.drum.set(ease(0.05, 0.9, rain) * cover * 0.45, step);
      mix.roof.frequency.setTargetAtTime(18000 * Math.pow(0.13, cover), now, 0.25);
      // snow is still, but its wind sings
      const blow = heard.wind + snow * 2.6, sing = ease(1.1, 5, blow);
      mix.breeze.set(Math.min(0.85, 0.05 + 0.28 * heard.wind) * (1 - 0.3 * cover), step, 0.6);
      mix.howl.set(sing * (0.42 + 0.36 * snow) * (1 - 0.35 * cover), step, 0.7, 0.93 + 0.14 * sing);
      mix.whistle.frequency.setTargetAtTime(420 + 4600 * sing * sing, now, 0.6);
      if (rain > 0.75 && !ready) {
        ready = true;
        for (const name of [...NEAR, ...FAR]) void load(name);
      }
    },
    thunder(metres, side) {
      if (!ctx || !mix || ctx.state !== 'running' || level === 0) return;
      const far = clamp((metres - 60) / 220);
      const delay = (metres * STRETCH) / 343;
      const names = (metres < 135 ? NEAR : FAR).filter((n) => n !== last);
      const name = (last = names[Math.floor(Math.random() * names.length)]);
      const due = ctx.currentTime + delay;
      void load(name).then((buffer) => {
        if (!buffer || !ctx || !mix || gone) return;
        const at = Math.max(ctx.currentTime, due);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = 0.9 + Math.random() * 0.17;
        // air and roofs swallow the sharp part of the crack
        const air = ctx.createBiquadFilter();
        air.type = 'lowpass';
        air.frequency.value = (13000 * Math.pow(0.16, far)) * (1 - 0.6 * cover);
        air.Q.value = 0.3;
        const gain = ctx.createGain();
        gain.gain.value = (metres < 135 ? 1.2 - 0.3 * far : 1.75 - 0.4 * far) * (1 - 0.25 * cover);
        const from = ctx.createStereoPanner();
        from.pan.value = Math.max(-0.75, Math.min(0.75, side * 0.75));
        source.connect(air).connect(gain).connect(from).connect(mix.all);
        source.start(at);
        mix.bed.gain.setTargetAtTime(0.62 + 0.2 * far, at, 0.06);
        mix.bed.gain.setTargetAtTime(1, at + 1.3, 0.9);
        // never more than three claps on top of each other
        while (rolling.length > 2) {
          const old = rolling.shift()!;
          old.gain.gain.setTargetAtTime(0, at, 0.5);
          old.source.stop(at + 3);
        }
        const mine = { gain, source };
        rolling.push(mine);
        source.onended = () => {
          const i = rolling.indexOf(mine);
          if (i >= 0) rolling.splice(i, 1);
          from.disconnect();
        };
      });
    },
    dispose() {
      gone = true;
      document.removeEventListener('visibilitychange', away);
      for (const r of rolling) r.source.stop();
      if (mix) {
        for (const l of [mix.soft, mix.hard, mix.drum, mix.breeze, mix.howl]) l.stop();
        mix.all.disconnect();
      }
      mix = null;
    },
  };
}
