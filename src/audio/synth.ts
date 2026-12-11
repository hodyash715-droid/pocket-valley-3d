/**
 * Handheld DMG-01 inspired Web Audio synthesizer primitives.
 *
 * Recreates the iconic four-channel DMG sound palette:
 * - Pulse 1 & Pulse 2 with authentic 12.5%, 25%, 50%, and 75% duty cycles
 *   built via band-limited Fourier PeriodicWaves (warm, silky, zero harsh aliasing)
 * - Wave / Triangle channel for rounded nostalgic basslines and shimmering bells
 * - LFSR-inspired white & metallic noise buffers for crisp percussion and retro FX
 */

export type PulseDuty = '12.5' | '25' | '50' | '75';

export type VoiceWave = PulseDuty | 'triangle' | 'gb-bass' | 'sine';

export type DrumHit = 'K' | 'S' | 'H' | 'O' | 'T' | 'C';

export interface ActiveVoiceTracker {
  register(node: AudioScheduledSourceNode, gain?: GainNode): void;
  stopAll(fadeEndTime: number): void;
}

export interface SynthContext {
  readonly ctx: AudioContext;
  readonly pulseWaves: Record<PulseDuty, PeriodicWave>;
  readonly gbBassWave: PeriodicWave;
  readonly longNoiseBuffer: AudioBuffer;
  readonly metallicNoiseBuffer: AudioBuffer;
}

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const noteFreqCache = new Map<string, number>();

/**
 * Convert a pitch name like "C4", "F#5", "Bb3" or MIDI number to Hz (A4 = 440Hz).
 */
export function noteToFreq(note: string | number): number {
  if (typeof note === 'number') {
    return 440 * Math.pow(2, (note - 69) / 12);
  }
  const cached = noteFreqCache.get(note);
  if (cached !== undefined) return cached;

  const match = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(note.trim());
  if (!match) {
    throw new Error(`[Audio] Invalid note name: "${note}"`);
  }
  const letter = match[1].toUpperCase();
  const accidental = match[2];
  const octave = parseInt(match[3], 10);

  let semitone = NOTE_SEMITONES[letter];
  if (accidental === '#') semitone += 1;
  else if (accidental === 'b') semitone -= 1;

  const midi = (octave + 1) * 12 + semitone;
  const freq = 440 * Math.pow(2, (midi - 69) / 12);
  noteFreqCache.set(note, freq);
  return freq;
}

/**
 * Build a band-limited pulse PeriodicWave for a given duty ratio (e.g. 0.125, 0.25, 0.5).
 * Gentle top-harmonic roll-off keeps square waves lush and warm instead of piercing.
 */
