import type { AudioEngineAPI, Band, MusicTrackId, SfxId } from '../types/game';
import { triggerSfx } from './sfx';
import {
  createSynthContext,
  createVoiceTracker,
  scheduleDrumHit,
  scheduleTone,
  type ActiveVoiceTracker,
  type SynthContext,
} from './synth';
import { MUSIC_TRACKS, type ChannelConfig, type MusicTrackData } from './tracks';

const SCHEDULER_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const MUSIC_BUS_LEVEL = 0.72;
const SFX_BUS_LEVEL = 0.92;
const WARMTH_LOWPASS_HZ = 6500;
const DEFAULT_VOLUME = 0.72;

interface ActiveTrackSession {
  track: MusicTrackData;
  bus: GainNode;
  tracker: ActiveVoiceTracker;
  stepIndex: number;
  nextStepTime: number;
  timerId: number | null;
  /** The band plays this one, the synthesizer rests. */
  band?: boolean;
}

type GlobalWithWebkitAudio = typeof globalThis & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

function getAudioContextConstructor(): (typeof AudioContext) | null {
  if (typeof globalThis === 'undefined') return null;
  const g = globalThis as GlobalWithWebkitAudio;
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function clampVolume(vol: number): number {
  if (!Number.isFinite(vol)) return DEFAULT_VOLUME;
  return Math.max(0, Math.min(1, vol));
}

export function createAudioEngine(): AudioEngineAPI {
  let ctx: AudioContext | null = null;
  let synth: SynthContext | null = null;
  let masterGain: GainNode | null = null;
  let musicDuckGain: GainNode | null = null;
  let sfxBusGain: GainNode | null = null;
  let limiterIn: AudioNode | null = null;
  /** Computers: the way out for recordings of the weather. They keep their high notes, so they pass the warmth filter by. */
  let airGain: GainNode | null = null;
  let band: Band | null = null;
  /** The band's way out: like the weather's, but it makes room for fanfares and roars as the music always did. */
  let bandGain: GainNode | null = null;

  let muted = false;
  let volume = DEFAULT_VOLUME;
  let desiredTrack: MusicTrackId | null = null;
  let activeSession: ActiveTrackSession | null = null;
  let duckUntilTime = 0;

  function applyMasterGain(immediate = false): void {
    if (!ctx || !masterGain) return;
    const target = muted ? 0 : volume;
    const now = ctx.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(now);
      if (immediate) {
        masterGain.gain.setValueAtTime(target, now);
      } else {
        masterGain.gain.setValueAtTime(masterGain.gain.value, now);
        masterGain.gain.linearRampToValueAtTime(target, now + 0.02);
      }
      airGain?.gain.setTargetAtTime(target, now, 0.02);
    } catch {
      // Ignore audio automation errors on closed/restricted contexts
    }
  }

  function ensureGraph(): boolean {
    if (ctx && synth && masterGain && musicDuckGain && sfxBusGain) {
      return true;
    }

    const AudioCtxCtor = getAudioContextConstructor();
    if (!AudioCtxCtor) return false;

    try {
      const audioCtx = new AudioCtxCtor();
      const synthCtx = createSynthContext(audioCtx);

      // Clean signal chain:
      //   music track bus -> musicDuckGain \
      //                                     -> masterGain -> warmthFilter (6.5kHz) -> limiter -> destination
      //   sfx voices ------> sfxBusGain    /
      const master = audioCtx.createGain();
      master.gain.setValueAtTime(muted ? 0 : volume, audioCtx.currentTime);

      const warmthFilter = audioCtx.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.frequency.setValueAtTime(WARMTH_LOWPASS_HZ, audioCtx.currentTime);
      warmthFilter.Q.setValueAtTime(0.65, audioCtx.currentTime);

      const musicDuck = audioCtx.createGain();
      musicDuck.gain.setValueAtTime(1, audioCtx.currentTime);

      const sfxBus = audioCtx.createGain();
      sfxBus.gain.setValueAtTime(SFX_BUS_LEVEL, audioCtx.currentTime);

      musicDuck.connect(master);
      sfxBus.connect(master);
      master.connect(warmthFilter);

      if (typeof audioCtx.createDynamicsCompressor === 'function') {
        const limiter = audioCtx.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-3, audioCtx.currentTime);
        limiter.knee.setValueAtTime(8, audioCtx.currentTime);
        limiter.ratio.setValueAtTime(4, audioCtx.currentTime);
        limiter.attack.setValueAtTime(0.005, audioCtx.currentTime);
        limiter.release.setValueAtTime(0.08, audioCtx.currentTime);
        warmthFilter.connect(limiter);
        limiter.connect(audioCtx.destination);
        limiterIn = limiter;
      } else {
        warmthFilter.connect(audioCtx.destination);
        limiterIn = audioCtx.destination;
      }

      audioCtx.onstatechange = () => {
        if (audioCtx.state === 'running' && desiredTrack && !activeSession) {
          startTrackSession(desiredTrack);
        }
      };

      ctx = audioCtx;
      synth = synthCtx;
      masterGain = master;
      musicDuckGain = musicDuck;
      sfxBusGain = sfxBus;
      return true;
    } catch {
      return false;
    }
  }

  function scheduleChannelStep(
    synthCtx: SynthContext,
    dest: AudioNode,
    channel: ChannelConfig,
    stepIdx: number,
    stepTime: number,
    stepDur: number,
    tracker: ActiveVoiceTracker
  ): void {
    const note = channel.notes[stepIdx];
    if (!note) return;

    const fullDur = note.steps * stepDur;
    const gate = note.staccato ? Math.min(channel.gateRatio, 0.52) : channel.gateRatio;
    const noteDur = Math.max(0.02, fullDur * gate);
    const peakGain = channel.gain * (note.accent ? 1.18 : 1.0);
    const useVibrato = note.vibrato && channel.vibratoHz !== undefined && channel.vibratoCents !== undefined;

    scheduleTone(synthCtx, dest, {
      wave: channel.wave,
      freq: note.freq,
      startTime: stepTime,
      duration: noteDur,
      peakGain,
      attack: channel.attack,
      decay: channel.decay,
      sustainLevel: channel.sustainLevel,
      release: channel.release,
      vibratoHz: useVibrato ? channel.vibratoHz : undefined,
      vibratoCents: useVibrato ? channel.vibratoCents : undefined,
      vibratoDelay: channel.vibratoDelay,
      detuneCents: channel.detuneCents,
      tracker,
    });
  }

  function openAir(): { ctx: AudioContext; out: AudioNode } | null {
    if (!ctx || !limiterIn) return null;
    if (!airGain) {
      airGain = ctx.createGain();
      airGain.gain.value = muted ? 0 : volume;
      airGain.connect(limiterIn);
    }
    return { ctx, out: airGain };
  }

  function bandDoor(): { ctx: AudioContext; out: AudioNode } | null {
    const air = openAir();
    if (!air) return null;
    if (!bandGain) {
      bandGain = air.ctx.createGain();
      bandGain.connect(air.out);
    }
    return { ctx: air.ctx, out: bandGain };
  }

  function teardownSession(session: ActiveTrackSession, next?: MusicTrackId): void {
    if (session.band) {
      // the band goes over to the next piece by itself
      if (!next) band?.rest();
      return;
    }
    if (session.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(session.timerId);
      session.timerId = null;
    }

    if (!ctx) return;
    const now = ctx.currentTime;
    const fadeSec = 0.025;
    try {
      session.bus.gain.cancelScheduledValues(now);
      session.bus.gain.setValueAtTime(session.bus.gain.value, now);
      session.bus.gain.linearRampToValueAtTime(0, now + fadeSec);
    } catch {
      // Ignore gain errors
    }
    session.tracker.stopAll(now + fadeSec + 0.008);

    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        try {
          session.bus.disconnect();
        } catch {
          // Already disconnected
        }
      }, 60);
    }
  }

  function startTrackSession(trackId: MusicTrackId, plain = false): void {
    if (!ctx || !synth || !musicDuckGain) return;
    if (ctx.state !== 'running') return;

    const track = MUSIC_TRACKS[trackId];
    if (!track) return;

    const door = band && !plain ? bandDoor() : null;
    if (activeSession) {
      teardownSession(activeSession, door ? trackId : undefined);
      activeSession = null;
    }
    if (band && door) {
      const session: ActiveTrackSession = { track, bus: bandGain!, tracker: createVoiceTracker(), stepIndex: 0, nextStepTime: 0, timerId: null, band: true };
      activeSession = session;
      band.play(trackId, door, () => {
        if (activeSession === session) startTrackSession(trackId, true);
      });
      return;
    }

    const now = ctx.currentTime;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.linearRampToValueAtTime(MUSIC_BUS_LEVEL, now + 0.025);
    bus.connect(musicDuckGain);

    const tracker = createVoiceTracker();
    const stepDur = 60 / track.bpm / track.stepsPerBeat;

    const session: ActiveTrackSession = {
      track,
      bus,
      tracker,
      stepIndex: 0,
      nextStepTime: now + 0.035,
      timerId: null,
    };

    const audioCtx = ctx;
    const synthCtx = synth;

    const pump = () => {
      if (activeSession !== session || audioCtx.state !== 'running') return;

      const currentNow = audioCtx.currentTime;
      // Recover cleanly after background-tab throttling without scheduling a note burst
      if (session.nextStepTime < currentNow - 0.25) {
        session.nextStepTime = currentNow + 0.04;
      }

      while (session.nextStepTime < currentNow + SCHEDULE_AHEAD_SEC) {
        const idx = session.stepIndex;
        const t = session.nextStepTime;

        scheduleChannelStep(synthCtx, session.bus, track.lead, idx, t, stepDur, session.tracker);
        scheduleChannelStep(synthCtx, session.bus, track.harmony, idx, t, stepDur, session.tracker);
        scheduleChannelStep(synthCtx, session.bus, track.bass, idx, t, stepDur, session.tracker);

        if (track.drums.gain > 0) {
          const hit = track.drums.hits[idx];
          if (hit) {
            scheduleDrumHit(synthCtx, session.bus, hit, t, track.drums.gain, session.tracker);
          }
        }

        session.stepIndex += 1;
        if (session.stepIndex >= track.totalSteps) {
          session.stepIndex = track.loopStartStep;
        }
        session.nextStepTime += stepDur;
      }
    };

    activeSession = session;
    pump();

    if (typeof window !== 'undefined') {
      session.timerId = window.setInterval(pump, SCHEDULER_INTERVAL_MS);
    }
  }

  function duckMusic(durationSec: number, level = 0.1): void {
    if (!ctx || !musicDuckGain || durationSec <= 0) return;
    const now = ctx.currentTime;
    const targetEnd = Math.max(duckUntilTime, now + durationSec);
    duckUntilTime = targetEnd;

    const holdUntil = Math.max(now + 0.06, targetEnd - 0.22);
    try {
      musicDuckGain.gain.cancelScheduledValues(now);
      musicDuckGain.gain.setValueAtTime(musicDuckGain.gain.value, now);
      musicDuckGain.gain.linearRampToValueAtTime(level, now + 0.035);
      musicDuckGain.gain.setValueAtTime(level, holdUntil);
      musicDuckGain.gain.linearRampToValueAtTime(1.0, targetEnd);
      if (bandGain) {
        // an orchestra steps back and returns more softly than a synthesizer
        const room = bandGain.gain;
        room.cancelScheduledValues(now);
        room.setTargetAtTime(Math.max(level, 0.16), now, 0.05);
        room.setTargetAtTime(1, holdUntil, 0.28);
      }
    } catch {
      // Ignore gain errors
    }
  }

  function fireSfxNow(sfx: SfxId): void {
    if (!ctx || !synth || !sfxBusGain) return;
    if (muted || volume <= 0 || ctx.state !== 'running') return;
    const door = band ? bandDoor() : null;
    const air = door ? openAir() : null;
    const room = band && air ? band.fanfare(sfx, air) : 0;
    if (room) {
      if (activeSession) duckMusic(room);
      return;
    }
    try {
      const res = triggerSfx(synth, sfxBusGain, sfx);
      if (res.duckDurationSec && activeSession) {
        duckMusic(res.duckDurationSec);
      }
    } catch {
      // Never throw from audio synthesis
    }
  }

  return {
    unlock(): void {
      if (!ensureGraph() || !ctx) return;

      if (ctx.state === 'suspended') {
        try {
          ctx
            .resume()
            .then(() => {
              if (ctx && ctx.state === 'running' && desiredTrack && !activeSession) {
                startTrackSession(desiredTrack);
              }
            })
            .catch(() => {});
        } catch {
          // Safe no-op in headless/restricted environments
        }
      } else if (ctx.state === 'running' && desiredTrack && !activeSession) {
        startTrackSession(desiredTrack);
      }
    },

    playMusic(track: MusicTrackId): void {
      if (desiredTrack === track && activeSession && activeSession.track.id === track) {
        return;
      }
      desiredTrack = track;

      if (!ctx) {
        // Wait cleanly until unlock() creates and resumes AudioContext
        return;
      }

      if (ctx.state === 'running') {
        startTrackSession(track);
      } else if (ctx.state === 'suspended') {
        // Stop old session immediately if one existed; onstatechange/unlock will start the new one
        if (activeSession) {
          teardownSession(activeSession);
          activeSession = null;
        }
      }
    },

    stopMusic(): void {
      desiredTrack = null;
      if (activeSession) {
        teardownSession(activeSession);
        activeSession = null;
      }
    },

    playSfx(sfx: SfxId): void {
      if (muted || volume <= 0) return;
      if (!ctx || !synth || !sfxBusGain) return;

      if (ctx.state === 'running') {
        fireSfxNow(sfx);
        return;
      }

      // If unlock() was just called in the same user-gesture tick, wait briefly for resume
      if (ctx.state === 'suspended') {
        const requestedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
        try {
          ctx
            .resume()
            .then(() => {
              const elapsed =
                (typeof performance !== 'undefined' ? performance.now() : Date.now()) - requestedAt;
              if (elapsed < 160 && ctx && ctx.state === 'running') {
                fireSfxNow(sfx);
              }
            })
            .catch(() => {});
        } catch {
          // Ignore
        }
      }
    },

    setMuted(nextMuted: boolean): void {
      muted = Boolean(nextMuted);
      applyMasterGain(false);
    },

    isMuted(): boolean {
      return muted;
    },

    setVolume(vol: number): void {
      volume = clampVolume(vol);
      applyMasterGain(false);
    },

    getVolume(): number {
      return volume;
    },

    hush(seconds, level) {
      if (activeSession) duckMusic(seconds, level);
    },

    openAir,

    hire(next) {
      const playing = activeSession?.band ? activeSession.track.id : null;
      if (playing) {
        band?.rest();
        activeSession = null;
      }
      band = next;
      if (playing) startTrackSession(playing);
    },
  };
}

export { MUSIC_TRACKS } from './tracks';
export type { MusicTrackData } from './tracks';
