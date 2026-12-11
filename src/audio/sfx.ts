import type { SfxId } from '../types/game';
import {
  applyWaveform,
  noteToFreq,
  scheduleDrumHit,
  scheduleNoise,
  scheduleTone,
  type SynthContext,
  type VoiceWave,
} from './synth';

export interface SfxPlayResult {
  /** Optional duration (seconds) to gently duck background music so fanfares shine. */
  duckDurationSec?: number;
}

type SfxHandler = (synth: SynthContext, dest: AudioNode, now: number) => SfxPlayResult | void;

let textBlipCounter = 0;

/**
 * Helper to schedule a multi-point pitch curve (for boings, wobbles, swoops).
 */
function schedulePitchCurve(
  synth: SynthContext,
  dest: AudioNode,
  wave: VoiceWave,
  startTime: number,
  points: { offsetSec: number; freq: number }[],
  peakGain: number,
  releaseSec = 0.03
): void {
  const { ctx } = synth;
  const start = Math.max(ctx.currentTime, startTime);
  const lastOffset = points[points.length - 1]?.offsetSec ?? 0.1;
  const stopAt = start + lastOffset + releaseSec;

  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  applyWaveform(osc, synth, wave);

  osc.frequency.setValueAtTime(points[0].freq, start);
  for (let i = 1; i < points.length; i++) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(25, points[i].freq),
      start + points[i].offsetSec
    );
  }

  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(peakGain, start + 0.008);
  env.gain.setValueAtTime(peakGain * 0.82, start + lastOffset);
  env.gain.exponentialRampToValueAtTime(0.0001, stopAt);
  env.gain.linearRampToValueAtTime(0, stopAt + 0.004);

  osc.connect(env);
  env.connect(dest);
  osc.start(start);
  osc.stop(stopAt + 0.008);
}