function createPulsePeriodicWave(ctx: AudioContext, duty: number): PeriodicWave {
  const harmonics = 28;
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);

  for (let n = 1; n <= harmonics; n++) {
    // Standard Fourier series of a rectangular pulse wave with duty cycle d:
    // amplitude_n = (2 / (n * pi)) * sin(n * pi * d)
    const raw = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
    // Gentle Gibb-smoothing taper on higher harmonics so notes never sound brittle
    const taper = Math.cos(((n - 1) / harmonics) * (Math.PI * 0.45));
    imag[n] = raw * taper;
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

/**
 * Build a warm Handheld Channel 3 Wave-RAM bass wave:
 * strong fundamental with rich warm 2nd/3rd harmonics like classic DMG bass patches.
 */
function createGbBassWave(ctx: AudioContext): PeriodicWave {
  const real = new Float32Array(12);
  const imag = new Float32Array(12);
  imag[1] = 1.0;
  imag[2] = 0.42;
  imag[3] = 0.24;
  imag[4] = 0.11;
  imag[5] = 0.07;
  imag[6] = 0.03;
  imag[7] = 0.02;
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

/**
 * Generate a 15-bit LFSR-style pseudo-random noise buffer (authentic DMG long-mode noise).
 */
function createLfsrNoiseBuffer(ctx: AudioContext, shortMode: boolean, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let lfsr = 0x7fff;
  // Step LFSR every few audio samples for authentic crunchy handheld sample clock
  const clockDiv = shortMode ? 4 : 2;
  let sampleVal = 1;

  for (let i = 0; i < length; i++) {
    if (i % clockDiv === 0) {
      const xorBit = (lfsr & 1) ^ ((lfsr >> 1) & 1);
      lfsr = (lfsr >> 1) | (xorBit << 14);
      if (shortMode) {
        // 7-bit feedback creates iconic metallic chiptune texture
        lfsr = (lfsr & ~(1 << 6)) | (xorBit << 6);
      }
      sampleVal = (lfsr & 1) === 0 ? 1 : -1;
    }
    data[i] = sampleVal * 0.7;
  }
  return buffer;
}

export function createSynthContext(ctx: AudioContext): SynthContext {
  return {
    ctx,
    pulseWaves: {
      '12.5': createPulsePeriodicWave(ctx, 0.125),
      '25': createPulsePeriodicWave(ctx, 0.25),
      '50': createPulsePeriodicWave(ctx, 0.5),
      '75': createPulsePeriodicWave(ctx, 0.75),
    },
    gbBassWave: createGbBassWave(ctx),
    longNoiseBuffer: createLfsrNoiseBuffer(ctx, false, 1.5),
    metallicNoiseBuffer: createLfsrNoiseBuffer(ctx, true, 0.8),
  };
}

export function createVoiceTracker(): ActiveVoiceTracker {
  const activeSources = new Set<AudioScheduledSourceNode>();

  return {
    register(node: AudioScheduledSourceNode) {
      activeSources.add(node);
      node.onended = () => {
        activeSources.delete(node);
      };
    },
    stopAll(fadeEndTime: number) {
      for (const node of activeSources) {
        try {
          node.onended = null;
          node.stop(fadeEndTime);
        } catch {
          // Node may have already stopped or not started cleanly
        }
      }
      activeSources.clear();
    },
  };
}

export function applyWaveform(osc: OscillatorNode, synth: SynthContext, wave: VoiceWave): void {
  if (wave === 'triangle' || wave === 'sine') {
    osc.type = wave;
  } else if (wave === 'gb-bass') {
    osc.setPeriodicWave(synth.gbBassWave);
  } else {
    osc.setPeriodicWave(synth.pulseWaves[wave]);
  }
}

export interface ToneParams {
  wave: VoiceWave;
  freq: number;
  endFreq?: number;
  startTime: number;
  duration: number;
  peakGain: number;
  attack?: number;
  decay?: number;
  sustainLevel?: number;
  release?: number;
  vibratoHz?: number;
  vibratoCents?: number;
  vibratoDelay?: number;
  detuneCents?: number;
  tracker?: ActiveVoiceTracker;
}

/**
 * Schedule a single musical chiptune note with smooth click-free ADSR shaping,
 * optional pitch slide, and optional Handheld-style delayed vibrato.
 */
export function scheduleTone(synth: SynthContext, destination: AudioNode, params: ToneParams): void {
  const { ctx } = synth;
  const start = Math.max(ctx.currentTime, params.startTime);
  const dur = Math.max(0.015, params.duration);
  const attack = Math.min(params.attack ?? 0.008, dur * 0.4);
  const decay = Math.min(params.decay ?? 0.06, Math.max(0.01, dur - attack));
  const sustain = Math.max(0.0005, Math.min(1, params.sustainLevel ?? 0.58));
  const release = Math.max(0.012, params.release ?? 0.032);
  const peak = Math.max(0.0005, params.peakGain);

  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  applyWaveform(osc, synth, params.wave);
  osc.frequency.setValueAtTime(params.freq, start);
  if (params.endFreq !== undefined && params.endFreq !== params.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, params.endFreq), start + dur);
  }
  if (params.detuneCents) {
    osc.detune.setValueAtTime(params.detuneCents, start);
  }

  // Click-free envelope
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(peak, start + attack);
  const decayEnd = start + attack + decay;
  const sustainGain = Math.max(0.0001, peak * sustain);
  if (decayEnd < start + dur) {
    env.gain.exponentialRampToValueAtTime(sustainGain, decayEnd);
    env.gain.setValueAtTime(sustainGain, start + dur);
  } else {
    env.gain.linearRampToValueAtTime(sustainGain, start + dur);
  }
  const stopAt = start + dur + release;
  env.gain.exponentialRampToValueAtTime(0.0001, stopAt);
  env.gain.linearRampToValueAtTime(0, stopAt + 0.004);

  osc.connect(env);
  env.connect(destination);

  // Subtle delayed vibrato for sustained expressive lead notes
  if (params.vibratoHz && params.vibratoCents && dur > (params.vibratoDelay ?? 0.14)) {
    const vibStart = start + (params.vibratoDelay ?? 0.14);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(params.vibratoHz, vibStart);
    lfoGain.gain.setValueAtTime(0, start);
    lfoGain.gain.setValueAtTime(0, vibStart);
    lfoGain.gain.linearRampToValueAtTime(params.vibratoCents, Math.min(stopAt, vibStart + 0.09));
    lfo.connect(lfoGain);
    lfoGain.connect(osc.detune);
    lfo.start(vibStart);
    lfo.stop(stopAt + 0.01);
    params.tracker?.register(lfo);
  }

  osc.start(start);
  osc.stop(stopAt + 0.01);
  params.tracker?.register(osc, env);
}

