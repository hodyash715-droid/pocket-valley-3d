import type { AudioEngineAPI, MoveDefinition } from '../types/game';
import { matterOf, voiceOf, type Blow, type CreatureSound, type Mood, type Spot } from './cries';
import { createLoader, type Load } from './recordings';
import { BLOWS, CRIES, type Take } from './takes';

/**
 * Computers: the voices of the creatures and the sounds of their attacks, all real recordings (public domain, see
 * CREDITS.md). A family has one animal's voice that deepens as it grows; an attack is heard as it leaves and as it
 * strikes. Every sound comes from where it happens, softer and duller from afar.
 */
const FILES = {
  ...(import.meta.glob('../assets/voices/hd-*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>),
  ...(import.meta.glob('../assets/blows/hd-*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>),
};
const urlOf = (name: string): string | undefined => FILES[`../assets/${name}.mp3`];
const voiceFile = (name: string): string => `voices/hd-${name}`;
const blowFile = (kind: string): string => `blows/hd-${kind}`;

/** A cry that is still being fetched is heard late, or, after this many seconds, not at all. */
const LATE = 0.7;

export interface Ears extends Spot {
  rightX: number;
  rightZ: number;
}

export interface CreatureEars extends CreatureSound {
  /** Every picture: where the ears are. */
  listen(ears: Ears): void;
  dispose(): void;
}

interface Tone {
  /** Whole call or short cry. */
  short: boolean;
  gain: number;
  /** Times the creature's own rate. */
  rate: number;
  /** Metres at which it is half as loud, and where it ends. */
  half: number;
  end: number;
}
const TONES: Record<Mood, Tone> = {
  call: { short: false, gain: 1.35, rate: 1, half: 13, end: 40 },
  soft: { short: true, gain: 0.6, rate: 1.04, half: 6, end: 18 },
  war: { short: false, gain: 1.4, rate: 0.94, half: 14, end: 60 },
  attack: { short: true, gain: 0.8, rate: 1, half: 14, end: 60 },
  hurt: { short: true, gain: 0.8, rate: 1.1, half: 14, end: 60 },
  startled: { short: true, gain: 0.95, rate: 1.14, half: 13, end: 40 },
  cheer: { short: false, gain: 0.85, rate: 1.05, half: 14, end: 60 },
  faint: { short: false, gain: 1.2, rate: 0.97, half: 14, end: 60 },
};

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const near = (away: number, half: number, end: number): number => (1 / (1 + (away / half) ** 1.5)) * clamp((end - away) / (end * 0.4));

export function createCreatureSound(audio: AudioEngineAPI): CreatureEars {
  let ctx: AudioContext | null = null;
  let out: GainNode | null = null;
  let gone = false;
  let ears: Ears = { x: 0, z: 0, rightX: 1, rightZ: 0 };
  let load: Load = () => Promise.resolve(null);
  const held = new Map<string, AudioBuffer>();
  const asked = new Set<string>();
  /** One creature has one throat: a new cry ends the one before. */
  const throats = new Map<string, () => void>();
  const last = new Map<string, number>();
  let playing = 0;

  const awake = (): boolean => {
    if (gone) return false;
    if (!ctx) {
      // the browser allows sound only after the first key or click
      const air = audio.openAir();
      if (!air) return false;
      ctx = air.ctx;
      out = ctx.createGain();
      out.connect(air.out);
      load = createLoader(ctx, urlOf);
    }
    return true;
  };
  const silent = (): boolean => audio.isMuted() || audio.getVolume() <= 0 || document.hidden;

  const fetchIt = (file: string): Promise<AudioBuffer | null> => {
    asked.add(file);
    return load(file).then((buffer) => {
      if (buffer) held.set(file, buffer);
      return buffer;
    });
  };

  /** Never the same take twice in a row. */
  const pick = (key: string, takes: Take[]): Take => {
    let i = Math.floor(Math.random() * takes.length);
    if (i === last.get(key)) i = (i + 1) % takes.length;
    last.set(key, i);
    return takes[i];
  };

  interface How {
    gain: number;
    rate: number;
    wait?: number;
    half?: number;
    end?: number;
    /** Hertz: nothing above it, for blows that do little. */
    dull?: number;
    /** The rate slides to this many times itself by the end, and the sound with it dies away. */
    sinks?: number;
  }
  const play = (buffer: AudioBuffer, take: Take, at: Spot, how: How): (() => void) | null => {
    if (!ctx || !out || playing > 26) return null;
    const dx = at.x - ears.x, dz = at.z - ears.z, away = Math.hypot(dx, dz);
    const loud = how.gain * near(away, how.half ?? 14, how.end ?? 60);
    if (loud < 0.012) return null;
    const start = ctx.currentTime + (how.wait ?? 0);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(how.rate, start);
    let seconds = take[1] / how.rate;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(loud, start);
    if (how.sinks) {
      seconds *= 2 / (1 + how.sinks);
      source.playbackRate.linearRampToValueAtTime(how.rate * how.sinks, start + seconds);
      gain.gain.setValueAtTime(loud, start + seconds * 0.45);
      gain.gain.linearRampToValueAtTime(loud * 0.25, start + seconds);
    }
    const air = ctx.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = Math.min(how.dull ?? 20000, 20000 * 0.16 ** clamp((away - 5) / 30));
    const from = ctx.createStereoPanner();
    from.pan.value = clamp((dx * ears.rightX + dz * ears.rightZ) / Math.max(7, away), -0.8, 0.8);
    source.connect(air).connect(gain).connect(from).connect(out);
    source.start(start, take[0], take[1]);
    playing++;
    source.onended = () => {
      playing--;
      from.disconnect();
    };
    return () => {
      if (!ctx) return;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      source.stop(ctx.currentTime + 0.15);
    };
  };

  /** One layer of an attack. Says whether the recording was there. */
  const strike = (kind: string, part: 'cast' | 'hit', at: Spot, how: How): boolean => {
    const buffer = held.get(blowFile(kind));
    if (!buffer) {
      if (!asked.has(blowFile(kind))) void fetchIt(blowFile(kind));
      return false;
    }
    play(buffer, pick(kind + part, BLOWS[kind][part]), at, { ...how, rate: how.rate * (0.95 + Math.random() * 0.1) });
    return true;
  };

  /** A great creature strikes deeper, a small one lighter. */
  const weight = (speciesId: string): number => clamp(0.55 + 0.45 * voiceOf(speciesId).rate, 0.85, 1.14);
  const force = (move: MoveDefinition): number => 0.72 + 0.3 * clamp((move.power - 35) / 65);

  return {
    listen(where) {
      ears = where;
    },
    ready(speciesId, moves = []) {
      if (!awake() || silent()) return;
      const voice = voiceOf(speciesId);
      const files = [voiceFile(voice.name)];
      if (voice.deep) files.push(voiceFile('beast'));
      if (moves.length) {
        for (const kind of ['normal', 'heavy', 'body', 'blast', ...moves.flatMap(matterOf)]) files.push(blowFile(kind));
      }
      for (const file of files) if (!asked.has(file)) void fetchIt(file);
    },
    cry(speciesId, mood, at, wait = 0) {
      if (!awake() || silent()) return;
      const voice = voiceOf(speciesId), tone = TONES[mood], now = ctx!.currentTime;
      void fetchIt(voiceFile(voice.name)).then((buffer) => {
        const late = ctx!.currentTime - now;
        if (!buffer || gone || late > LATE + wait) return;
        const kind = tone.short ? 'short' : 'call';
        const take = pick(voice.name + kind, CRIES[voice.name][kind]);
        const how: How = {
          gain: tone.gain,
          rate: voice.rate * tone.rate * (0.96 + Math.random() * 0.08),
          wait: Math.max(0, wait - late),
          half: tone.half,
          end: tone.end,
          sinks: mood === 'faint' ? 0.7 : undefined,
        };
        throats.get(speciesId)?.();
        const parts = [play(buffer, take, at, how)];
        const growl = voice.deep && !tone.short ? held.get(voiceFile('beast')) : undefined;
        if (growl) parts.push(play(growl, pick('growl', CRIES.beast.call), at, { ...how, gain: tone.gain * voice.deep, rate: voice.rate * 0.95 }));
        throats.set(speciesId, () => parts.forEach((stop) => stop?.()));
      });
    },
    cast(move, by, at) {
      if (!awake() || silent()) return false;
      const rate = weight(by);
      if (move.id === 'signature') {
        // one second of gathering, then it lands
        const swell = strike('blast', 'cast', at, { gain: 0.85, rate: 1 });
        return strike(move.type, 'cast', at, { gain: 0.8, rate: rate * 0.85, wait: 0.1 }) || swell;
      }
      if (move.power <= 0) {
        // no blow: it plants its feet, or puts on a show
        return strike(move.type === 'normal' ? 'body' : move.type, 'cast', at, { gain: 0.5, rate });
      }
      return matterOf(move).map((kind, i) => strike(kind, 'cast', at, { gain: (i ? 0.45 : 0.7) * force(move), rate })).some(Boolean);
    },
    hit(move, by, at, how) {
      if (!awake() || silent()) return false;
      const rate = weight(by), weak = how === 'weak', big = how === 'signature';
      const gain = (big ? 1 : force(move)) * (weak ? 0.74 : 0.95);
      const heard = matterOf(move)
        .map((kind, i) => strike(kind, 'hit', at, { gain: gain * (i ? 0.55 : 1), rate: rate * (big ? 0.88 : 1), dull: weak ? 4200 : undefined }))
        .some(Boolean);
      if (!heard && !big) return false;
      if (how === 'strong') strike('heavy', 'hit', at, { gain: 0.7, rate });
      return big ? strike('blast', 'hit', at, { gain: 1, rate: 1 }) || heard : true;
    },
    body(motion, at) {
      if (!awake() || silent()) return false;
      if (motion === 'change') return strike('blast', 'hit', at, { gain: 0.6, rate: 1.12 });
      if (motion === 'fall') return strike('body', 'hit', at, { gain: 0.8, rate: 0.95 });
      return strike('body', 'cast', at, { gain: motion === 'throw' ? 0.5 : 0.6, rate: motion === 'throw' ? 1.2 : 1.05 });
    },
    dispose() {
      gone = true;
      out?.disconnect();
    },
  };
}
