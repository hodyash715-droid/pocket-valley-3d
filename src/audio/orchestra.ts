import type { Band, MusicTrackId, SfxId } from '../types/game';
import { SCORES } from './scores';

/**
 * Computers: the game's music played by an orchestra. The tunes are those of tracks.ts, arranged for real
 * instruments and recorded ahead of time from single notes (public domain, see CREDITS.md). The town and the road
 * have a quiet version for the night. A piece that will not load leaves the music to the synthesizer.
 */
const FILES = import.meta.glob('../assets/music/hd-*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const urlOf = (name: string): string | undefined => FILES[`../assets/music/hd-${name}.mp3`];

const PIECES: Record<MusicTrackId, string> = {
  title: 'title', town: 'town', route: 'route', 'wild-battle': 'wild', 'trainer-battle': 'trainer', victory: 'victory', evolution: 'evolution',
};
const NIGHT: Partial<Record<string, string>> = { town: 'townnight', route: 'routenight' };
/** Short fanfares: which recording, how long the music makes room for it, and how loud it is. */
const FANFARES: Partial<Record<SfxId, { name: string; room: number }>> = {
  'catch-success': { name: 'catch', room: 1.7 },
  'level-up': { name: 'level', room: 1.3 },
  'heal-jingle': { name: 'heal', room: 2.2 },
  'badge-fanfare': { name: 'crest', room: 3 },
};
/** Against the recordings' own level: brings every piece to where the old music stood. */
const LEVEL = 1;
/** Give up on a slow line after this long and let the synthesizer play. */
const PATIENCE = 4;
/** Unpacked pieces are large (about 30 MB): only the last few are kept, the small files stay. */
const KEPT = 3;

export interface Orchestra extends Band {
  /** Called every frame: how light the day is, 0 to 1. */
  update(daylight: number): void;
}

interface Playing {
  name: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** Where in the piece it began, and when. */
  from: number;
  since: number;
}

export function createOrchestra(): Orchestra {
  const packed = new Map<string, Promise<ArrayBuffer | null>>();
  const ready = new Map<string, AudioBuffer>();
  /** Where the town and the road were left off, so that a fight does not send them back to the start. */
  const left = new Map<string, number>();
  let now: Playing | null = null;
  let wanted: { track: MusicTrackId; into: { ctx: AudioContext; out: AudioNode }; failed: () => void } | null = null;
  let turn = 0;
  let dark = false;
  let ahead = false;

  const fetched = (name: string): Promise<ArrayBuffer | null> => {
    let file = packed.get(name);
    if (!file) {
      const url = urlOf(name);
      file = !url
        ? Promise.resolve(null)
        : fetch(url)
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
            .catch(() => {
              packed.delete(name); // the line may be back the next time it is wanted
              return null;
            });
      packed.set(name, file);
    }
    return file;
  };

  const unpack = async (ctx: AudioContext, name: string): Promise<AudioBuffer | null> => {
    const have = ready.get(name);
    if (have) {
      ready.delete(name);
      ready.set(name, have);
      return have;
    }
    const bytes = await fetched(name);
    if (!bytes) return null;
    const buffer = await ctx.decodeAudioData(bytes.slice(0)).catch(() => null);
    if (buffer) {
      ready.set(name, buffer);
      if (SCORES[name]?.body) {
        const long = [...ready.keys()].filter((k) => SCORES[k]?.body && k !== now?.name && k !== name);
        for (const k of long.slice(0, Math.max(0, long.length + 1 - (KEPT - 1)))) ready.delete(k);
      }
    }
    return buffer;
  };

  /** How far into its piece something is, inside the loop. */
  const place = (p: Playing, at: number): number => {
    const { start, body } = SCORES[p.name];
    const t = p.from + (at - p.since);
    return t < start + body ? t : start + ((t - start) % body);
  };

  const leave = (ctx: AudioContext, fade: number): void => {
    if (!now) return;
    const p = now, t = ctx.currentTime;
    now = null;
    if (NIGHT[p.name] || Object.values(NIGHT).includes(p.name)) left.set(p.name, place(p, t));
    p.gain.gain.cancelScheduledValues(t);
    p.gain.gain.setTargetAtTime(0, t, fade / 4);
    p.source.stop(t + fade * 1.5);
    p.source.onended = () => p.gain.disconnect();
  };

  const nameOf = (track: MusicTrackId): string => (dark && NIGHT[PIECES[track]]) || PIECES[track];

  /** Changes over to what is wanted now; `out` is how long the piece before takes to fade, `into` the new one to come in. */
  const change = async (out: number, comeIn: number): Promise<void> => {
    const want = wanted;
    if (!want) return;
    const { ctx, out: door } = want.into, name = nameOf(want.track), mine = ++turn;
    if (now?.name === name) return;
    // the piece before goes on until the new one is there, but not for long
    const before = now;
    const tired = window.setTimeout(() => mine === turn && now === before && leave(ctx, out), 350);
    const late = window.setTimeout(() => {
      if (mine !== turn) return;
      turn += 1;
      leave(ctx, out);
      want.failed();
    }, PATIENCE * 1000);
    const buffer = await unpack(ctx, name);
    window.clearTimeout(late);
    window.clearTimeout(tired);
    if (mine !== turn) return;
    leave(ctx, out);
    if (!buffer) {
      want.failed();
      return;
    }
    const score = SCORES[name], t = ctx.currentTime + 0.02;
    // back in town after a fight: on from the round of the tune it had come to
    const was = left.get(name);
    const from = was === undefined ? 0 : Math.max(0, score.first + Math.floor((was - score.first) / score.round) * score.round - 0.1);
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = score.start;
    source.loopEnd = score.start + score.body;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(LEVEL * score.level, t + comeIn);
    source.connect(gain);
    gain.connect(door);
    source.start(t, from);
    now = { name, source, gain, from, since: t };
    prepare(ctx, want.track);
  };

  /** While a piece plays, fetch what is likely to come next, one file at a time; the fight is even unpacked. */
  const prepare = (ctx: AudioContext, track: MusicTrackId): void => {
    if (track === 'route') window.setTimeout(() => void (now && ctx.state === 'running' && unpack(ctx, 'wild')), 2500);
    if (ahead) return;
    ahead = true;
    window.setTimeout(async () => {
      for (const name of ['level', 'heal', 'catch', 'crest']) await unpack(ctx, name);
      for (const name of ['town', 'route', 'wild', 'victory', 'trainer', 'townnight', 'routenight', 'evolution']) await fetched(name);
    }, 2500);
  };

  void fetched('title');

  return {
    play(track, into, failed) {
      const before = wanted?.track;
      wanted = { track, into, failed };
      const fight = track === 'wild-battle' || track === 'trainer-battle' || track === 'victory' || track === 'evolution';
      const after = before === 'victory' || before === 'evolution';
      void change(fight ? 0.35 : after ? 1.2 : 1.8, fight ? 0.02 : before ? 0.9 : 0.05);
    },
    rest() {
      turn += 1;
      if (wanted) leave(wanted.into.ctx, 0.5);
      wanted = null;
    },
    fanfare(sfx, into) {
      const f = FANFARES[sfx], buffer = f && ready.get(f.name);
      if (!f || !buffer) return 0;
      const source = into.ctx.createBufferSource(), gain = into.ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = SCORES[f.name].level;
      source.connect(gain);
      gain.connect(into.out);
      source.start(0, 0.1);
      source.onended = () => gain.disconnect();
      return f.room;
    },
    update(daylight) {
      const was = dark;
      dark = dark ? daylight < 0.45 : daylight < 0.25;
      // evening falls slowly over the music too
      if (was !== dark && now && wanted && nameOf(wanted.track) !== now.name) void change(6, 5);
    },
  };
}