export interface NoiseParams {
  startTime: number;
  duration: number;
  peakGain: number;
  filterType?: BiquadFilterType;
  filterFreq?: number;
  filterEndFreq?: number;
  filterQ?: number;
  metallic?: boolean;
  attack?: number;
  tracker?: ActiveVoiceTracker;
}

/**
 * Schedule filtered Handheld LFSR noise for percussion, swishes, and impacts.
 */
export function scheduleNoise(synth: SynthContext, destination: AudioNode, params: NoiseParams): void {
  const { ctx } = synth;
  const start = Math.max(ctx.currentTime, params.startTime);
  const dur = Math.max(0.015, params.duration);
  const attack = Math.min(params.attack ?? 0.004, dur * 0.35);
  const peak = Math.max(0.0005, params.peakGain);

  const src = ctx.createBufferSource();
  src.buffer = params.metallic ? synth.metallicNoiseBuffer : synth.longNoiseBuffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = params.filterType ?? 'bandpass';
  filter.frequency.setValueAtTime(params.filterFreq ?? 2400, start);
  if (params.filterEndFreq !== undefined && params.filterEndFreq !== params.filterFreq) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, params.filterEndFreq), start + dur);
  }
  filter.Q.setValueAtTime(params.filterQ ?? 1.0, start);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(peak, start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  env.gain.linearRampToValueAtTime(0, start + dur + 0.004);

  src.connect(filter);
  filter.connect(env);
  env.connect(destination);

  src.start(start);
  src.stop(start + dur + 0.01);
  params.tracker?.register(src, env);
}

/**
 * Schedule classic Handheld drum kit hits on Channel 4 (+ pitched triangle body for kicks/toms).
 */
export function scheduleDrumHit(
  synth: SynthContext,
  destination: AudioNode,
  hit: DrumHit,
  startTime: number,
  gainScale = 1,
  tracker?: ActiveVoiceTracker
): void {
  const start = Math.max(synth.ctx.currentTime, startTime);
  const g = gainScale;

  switch (hit) {
    case 'K': {
      // Punchy chiptune kick: fast pitch-dropped triangle + tiny click transient
      scheduleTone(synth, destination, {
        wave: 'triangle',
        freq: 155,
        endFreq: 48,
        startTime: start,
        duration: 0.085,
        peakGain: 0.28 * g,
        attack: 0.003,
        decay: 0.065,
        sustainLevel: 0.12,
        release: 0.02,
        tracker,
      });
      scheduleNoise(synth, destination, {
        startTime: start,
        duration: 0.025,
        peakGain: 0.07 * g,
        filterType: 'bandpass',
        filterFreq: 1400,
        filterQ: 0.8,
        tracker,
      });
      break;
    }
    case 'S': {
      // Crisp Handheld marching snare: snappy noise + short pitched body
      scheduleNoise(synth, destination, {
        startTime: start,
        duration: 0.105,
        peakGain: 0.16 * g,
        filterType: 'bandpass',
        filterFreq: 2500,
        filterEndFreq: 1600,
        filterQ: 0.9,
        tracker,
      });
      scheduleTone(synth, destination, {
        wave: 'triangle',
        freq: 220,
        endFreq: 120,
        startTime: start,
        duration: 0.048,
        peakGain: 0.12 * g,
        attack: 0.002,
        decay: 0.04,
        sustainLevel: 0.08,
        release: 0.015,
        tracker,
      });
      break;
    }
    case 'H': {
      // Tight closed hi-hat tick
      scheduleNoise(synth, destination, {
        startTime: start,
        duration: 0.032,
        peakGain: 0.075 * g,
        filterType: 'highpass',
        filterFreq: 4800,
        filterQ: 0.7,
        tracker,
      });
      break;
    }
    case 'O': {
      // Airy open hi-hat
      scheduleNoise(synth, destination, {
        startTime: start,
        duration: 0.135,
        peakGain: 0.085 * g,
        filterType: 'highpass',
        filterFreq: 4200,
        filterQ: 0.6,
        tracker,
      });
      break;
    }
    case 'T': {
      // Energetic retro tom fill
      scheduleTone(synth, destination, {
        wave: 'triangle',
        freq: 215,
        endFreq: 95,
        startTime: start,
        duration: 0.095,
        peakGain: 0.22 * g,
        attack: 0.003,
        decay: 0.075,
        sustainLevel: 0.12,
        release: 0.02,
        tracker,
      });
      break;
    }
    case 'C': {
      // Bright crash / section-accent wash
      scheduleNoise(synth, destination, {
        startTime: start,
        duration: 0.34,
        peakGain: 0.13 * g,
        filterType: 'highpass',
        filterFreq: 3100,
        filterEndFreq: 1800,
        filterQ: 0.6,
        metallic: true,
        tracker,
      });
      break;
    }
  }
}
