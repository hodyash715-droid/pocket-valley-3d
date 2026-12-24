import type { AudioEngineAPI } from '../types/game';
import type { Footfall } from '../models/people/person';
import type { Ground, Heard, Soundscape } from '../world/soundscape';
import { createLayer, createLoader, type Layer, type Load } from './recordings';

/**
 * Computers: what the valley sounds like. Real recordings (public domain, see CREDITS.md) of birds, crickets,
 * frogs, owls and gulls, of water and fire, and of steps on every kind of ground. They follow the place, the
 * hour and the weather; world/soundscape.ts knows what is where. Nothing is loaded before it is first needed.
 */
const FILES = import.meta.glob('../assets/nature/hd-*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const urlOf = (name: string): string | undefined => FILES[`../assets/nature/hd-${name}.mp3`];

/** The steps of one ground stand in one file, one every 0.6 s; the foot comes down 0.03 s into its place. */
const SLOT = 0.6;
const STEPS: Record<Ground | 'wet', number> = { grass: 6, path: 6, stone: 6, wood: 6, snow: 6, grit: 4, mud: 5, wet: 6 };
const LOUD: Record<Ground, number> = { grass: 0.62, path: 0.8, stone: 0.9, wood: 0.85, snow: 0.85, grit: 0.75, mud: 0.75 };

export interface WorldHeard {
  scene: Soundscape;
  /** Where the ears are, and which way is right (a unit vector on the ground). */
  x: number;
  z: number;
  rightX: number;
  rightZ: number;
  /** 0 = night, 1 = day. */
  daylight: number;
  hour: number;
  /** 0 to 1, whatever falls. */
  fall: number;
  /** Metres a second. */
  wind: number;
  /** How far nature steps back behind the game, 0 to 1. */
  level: number;
}

export interface WorldSound {
  update(dt: number, heard: WorldHeard): void;
  /** A foot comes down; `wet` 0 to 1 is the water that stands on the ground. */
  step(foot: Footfall, ground: Ground, wet: number): void;
  dispose(): void;
}

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const ease = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Full beside the source, half as loud `half` metres away, gone at `end`. */
const near = (away: number, half: number, end: number): number => (1 / (1 + (away / half) ** 1.5)) * (1 - ease(end * 0.55, end, away));

export function createWorldSound(audio: AudioEngineAPI): WorldSound {
  let ctx: AudioContext | null = null;
  let gone = false;
  let load: Load = () => Promise.resolve(null);

  /** A layer that also has a place: left, right, or all round when it is close. */
  const placed = (c: AudioContext, name: string, into: AudioNode): Layer & { from(side: number): void } => {
    const pan = c.createStereoPanner();
    pan.connect(into);
    const layer = createLayer(c, load, name, pan);
    return { ...layer, from: (side) => void pan.pan.setTargetAtTime(side, c.currentTime, 0.25) };
  };

  const build = (c: AudioContext, out: AudioNode) => {
    load = createLoader(c, urlOf);
    const all = c.createGain();
    all.gain.value = 0;
    all.connect(out);
    const feet = c.createGain();
    feet.gain.value = 0.66;
    feet.connect(out);
    return {
      all,
      feet,
      birds: createLayer(c, load, 'birds-open', all),
      wood: createLayer(c, load, 'birds-wood', all),
      crickets: createLayer(c, load, 'crickets', all),
      frogs: createLayer(c, load, 'frogs', all),
      lap: placed(c, 'lap', all),
      waves: placed(c, 'waves', all),
      fountain: placed(c, 'fountain', all),
      mill: placed(c, 'fountain', all),
      fire: placed(c, 'fire', all),
    };
  };
  let mix: ReturnType<typeof build> | null = null;
  let waited = 0, level = 0, listener: WorldHeard | null = null;
  let nextOwl = 14, nextGull = 6, lastStep = -1, playing = 0;

  const away = (): void => {
    if (document.hidden && ctx && mix) {
      level = 0;
      mix.all.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    }
  };
  document.addEventListener('visibilitychange', away);

  const sideOf = (h: { x: number; z: number }, wide: number): number => {
    if (!listener) return 0;
    const dx = h.x - listener.x, dz = h.z - listener.z;
    return Math.max(-0.8, Math.min(0.8, (dx * listener.rightX + dz * listener.rightZ) / Math.max(wide, Math.hypot(dx, dz))));
  };

  /** One call of an animal somewhere out there: the farther, the softer and duller. */
  const call = (name: string, loud: number, far: number, wait = 0): void => {
    void load(name).then((buffer) => {
      if (!buffer || !ctx || !mix || gone) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = 0.93 + Math.random() * 0.13;
      const air = ctx.createBiquadFilter();
      air.type = 'lowpass';
      air.frequency.value = 9000 * Math.pow(0.2, far);
      const gain = ctx.createGain();
      gain.gain.value = loud * (1 - 0.65 * far);
      const from = ctx.createStereoPanner();
      from.pan.value = Math.random() * 1.5 - 0.75;
      source.connect(air).connect(gain).connect(from).connect(mix.all);
      source.start(ctx.currentTime + wait);
      source.onended = () => from.disconnect();
    });
  };

  const tread = (name: Ground | 'wet', gain: number, rate: number, pan: number, wait: number): void => {
    void load(`step-${name}`).then((buffer) => {
      if (!buffer || !ctx || !mix || gone) return;
      let pick = Math.floor(Math.random() * STEPS[name]);
      // never the same step twice in a row
      if (pick === lastStep) pick = (pick + 1) % STEPS[name];
      if (name !== 'wet') lastStep = pick;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
      const loud = ctx.createGain();
      loud.gain.value = gain * (0.85 + Math.random() * 0.3);
      const from = ctx.createStereoPanner();
      from.pan.value = pan;
      source.connect(loud).connect(from).connect(mix.feet);
      source.start(ctx.currentTime + wait, pick * SLOT + 0.022, SLOT - 0.05);
      playing++;
      source.onended = () => {
        playing--;
        from.disconnect();
      };
    });
  };

  return {
    update(dt, heard) {
      if (gone) return;
      listener = heard;
      if (!mix) {
        // the browser allows sound only after the first key or click
        const air = audio.openAir();
        if (!air) return;
        ctx = air.ctx;
        mix = build(ctx, air.out);
      }
      waited += dt;
      if (waited < 0.15 || !ctx || ctx.state !== 'running') return;
      const step = waited, now = ctx.currentTime;
      waited = 0;
      const silent = audio.isMuted() || document.hidden;
      const want = silent ? 0 : heard.level;
      if (Math.abs(want - level) > 0.01) {
        level = want;
        mix.all.gain.setTargetAtTime(want, now, 0.5);
      }
      if (silent) return; // a muted game does not fetch what it will not play
      const { voices, lake, sea, fountain, mill, fire } = heard.scene;
      const day = ease(0.25, 0.75, heard.daylight), night = 1 - ease(0.05, 0.4, heard.daylight);
      // crickets and frogs begin before it is dark
      const dusk = 1 - ease(0.15, 0.7, heard.daylight);
      // they all sing at sunrise, some rest at noon, and few sing in the rain
      const chorus = 0.72 + 0.4 * (1 - ease(1.5, 4, Math.abs(heard.hour - 6.8))) + 0.18 * (1 - ease(1, 2.6, Math.abs(heard.hour - 18.2)));
      const dry = 1 - ease(0.03, 0.55, heard.fall);
      mix.birds.set(voices.birds * day * chorus * (0.12 + 0.88 * dry) * 1.25, step, 1.6);
      mix.wood.set(voices.wood * day * chorus * (0.12 + 0.88 * dry) * 0.95, step, 1.6);
      mix.crickets.set(voices.crickets * dusk * dry * 0.6, step, 1.8);
      mix.frogs.set(voices.frogs * Math.max(dusk, 0.2, 0.5 * ease(0.1, 0.5, heard.fall)) * 1.2, step, 1.8);

      const put = (layer: Layer & { from(side: number): void }, h: Heard, gain: number, wide: number, rate = 1): void => {
        layer.set(gain, step, 0.45, rate);
        if (gain > 0) layer.from(sideOf(h, wide) * ease(0, wide, h.away));
      };
      put(mix.lap, lake, near(lake.away, 5, 24) * (0.55 + 0.12 * heard.wind) * 1.15, 9);
      put(mix.waves, sea, sea.away > 400 ? 0 : near(sea.away, 12, 90) * (0.6 + 0.08 * heard.wind) * 0.85, 26);
      put(mix.fountain, fountain, near(fountain.away, 3.6, 26) * 0.95, 5);
      put(mix.mill, mill, near(mill.away, 5, 28) * 0.8, 6, 0.82);
      put(mix.fire, fire, near(fire.away, 2.6, 15) * 1.7, 4);

      if (level > 0.5) {
        if (voices.owls > 0 && night > 0.6 && dry > 0.6 && (nextOwl -= step) < 0) {
          nextOwl = (22 + Math.random() * 40) / Math.max(0.3, voices.owls);
          const far = 0.25 + Math.random() * 0.75;
          call(Math.random() < 0.5 ? 'owl-1' : 'owl-2', 0.42, far);
        }
        if (voices.gulls > 0 && day > 0.4 && heard.fall < 0.4 && (nextGull -= step) < 0) {
          nextGull = (5 + Math.random() * 16) / Math.max(0.25, voices.gulls);
          const far = 0.2 + Math.random() * 0.8;
          for (let i = 0, wait = 0; i < 1 + Math.random() * 3; i++, wait += 0.55 + Math.random() * 0.5) call(`gull-${1 + Math.floor(Math.random() * 4)}`, 0.26, far, wait);
        }
      }
    },
    step(foot, ground, wet) {
      if (!ctx || !mix || !listener || ctx.state !== 'running' || playing > 14 || audio.isMuted() || document.hidden) return;
      const away = foot.player ? 0 : Math.hypot(foot.x - listener.x, foot.z - listener.z);
      const loud = foot.force * LOUD[ground] * (foot.player ? 1 : 0.7 * near(away, 4, 18));
      if (loud < 0.02) return;
      const pan = foot.player ? (Math.random() - 0.5) * 0.16 : sideOf(foot, 2);
      const rate = foot.landing ? 0.86 : 1;
      tread(ground, loud, rate, pan, 0);
      if (foot.landing) tread(ground, loud * 0.8, rate, pan, 0.045);
      if (wet > 0.08) tread('wet', loud * ease(0.05, 0.8, wet) * (ground === 'grass' || ground === 'mud' ? 0.5 : 0.75), 1, pan, 0);
    },
    dispose() {
      gone = true;
      document.removeEventListener('visibilitychange', away);
      if (mix) {
        for (const l of [mix.birds, mix.wood, mix.crickets, mix.frogs, mix.lap, mix.waves, mix.fountain, mix.mill, mix.fire]) l.stop();
        mix.all.disconnect();
        mix.feet.disconnect();
      }
      mix = null;
    },
  };
}