const SFX_HANDLERS: Record<SfxId, SfxHandler> = {
  // 1. Crisp menu cursor move
  'ui-select': (synth, dest, now) => {
    scheduleTone(synth, dest, {
      wave: '25',
      freq: noteToFreq('C6'),
      endFreq: noteToFreq('E6'),
      startTime: now,
      duration: 0.042,
      peakGain: 0.15,
      attack: 0.004,
      decay: 0.025,
      sustainLevel: 0.4,
      release: 0.015,
    });
  },

  // 2. Classic two-tone Handheld confirm "ding-DING!"
  'ui-confirm': (synth, dest, now) => {
    scheduleTone(synth, dest, {
      wave: '25',
      freq: noteToFreq('E5'),
      startTime: now,
      duration: 0.048,
      peakGain: 0.18,
      attack: 0.004,
      decay: 0.03,
      sustainLevel: 0.55,
      release: 0.016,
    });
    scheduleTone(synth, dest, {
      wave: '25',
      freq: noteToFreq('B5'),
      startTime: now + 0.052,
      duration: 0.095,
      peakGain: 0.21,
      attack: 0.004,
      decay: 0.05,
      sustainLevel: 0.45,
      release: 0.03,
    });
    scheduleTone(synth, dest, {
      wave: 'triangle',
      freq: noteToFreq('B5'),
      startTime: now + 0.052,
      duration: 0.095,
      peakGain: 0.12,
      attack: 0.004,
      decay: 0.05,
      sustainLevel: 0.4,
      release: 0.03,
    });
  },

  // 3. Crisp polite downward cancel
  'ui-cancel': (synth, dest, now) => {
    scheduleTone(synth, dest, {
      wave: '50',
      freq: noteToFreq('A5'),
      startTime: now,
      duration: 0.042,
      peakGain: 0.16,
      attack: 0.004,
      decay: 0.025,
      sustainLevel: 0.5,
      release: 0.015,
    });
    scheduleTone(synth, dest, {
      wave: '50',
      freq: noteToFreq('E5'),
      startTime: now + 0.046,
      duration: 0.075,
      peakGain: 0.15,
      attack: 0.004,
      decay: 0.045,
      sustainLevel: 0.35,
      release: 0.025,
    });
  },

  // 4. Soft short ~40ms retro dialogue blip (subtle organic pitch variation)
  'text-blip': (synth, dest, now) => {
    const detuneSteps = [-18, 0, 14, -8, 22];
    const detune = detuneSteps[textBlipCounter++ % detuneSteps.length];
    scheduleTone(synth, dest, {
      wave: '50',
      freq: noteToFreq('G5'),
      startTime: now,
      duration: 0.036,
      peakGain: 0.105,
      attack: 0.004,
      decay: 0.02,
      sustainLevel: 0.4,
      release: 0.012,
      detuneCents: detune,
    });
  },

  // 5. Iconic cheerful upward-arc ledge hop *boing!*
  'ledge-hop': (synth, dest, now) => {
    schedulePitchCurve(
      synth,
      dest,
      '25',
      now,
      [
        { offsetSec: 0, freq: 235 },
        { offsetSec: 0.09, freq: 640 },
        { offsetSec: 0.195, freq: 430 },
      ],
      0.19,
      0.035
    );
    schedulePitchCurve(
      synth,
      dest,
      'triangle',
      now,
      [
        { offsetSec: 0, freq: 180 },
        { offsetSec: 0.09, freq: 480 },
        { offsetSec: 0.195, freq: 340 },
      ],
      0.16,
      0.035
    );
  },

  // 6. Soft filtered white-noise grass swish
  'grass-rustle': (synth, dest, now) => {
    scheduleNoise(synth, dest, {
      startTime: now,
      duration: 0.075,
      peakGain: 0.11,
      filterType: 'bandpass',
      filterFreq: 1900,
      filterEndFreq: 2900,
      filterQ: 1.5,
      attack: 0.012,
    });
    scheduleNoise(synth, dest, {
      startTime: now + 0.055,
      duration: 0.085,
      peakGain: 0.09,
      filterType: 'bandpass',
      filterFreq: 2600,
      filterEndFreq: 1500,
      filterQ: 1.4,
      attack: 0.01,
    });
  },

  // 7. Iconic sharp rising double-tone `!` encounter alert
  'alert-bang': (synth, dest, now) => {
    scheduleTone(synth, dest, {
      wave: '25',
      freq: noteToFreq('B5'),
      startTime: now,
      duration: 0.052,
      peakGain: 0.24,
      attack: 0.003,
      decay: 0.03,
      sustainLevel: 0.7,
      release: 0.015,
    });
    scheduleTone(synth, dest, {
      wave: '25',
      freq: noteToFreq('E6'),
      startTime: now + 0.056,
      duration: 0.135,
      peakGain: 0.26,
      attack: 0.003,
      decay: 0.07,
      sustainLevel: 0.55,
      release: 0.04,
    });
    scheduleTone(synth, dest, {
      wave: '12.5',
      freq: noteToFreq('E7'),
      startTime: now + 0.056,
      duration: 0.09,
      peakGain: 0.09,
      attack: 0.003,
      decay: 0.05,
      sustainLevel: 0.25,
      release: 0.025,
    });
  },

  // 8. Dramatic fast descending-ascending retro battle flash sweep
  'battle-start': (synth, dest, now) => {
    const sweepNotes = [
      'A5', 'E5', 'B4', 'E4',
      'B5', 'F#5', 'C#5', 'F#4',
      'C6', 'G5', 'D5', 'G4',
      'E6',
    ];
    const step = 0.044;
    for (let i = 0; i < sweepNotes.length; i++) {
      const isLast = i === sweepNotes.length - 1;
      scheduleTone(synth, dest, {
        wave: i % 2 === 0 ? '25' : '12.5',
        freq: noteToFreq(sweepNotes[i]),
        startTime: now + i * step,
        duration: isLast ? 0.14 : step * 0.9,
        peakGain: isLast ? 0.24 : 0.19,
        attack: 0.003,
        decay: 0.025,
        sustainLevel: 0.65,
        release: isLast ? 0.05 : 0.012,
      });
    }
    scheduleNoise(synth, dest, {
      startTime: now,
      duration: 0.28,
      peakGain: 0.14,
      filterType: 'bandpass',
      filterFreq: 3200,
      filterEndFreq: 900,
      filterQ: 1.2,
    });
    scheduleNoise(synth, dest, {
      startTime: now + 0.28,
      duration: 0.34,
      peakGain: 0.16,
      filterType: 'bandpass',
      filterFreq: 1000,
      filterEndFreq: 3800,
      filterQ: 1.1,
    });
  },

  // 9. Arcing capture orb throw whoosh
  'orb-throw': (synth, dest, now) => {
    scheduleNoise(synth, dest, {
      startTime: now,
      duration: 0.24,
      peakGain: 0.14,
      filterType: 'bandpass',
      filterFreq: 850,
      filterEndFreq: 2600,
      filterQ: 1.6,
      attack: 0.03,
    });
    schedulePitchCurve(
      synth,
      dest,
      'triangle',
      now,
      [
        { offsetSec: 0, freq: 280 },
        { offsetSec: 0.12, freq: 760 },
        { offsetSec: 0.25, freq: 440 },
      ],
      0.16,
      0.03
    );
  },

  // 10. Futuristic rising orb absorption shimmer zap
  'orb-absorb': (synth, dest, now) => {
    const arp = ['E5', 'G#5', 'B5', 'E6', 'G#6', 'B6'];
    for (let i = 0; i < arp.length; i++) {
      scheduleTone(synth, dest, {
        wave: '12.5',
        freq: noteToFreq(arp[i]),
        startTime: now + i * 0.048,
        duration: 0.055,
        peakGain: 0.17,
        attack: 0.003,
        decay: 0.03,
        sustainLevel: 0.45,
        release: 0.02,
      });
    }
    schedulePitchCurve(
      synth,
      dest,
      '25',
      now,
      [
        { offsetSec: 0, freq: 360 },
        { offsetSec: 0.18, freq: 1120 },
        { offsetSec: 0.34, freq: 1960 },
      ],
      0.14,
      0.045
    );
  },

  // 11. Short suspenseful capture orb wobble thunk
  'orb-shake': (synth, dest, now) => {
    schedulePitchCurve(
      synth,
      dest,
      '50',
      now,
      [
        { offsetSec: 0, freq: 225 },
        { offsetSec: 0.065, freq: 145 },
        { offsetSec: 0.135, freq: 260 },
        { offsetSec: 0.185, freq: 195 },
      ],
      0.18,
      0.03
    );
    scheduleTone(synth, dest, {
      wave: 'triangle',
      freq: 165,
      endFreq: 95,
      startTime: now,
      duration: 0.085,
      peakGain: 0.2,
      attack: 0.004,
      decay: 0.06,
      sustainLevel: 0.2,
      release: 0.02,
    });
    scheduleNoise(synth, dest, {
      startTime: now,
      duration: 0.04,
      peakGain: 0.09,
      filterType: 'lowpass',
      filterFreq: 950,
    });
  },

  // 12. Celebratory 4-note bond jingle
  'catch-success': (synth, dest, now) => {
    const notes: { note: string; harm: string; offset: number; dur: number }[] = [
      { note: 'C5', harm: 'G4', offset: 0.0, dur: 0.09 },
      { note: 'E5', harm: 'C5', offset: 0.11, dur: 0.09 },
      { note: 'G5', harm: 'E5', offset: 0.22, dur: 0.09 },
      { note: 'C6', harm: 'G5', offset: 0.34, dur: 0.54 },
    ];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const isFinal = i === notes.length - 1;
      scheduleTone(synth, dest, {
        wave: '25',
        freq: noteToFreq(n.note),
        startTime: now + n.offset,
        duration: n.dur,
        peakGain: isFinal ? 0.24 : 0.21,
        attack: 0.005,
        decay: isFinal ? 0.18 : 0.04,
        sustainLevel: isFinal ? 0.62 : 0.65,
        release: isFinal ? 0.12 : 0.025,
        vibratoHz: isFinal ? 5.8 : undefined,
        vibratoCents: isFinal ? 12 : undefined,
        vibratoDelay: 0.16,
      });
      scheduleTone(synth, dest, {
        wave: '50',
        freq: noteToFreq(n.harm),
        startTime: now + n.offset,
        duration: n.dur,
        peakGain: isFinal ? 0.14 : 0.11,
        attack: 0.006,
        decay: isFinal ? 0.18 : 0.04,
        sustainLevel: 0.5,
        release: isFinal ? 0.12 : 0.025,
      });
    }
    // Warm bass root & sparkle glint on final resolution
    scheduleTone(synth, dest, {
      wave: 'triangle',
      freq: noteToFreq('C4'),
      startTime: now + 0.34,
      duration: 0.56,
      peakGain: 0.22,
      attack: 0.008,
      decay: 0.2,
      sustainLevel: 0.6,
      release: 0.12,
    });
    scheduleTone(synth, dest, {
      wave: '12.5',
      freq: noteToFreq('E6'),
      startTime: now + 0.37,
      duration: 0.22,
      peakGain: 0.09,
      attack: 0.005,
      decay: 0.12,
      sustainLevel: 0.25,
      release: 0.08,
    });
    scheduleDrumHit(synth, dest, 'C', now + 0.34, 0.75);
    return { duckDurationSec: 1.15 };
  },

  // 13. Catch fail pop-out + disappointed descend
  'catch-fail': (synth, dest, now) => {
    // Sharp pop-out burst
    scheduleTone(synth, dest, {
      wave: '25',
      freq: 820,
      endFreq: 280,
      startTime: now,
      duration: 0.065,
      peakGain: 0.2,
      attack: 0.003,
      decay: 0.04,
      sustainLevel: 0.35,
      release: 0.015,
    });
    scheduleNoise(synth, dest, {
      startTime: now,
      duration: 0.06,
      peakGain: 0.16,
      filterType: 'bandpass',
      filterFreq: 2100,
      filterQ: 1.2,
    });
    // Descending escape slide
    const desc = ['G5', 'E5', 'C5', 'G4'];
    for (let i = 0; i < desc.length; i++) {
      scheduleTone(synth, dest, {
        wave: '50',
        freq: noteToFreq(desc[i]),
        startTime: now + 0.075 + i * 0.062,
        duration: i === desc.length - 1 ? 0.11 : 0.055,
        peakGain: 0.17,
        attack: 0.004,
        decay: 0.035,
        sustainLevel: 0.45,
        release: 0.025,
      });
    }
  },

  // 14. Crisp standard attack impact
  'hit-normal': (synth, dest, now) => {
    scheduleTone(synth, dest, {
      wave: 'triangle',
      freq: 235,
      endFreq: 62,
      startTime: now,
      duration: 0.115,
      peakGain: 0.3,
      attack: 0.003,
      decay: 0.08,
      sustainLevel: 0.18,
      release: 0.025,
    });
    scheduleNoise(synth, dest, {
      startTime: now,
      duration: 0.135,
      peakGain: 0.22,
      filterType: 'bandpass',
      filterFreq: 1700,
      filterEndFreq: 650,
      filterQ: 0.9,
    });
  },

  // 15. Punchy crunchy super-effective hit + bright double chime!
  'hit-super': (synth, dest, now) => {
    // Heavy double crunch impact
    scheduleTone(synth, dest, {
      wave: 'gb-bass',
      freq: 280,
      endFreq: 48,
      startTime: now,
      duration: 0.15,
      peakGain: 0.34,
      attack: 0.003,
      decay: 0.1,
      sustainLevel: 0.2,
      release: 0.03,
    });
    scheduleNoise(synth, dest, {
      startTime: now,
      duration: 0.16,
      peakGain: 0.26,
      filterType: 'bandpass',
      filterFreq: 2200,
      filterEndFreq: 550,
      filterQ: 0.85,
    });
    scheduleNoise(synth, dest, {
      startTime: now + 0.065,
      duration: 0.11,
      peakGain: 0.2,
      filterType: 'bandpass',
      filterFreq: 2800,
      filterEndFreq: 1100,
      filterQ: 1.0,
      metallic: true,
    });
    // Piercing resonant super-effective sparkle chime!
    scheduleTone(synth, dest, {
      wave: '25',
      freq: noteToFreq('E6'),
      startTime: now + 0.095,
      duration: 0.07,
      peakGain: 0.2,
      attack: 0.003,
      decay: 0.04,
      sustainLevel: 0.55,
      release: 0.02,
    });
    scheduleTone(synth, dest, {
      wave: '12.5',
      freq: noteToFreq('B6'),
      startTime: now + 0.155,
      duration: 0.16,
      peakGain: 0.19,
      attack: 0.004,
      decay: 0.09,
      sustainLevel: 0.35,
      release: 0.05,
    });
  },

  // 16. Dull muted "not very effective" thud
  'hit-weak': (synth, dest, now) => {
    scheduleTone(synth, dest, {
      wave: 'triangle',
      freq: 145,
      endFreq: 80,
      startTime: now,
      duration: 0.11,
      peakGain: 0.22,
      attack: 0.006,
      decay: 0.075,
      sustainLevel: 0.18,
      release: 0.025,
    });
    scheduleNoise(synth, dest, {
      startTime: now,
      duration: 0.095,
      peakGain: 0.11,
      filterType: 'lowpass',
      filterFreq: 680,
      filterEndFreq: 340,
      filterQ: 0.7,
    });
  },

  // 17. Classic descending creature faint slide
  faint: (synth, dest, now) => {
    schedulePitchCurve(
      synth,
      dest,
      '50',
      now,
      [
        { offsetSec: 0, freq: noteToFreq('E5') },
        { offsetSec: 0.12, freq: noteToFreq('C5') },
        { offsetSec: 0.26, freq: noteToFreq('G4') },
        { offsetSec: 0.44, freq: noteToFreq('B3') },
      ],
      0.21,
      0.06
    );
    schedulePitchCurve(
      synth,
      dest,
      'triangle',
      now + 0.02,
      [
        { offsetSec: 0, freq: noteToFreq('B4') },
        { offsetSec: 0.22, freq: noteToFreq('E4') },
        { offsetSec: 0.44, freq: noteToFreq('G3') },
      ],
      0.2,
      0.06
    );
    // Soft final thud as creature drops
    scheduleNoise(synth, dest, {
      startTime: now + 0.43,
      duration: 0.08,
      peakGain: 0.13,
      filterType: 'lowpass',
      filterFreq: 650,
    });
  },

  // 18. Bright sparkling rising level-up arpeggio
  'level-up': (synth, dest, now) => {
    const arp = ['C5', 'E5', 'G5', 'B5', 'C6', 'E6', 'G6'];
    const step = 0.062;
    for (let i = 0; i < arp.length; i++) {
      const isTop = i === arp.length - 1;
      scheduleTone(synth, dest, {
        wave: '25',
        freq: noteToFreq(arp[i]),
        startTime: now + i * step,
        duration: isTop ? 0.34 : 0.075,
        peakGain: isTop ? 0.22 : 0.18,
        attack: 0.004,
        decay: isTop ? 0.14 : 0.035,
        sustainLevel: isTop ? 0.55 : 0.55,
        release: isTop ? 0.1 : 0.02,
        vibratoHz: isTop ? 6.0 : undefined,
        vibratoCents: isTop ? 10 : undefined,
        vibratoDelay: 0.12,
      });
    }
    // Radiant resolving C-major chord shimmer at peak
    const peakTime = now + (arp.length - 1) * step;
    for (const chordNote of ['C5', 'E5', 'G5']) {
      scheduleTone(synth, dest, {
        wave: 'triangle',
        freq: noteToFreq(chordNote),
        startTime: peakTime,
        duration: 0.36,
        peakGain: 0.12,
        attack: 0.008,
        decay: 0.15,
        sustainLevel: 0.5,
        release: 0.1,
      });
    }
    return { duckDurationSec: 0.9 };
  },

  // 19. THE iconic warm 5-note Handheld Healing Center melody: B4 - B4 - B4 - G#4 - E5!
  'heal-jingle': (synth, dest, now) => {
    const melody: { note: string; bell: string; offset: number; dur: number }[] = [
      // Healing Grove chime: a soft rising D major sigh (original)
      { note: 'D5', bell: 'D6', offset: 0.0, dur: 0.12 },
      { note: 'A4', bell: 'A5', offset: 0.14, dur: 0.12 },
      { note: 'F#5', bell: 'F#6', offset: 0.3, dur: 0.16 },
      { note: 'E5', bell: 'E6', offset: 0.5, dur: 0.12 },
      { note: 'D5', bell: 'A5', offset: 0.66, dur: 0.6 },
    ];

    for (let i = 0; i < melody.length; i++) {
      const m = melody[i];
      const isFinal = i === melody.length - 1;
      // Warm 50% hollow square lead
      scheduleTone(synth, dest, {
        wave: '50',
        freq: noteToFreq(m.note),
        startTime: now + m.offset,
        duration: m.dur,
        peakGain: isFinal ? 0.22 : 0.2,
        attack: 0.008,
        decay: isFinal ? 0.22 : 0.06,
        sustainLevel: isFinal ? 0.52 : 0.58,
        release: isFinal ? 0.16 : 0.045,
        vibratoHz: isFinal ? 5.2 : undefined,
        vibratoCents: isFinal ? 9 : undefined,
        vibratoDelay: 0.18,
      });
      // Crisp bell-like triangle upper-octave shimmer
      scheduleTone(synth, dest, {
        wave: 'triangle',
        freq: noteToFreq(m.bell),
        startTime: now + m.offset,
        duration: m.dur * 0.85,
        peakGain: isFinal ? 0.115 : 0.09,
        attack: 0.005,
        decay: isFinal ? 0.2 : 0.055,
        sustainLevel: 0.28,
        release: isFinal ? 0.14 : 0.035,
      });
    }

    // Sweet E-major harmonic cradle underneath
    scheduleTone(synth, dest, {
      wave: 'triangle',
      freq: noteToFreq('E4'),
      startTime: now,
      duration: 0.5,
      peakGain: 0.16,
      attack: 0.015,
      decay: 0.16,
      sustainLevel: 0.55,
      release: 0.08,
    });
    scheduleTone(synth, dest, {
      wave: 'triangle',
      freq: noteToFreq('E4'),
      startTime: now + 0.56,
      duration: 0.16,
      peakGain: 0.14,
      attack: 0.01,
      decay: 0.08,
      sustainLevel: 0.5,
      release: 0.05,
    });
    // Warm final E-major triad bloom (E4 + G#4 + B4)
    for (const note of ['E4', 'G#4', 'B4']) {
      scheduleTone(synth, dest, {
        wave: 'triangle',
        freq: noteToFreq(note),
        startTime: now + 0.76,
        duration: 0.6,
        peakGain: 0.13,
        attack: 0.012,
        decay: 0.24,
        sustainLevel: 0.45,
        release: 0.18,
      });
    }
    return { duckDurationSec: 1.55 };
  },

  // 20. Crisp classic two-tone coin ding!
  coin: (synth, dest, now) => {
    scheduleTone(synth, dest, {
      wave: '25',
      freq: noteToFreq('B5'),
      startTime: now,
      duration: 0.06,
      peakGain: 0.2,
      attack: 0.003,
      decay: 0.035,
      sustainLevel: 0.6,
      release: 0.015,
    });
    scheduleTone(synth, dest, {
      wave: '25',
      freq: noteToFreq('E6'),
      startTime: now + 0.064,
      duration: 0.23,
      peakGain: 0.21,
      attack: 0.003,
      decay: 0.14,
      sustainLevel: 0.25,
      release: 0.06,
    });
    scheduleTone(synth, dest, {
      wave: 'triangle',
      freq: noteToFreq('E7'),
      startTime: now + 0.064,
      duration: 0.14,
      peakGain: 0.075,
      attack: 0.003,
      decay: 0.09,
      sustainLevel: 0.15,
      release: 0.04,
    });
  },

  // 21. Quick fluttering escape pitter-patter
  'run-away': (synth, dest, now) => {
    const steps = ['E5', 'F#5', 'G#5', 'B5', 'D6'];
    for (let i = 0; i < steps.length; i++) {
      const t = now + i * 0.052;
      const fade = 1 - i * 0.14;
      scheduleNoise(synth, dest, {
        startTime: t,
        duration: 0.036,
        peakGain: 0.12 * fade,
        filterType: 'bandpass',
        filterFreq: 1800 + i * 280,
        filterQ: 1.4,
      });
      scheduleTone(synth, dest, {
        wave: '50',
        freq: noteToFreq(steps[i]),
        startTime: t,
        duration: 0.038,
        peakGain: 0.12 * fade,
        attack: 0.003,
        decay: 0.022,
        sustainLevel: 0.35,
        release: 0.014,
      });
    }
  },

  // 23. Signature meter is full: a bright rising two-note chime
  'burst-ready': (synth, dest, now) => {
    for (const [i, note] of (['E5', 'B5', 'E6'] as const).entries()) {
      scheduleTone(synth, dest, {
        wave: '25',
        freq: noteToFreq(note),
        startTime: now + i * 0.07,
        duration: 0.14,
        peakGain: 0.17,
        attack: 0.004,
        decay: 0.06,
        sustainLevel: 0.5,
        release: 0.05,
      });
    }
  },

  // 24. Signature wind-up: a rising whoosh under a climbing tone
  'burst-charge': (synth, dest, now) => {
    schedulePitchCurve(
      synth,
      dest,
      'triangle',
      now,
      [
        { offsetSec: 0, freq: 110 },
        { offsetSec: 0.5, freq: 330 },
        { offsetSec: 0.8, freq: 880 },
      ],
      0.2,
      0.08
    );
    scheduleNoise(synth, dest, {
      startTime: now,
      duration: 0.82,
      peakGain: 0.14,
      filterType: 'bandpass',
      filterFreq: 400,
      filterEndFreq: 4200,
      filterQ: 1.2,
    });
    return { duckDurationSec: 1.8 };
  },

  // 25. Signature impact: deep boom, long crash and a falling tail
  'burst-hit': (synth, dest, now) => {
    scheduleTone(synth, dest, {
      wave: 'gb-bass',
      freq: 190,
      endFreq: 32,
      startTime: now,
      duration: 0.5,
      peakGain: 0.42,
      attack: 0.003,
      decay: 0.3,
      sustainLevel: 0.25,
      release: 0.12,
    });
    scheduleNoise(synth, dest, {
      startTime: now,
      duration: 0.55,
      peakGain: 0.32,
      filterType: 'bandpass',
      filterFreq: 2600,
      filterEndFreq: 240,
      filterQ: 0.7,
    });
    scheduleNoise(synth, dest, {
      startTime: now + 0.09,
      duration: 0.3,
      peakGain: 0.2,
      filterType: 'bandpass',
      filterFreq: 3400,
      filterEndFreq: 900,
      filterQ: 1.0,
      metallic: true,
    });
    scheduleTone(synth, dest, {
      wave: '12.5',
      freq: noteToFreq('B6'),
      endFreq: noteToFreq('E6'),
      startTime: now + 0.12,
      duration: 0.3,
      peakGain: 0.16,
      attack: 0.004,
      decay: 0.14,
      sustainLevel: 0.3,
      release: 0.1,
    });
    return { duckDurationSec: 0.8 };
  },

  // 22. Triumphant crest fanfare
  'badge-fanfare': (synth, dest, now) => {
    // Celebratory pickup + soaring G-Major triumphant brass cadence
    const leadSeq: { note: string; harm?: string; bass?: string; offset: number; dur: number }[] = [
      { note: 'G4', harm: 'D4', bass: 'G2', offset: 0.0, dur: 0.09 },
      { note: 'B4', harm: 'G4', offset: 0.1, dur: 0.09 },
      { note: 'D5', harm: 'B4', offset: 0.2, dur: 0.09 },
      { note: 'G5', harm: 'D5', bass: 'G3', offset: 0.31, dur: 0.28 },
      { note: 'F#5', harm: 'D5', bass: 'D3', offset: 0.62, dur: 0.11 },
      { note: 'G5', harm: 'E5', bass: 'E3', offset: 0.74, dur: 0.11 },
      { note: 'A5', harm: 'E5', bass: 'C3', offset: 0.86, dur: 0.22 },
      { note: 'B5', harm: 'G5', bass: 'D3', offset: 1.1, dur: 0.11 },
      { note: 'C6', harm: 'A5', offset: 1.22, dur: 0.11 },
      { note: 'D6', harm: 'B5', bass: 'G3', offset: 1.35, dur: 0.72 },
    ];

    for (let i = 0; i < leadSeq.length; i++) {
      const n = leadSeq[i];
      const isFinal = i === leadSeq.length - 1;
      scheduleTone(synth, dest, {
        wave: '25',
        freq: noteToFreq(n.note),
        startTime: now + n.offset,
        duration: n.dur,
        peakGain: isFinal ? 0.23 : 0.2,
        attack: 0.005,
        decay: isFinal ? 0.22 : 0.05,
        sustainLevel: isFinal ? 0.65 : 0.68,
        release: isFinal ? 0.18 : 0.03,
        vibratoHz: isFinal ? 6.0 : undefined,
        vibratoCents: isFinal ? 13 : undefined,
        vibratoDelay: 0.2,
      });
      if (n.harm) {
        scheduleTone(synth, dest, {
          wave: '50',
          freq: noteToFreq(n.harm),
          startTime: now + n.offset,
          duration: n.dur,
          peakGain: isFinal ? 0.15 : 0.125,
          attack: 0.006,
          decay: isFinal ? 0.22 : 0.05,
          sustainLevel: 0.58,
          release: isFinal ? 0.18 : 0.03,
        });
      }
      if (n.bass) {
        scheduleTone(synth, dest, {
          wave: 'gb-bass',
          freq: noteToFreq(n.bass),
          startTime: now + n.offset,
          duration: isFinal ? 0.76 : 0.26,
          peakGain: 0.22,
          attack: 0.006,
          decay: 0.08,
          sustainLevel: 0.7,
          release: isFinal ? 0.18 : 0.04,
        });
      }
    }

    // Sparkling final G-major arpeggio flourish over the sustained peak!
    const sparkle = ['G5', 'B5', 'D6', 'G6'];
    for (let i = 0; i < sparkle.length; i++) {
      scheduleTone(synth, dest, {
        wave: '12.5',
        freq: noteToFreq(sparkle[i]),
        startTime: now + 1.38 + i * 0.075,
        duration: i === sparkle.length - 1 ? 0.45 : 0.1,
        peakGain: 0.11,
        attack: 0.004,
        decay: 0.08,
        sustainLevel: 0.4,
        release: 0.12,
      });
    }

    // Celebratory drum roll into final crash!
    scheduleDrumHit(synth, dest, 'K', now + 0.31, 0.85);
    scheduleDrumHit(synth, dest, 'S', now + 0.86, 0.75);
    scheduleDrumHit(synth, dest, 'S', now + 1.1, 0.65);
    scheduleDrumHit(synth, dest, 'S', now + 1.18, 0.75);
    scheduleDrumHit(synth, dest, 'S', now + 1.26, 0.85);
    scheduleDrumHit(synth, dest, 'K', now + 1.35, 0.95);
    scheduleDrumHit(synth, dest, 'C', now + 1.35, 0.95);

    return { duckDurationSec: 2.3 };
  },
};

export function triggerSfx(synth: SynthContext, dest: AudioNode, sfx: SfxId): SfxPlayResult {
  const handler = SFX_HANDLERS[sfx];
  if (!handler) return {};
  const now = synth.ctx.currentTime + 0.004;
  return handler(synth, dest, now) ?? {};
}
