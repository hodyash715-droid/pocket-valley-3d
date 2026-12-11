import type { MusicTrackId } from '../types/game';
import { noteToFreq, type DrumHit, type VoiceWave } from './synth';

export interface ParsedNote {
  freq: number;
  steps: number;
  accent: boolean;
  staccato: boolean;
  vibrato: boolean;
}

export interface ChannelConfig {
  wave: VoiceWave;
  gain: number;
  attack: number;
  decay: number;
  sustainLevel: number;
  release: number;
  gateRatio: number;
  vibratoHz?: number;
  vibratoCents?: number;
  vibratoDelay?: number;
  detuneCents?: number;
  notes: (ParsedNote | null)[];
}

export interface DrumChannelConfig {
  gain: number;
  hits: (DrumHit | null)[];
}

export interface MusicTrackData {
  id: MusicTrackId;
  bpm: number;
  stepsPerBeat: number;
  loopStartStep: number;
  totalSteps: number;
  lead: ChannelConfig;
  harmony: ChannelConfig;
  bass: ChannelConfig;
  drums: DrumChannelConfig;
}

const STEPS_PER_BAR = 16;

/**
 * Parse bar strings into 16th-note step events.
 * Token syntax (16 whitespace-separated tokens per bar):
 *   "."      = rest
 *   "-"      = extend previous note by 1 step
 *   "C5"     = normal note
 *   "C5!"    = accented note (+18% volume)
 *   "C5*"    = staccato note (crisp short gate)
 *   "C5~"    = expressive note (enables gentle delayed vibrato)
 */
function parseMelodyBars(bars: string[]): (ParsedNote | null)[] {
  const totalSteps = bars.length * STEPS_PER_BAR;
  const result: (ParsedNote | null)[] = new Array(totalSteps).fill(null);
  let lastNote: ParsedNote | null = null;

  for (let b = 0; b < bars.length; b++) {
    const tokens = bars[b].trim().split(/\s+/);
    if (tokens.length !== STEPS_PER_BAR) {
      throw new Error(
        `[Audio] Melody bar ${b} expected ${STEPS_PER_BAR} tokens, got ${tokens.length}: "${bars[b]}"`
      );
    }
    for (let s = 0; s < STEPS_PER_BAR; s++) {
      const idx = b * STEPS_PER_BAR + s;
      const tok = tokens[s];
      if (tok === '.') {
        lastNote = null;
        continue;
      }
      if (tok === '-') {
        if (lastNote) {
          lastNote.steps += 1;
        }
        continue;
      }

      let noteStr = tok;
      let accent = false;
      let staccato = false;
      let vibrato = false;

      while (noteStr.length > 0) {
        const tail = noteStr[noteStr.length - 1];
        if (tail === '!') {
          accent = true;
          noteStr = noteStr.slice(0, -1);
        } else if (tail === '*') {
          staccato = true;
          noteStr = noteStr.slice(0, -1);
        } else if (tail === '~') {
          vibrato = true;
          noteStr = noteStr.slice(0, -1);
        } else {
          break;
        }
      }

      const parsed: ParsedNote = {
        freq: noteToFreq(noteStr),
        steps: 1,
        accent,
        staccato,
        vibrato,
      };
      result[idx] = parsed;
      lastNote = parsed;
    }
  }
  return result;
}

const VALID_DRUMS = new Set<string>(['K', 'S', 'H', 'O', 'T', 'C']);

function parseDrumBars(bars: string[]): (DrumHit | null)[] {
  const totalSteps = bars.length * STEPS_PER_BAR;
  const result: (DrumHit | null)[] = new Array(totalSteps).fill(null);

  for (let b = 0; b < bars.length; b++) {
    const tokens = bars[b].trim().split(/\s+/);
    if (tokens.length !== STEPS_PER_BAR) {
      throw new Error(
        `[Audio] Drum bar ${b} expected ${STEPS_PER_BAR} tokens, got ${tokens.length}: "${bars[b]}"`
      );
    }
    for (let s = 0; s < STEPS_PER_BAR; s++) {
      const tok = tokens[s];
      if (tok === '.') continue;
      if (!VALID_DRUMS.has(tok)) {
        throw new Error(`[Audio] Invalid drum token "${tok}" in bar ${b}`);
      }
      result[b * STEPS_PER_BAR + s] = tok as DrumHit;
    }
  }
  return result;
}

const EMPTY_BAR = '. . . . . . . . . . . . . . . .';

// ============================================================================
// 1. TITLE THEME — Heroic 8-bit Adventure Fanfare & Bright Arpeggiated Theme
//    Key: C Major / G Major | 136 BPM | 2-bar intro + 8-bar loop
// ============================================================================
const titleTrack: MusicTrackData = {
  id: 'title',
  bpm: 136,
  stepsPerBeat: 4,
  loopStartStep: 32,
  totalSteps: 160,
  lead: {
    wave: '25',
    gain: 0.19,
    attack: 0.008,
    decay: 0.06,
    sustainLevel: 0.65,
    release: 0.035,
    gateRatio: 0.84,
    vibratoHz: 5.8,
    vibratoCents: 11,
    vibratoDelay: 0.16,
    notes: parseMelodyBars([
      // Intro Bar 1-2: Heroic ascending fanfare
      'G4 - C5 - E5 - G5! - - - E5 G5 A5 - G5 -',
      'F5 - E5 - D5 - G5!~ - - - - - G4* A4* B4* D5*',
      // A Section (Bars 3-6): Uplifting main adventure melody
      'C5! - - G4 E5 - - C5 G5~ - - E5 F5 E5 D5 C5',
      'D5 - - B4 G4 - B4 D5 E5~ - - C5 A4 - C5 E5',
      'F5! - - A5 G5 F5 E5 D5 E5~ - - G5 C5 - E5 G5',
      'A5 - F5 D5 F5 - D5 A4 B4 - D5 G5 F5 E5 D5 B4',
      // B Section (Bars 7-10): Bright heroic climb & triumphant resolution
      'A5!~ - - E5 C5 - E5 A5 G5~ - - E5 B4 - E5 G5',
      'F5 - A5 C6 B5 A5 G5 F5 G5~ - - D5 B4 - D5 G5',
      'A5! - G5 F5 G5 - A5 B5 C6!~ - - G5 E5 - G5 C6',
      'D6 - C6 B5 A5 - G5 F5 G5!~ - - - G4* A4* B4* D5*',
    ]),
  },
  harmony: {
    wave: '12.5',
    gain: 0.115,
    attack: 0.006,
    decay: 0.05,
    sustainLevel: 0.5,
    release: 0.025,
    gateRatio: 0.72,
    notes: parseMelodyBars([
      // Intro harmony
      'E4 - G4 - C5 - E5 - - - C5 E5 F5 - E5 -',
      'D5 - C5 - B4 - D5 - - - - - . . . .',
      // Sparkling 16th-note arpeggios & harmonic motion
      'C4 E4 G4 C5 E4 G4 C5 E5 C4 E4 G4 C5 E4 G4 C5 G4',
      'G4 B4 D5 G5 B4 D5 G4 B4 A4 C5 E5 A5 C5 E5 A4 C5',
      'F4 A4 C5 F5 A4 C5 F4 A4 E4 G4 C5 E5 G4 C5 E4 G4',
      'D4 F4 A4 D5 F4 A4 D4 F4 G4 B4 D5 G5 F5 D5 B4 G4',
      // B Section soaring counter-arpeggio
      'A4 C5 E5 A5 E5 C5 A4 C5 E4 G4 B4 E5 B4 G4 E4 G4',
      'F4 A4 C5 F5 C5 A4 F4 A4 G4 B4 D5 G5 D5 B4 G4 B4',
      'F4 A4 C5 F5 G4 B4 D5 G5 E4 G4 C5 E5 A4 C5 E5 A5',
      'D4 F4 A4 D5 F4 A4 D5 C5 B4 D5 G5 D5 B4 G4 D4 G4',
    ]),
  },
  bass: {
    wave: 'gb-bass',
    gain: 0.21,
    attack: 0.008,
    decay: 0.06,
    sustainLevel: 0.72,
    release: 0.03,
    gateRatio: 0.78,
    notes: parseMelodyBars([
      // Intro bass
      'C3 - . C3 G3 - . G3 C3 - . E3 F3 - E3 -',
      'D3 - C3 - G2 - G3 - G2 . G3 . G2 . B2 .',
      // A Section buoyant adventure bass
      'C3 . G3 . C3 . E3 . C3 . G3 . E3 . C3 .',
      'G2 . D3 . B2 . G2 . A2 . E3 . C3 . A2 .',
      'F2 . C3 . A2 . F2 . E2 . C3 . G2 . E2 .',
      'D2 . A2 . F2 . D2 . G2 . D3 . B2 . G2 .',
      // B Section driving lift
      'A2 . E3 . A2 . C3 . E2 . B2 . E2 . G2 .',
      'F2 . C3 . F2 . A2 . G2 . D3 . G2 . B2 .',
      'F2 . C3 . G2 . D3 . E2 . C3 . A2 . E3 .',
      'D2 . A2 . F2 . D2 . G2 . D3 . G2 . B2 .',
    ]),
  },
  drums: {
    gain: 0.82,
    hits: parseDrumBars([
      'C . H . S . H . K . H K S . H S',
      'K . H . S . H . K . S T S T S S',
      'C . H . S . H K . H K . S . H .',
      'K . H . S . H K . H K . S . H S',
      'K . H . S . H K . H K . S . H .',
      'K . H . S . H K . H S . T . S S',
      'C . H . S . H K . H K . S . H .',
      'K . H . S . H K . H K . S . O .',
      'C . H . S . H K . H K . S . H K',
      'K . H . S . H K S . T S T S S S',
    ]),
  },
};

// ============================================================================
// 2. TOWN THEME — Willowbrook: warm, gentle original lullaby
//    Key: G Major | 102 BPM | 8-bar intimate 3-channel loop (no drums)
// ============================================================================
const townTrack: MusicTrackData = {
  id: 'town',
  bpm: 102,
  stepsPerBeat: 4,
  loopStartStep: 0,
  totalSteps: 128,
  lead: {
    wave: '50',
    gain: 0.165,
    attack: 0.016,
    decay: 0.12,
    sustainLevel: 0.56,
    release: 0.065,
    gateRatio: 0.88,
    vibratoHz: 4.8,
    vibratoCents: 9,
    vibratoDelay: 0.22,
    notes: parseMelodyBars([
      // A Section (Bars 1-4): Willowbrook morning
      'G4 - B4 - D5 - - B4 C5 - B4 - A4 - G4 -',
      'E4 - G4 - C5 - - B4 A4 - - - . . D4 -',
      'G4 - B4 - E5 - - D5 C5 - B4 - C5 - D5 -',
      'A4~ - - - - - . . B4 - C5 - B4 - A4 -',
      // B Section (Bars 5-8): the road home
      'B4 - D5 - G5 - - F#5 E5 - D5 - E5 - C5 -',
      'A4 - C5 - E5 - - D5 C5 - B4 - A4 - F#4 -',
      'G4 - B4 - D5 - - C5 B4 - A4 - B4 - A4 -',
      'G4~ - - - - - - - . . . . . . . .',
    ]),
  },
  harmony: {
    wave: '50',
    gain: 0.088,
    attack: 0.014,
    decay: 0.14,
    sustainLevel: 0.36,
    release: 0.07,
    gateRatio: 0.8,
    detuneCents: 3,
    notes: parseMelodyBars([
      // Music-box broken chords: G | C Am | Em | D | G | Am D | G D | G
      'G3 . B3 . D4 . B3 . G3 . B3 . D4 . B3 .',
      'C4 . E4 . G4 . E4 . A3 . C4 . E4 . C4 .',
      'E3 . G3 . B3 . G3 . E3 . G3 . B3 . G3 .',
      'D4 . F#4 . A4 . F#4 . D4 . F#4 . A4 . F#4 .',
      'G3 . B3 . D4 . G4 . D4 . B3 . D4 . G4 .',
      'A3 . C4 . E4 . C4 . D4 . F#4 . A4 . F#4 .',
      'G3 . B3 . D4 . B3 . D4 . F#4 . A4 . F#4 .',
      'G3 . B3 . D4 . G4 . D4 - B3 - G3 - . .',
    ]),
  },
  bass: {
    wave: 'triangle',
    gain: 0.23,
    attack: 0.015,
    decay: 0.1,
    sustainLevel: 0.72,
    release: 0.06,
    gateRatio: 0.84,
    notes: parseMelodyBars([
      'G2 - - - D3 - - - G2 - - - B2 - - -',
      'C3 - - - G2 - - - A2 - - - E2 - - -',
      'E2 - - - B2 - - - E2 - - - G2 - - -',
      'D2 - - - A2 - - - D3 - - - A2 - - -',
      'G2 - - - D3 - - - G2 - - - B2 - - -',
      'A2 - - - E2 - - - D2 - - - A2 - - -',
      'G2 - - - D3 - - - D2 - - - A2 - - -',
      'G2 - - - D3 - - - G2 - - - G2 - . .',
    ]),
  },
  drums: {
    gain: 0,
    hits: parseDrumBars([
      EMPTY_BAR,
      EMPTY_BAR,
      EMPTY_BAR,
      EMPTY_BAR,
      EMPTY_BAR,
      EMPTY_BAR,
      EMPTY_BAR,
      EMPTY_BAR,
    ]),
  },
};

// ============================================================================
// 3. ROUTE THEME — Bouncy, Cheerful, Whistling Meadow Trail Adventure March
//    Key: F Major | 132 BPM | 8-bar upbeat loop
// ============================================================================
const routeTrack: MusicTrackData = {
  id: 'route',
  bpm: 132,
  stepsPerBeat: 4,
  loopStartStep: 0,
  totalSteps: 128,
  lead: {
    wave: '25',
    gain: 0.18,
    attack: 0.007,
    decay: 0.055,
    sustainLevel: 0.6,
    release: 0.03,
    gateRatio: 0.8,
    vibratoHz: 5.5,
    vibratoCents: 10,
    vibratoDelay: 0.18,
    notes: parseMelodyBars([
      // A Section (Bars 1-4): Sunny whistling Meadow Trail march
      'F4* A4* C5 - A4* C5* F5! - E5* D5* C5* A4* C5 - . A4*',
      'G4* Bb4* D5 - C5* Bb4* G4* E4* F4* A4* C5 - A4 - . C5*',
      'D5! - F5 - D5* C5* Bb4* D5* C5 - A4 - F4 - A4 C5',
      'Bb4* A4* G4* Bb4* D5 - C5 Bb4 C5! - G4* A4* Bb4* G4* E4* G4*',
      // B Section (Bars 5-8): Skipping upbeat outdoor melody
      'A4* D5* F5! - E5* D5* C5* A4* E5 - C5 - A4 - C5 E5',
      'F5! - D5 - Bb4* D5* F5* D5* C5 - A4 - F4 - A4 C5',
      'G4* Bb4* D5 - C5* Bb4* A4* G4* A4* C5* E5 - D5* C5* Bb4* G4*',
      'F4* A4* C5* F5* A5! - G5* E5* F5!~ - - - C5* . . .',
    ]),
  },
  harmony: {
    wave: '50',
    gain: 0.105,
    attack: 0.008,
    decay: 0.06,
    sustainLevel: 0.45,
    release: 0.025,
    gateRatio: 0.65,
    notes: parseMelodyBars([
      // Bouncy off-beat chord stabs & sweet thirds
      '. . A4* . . . C5* . C5* Bb4* A4* F4* A4* . . .',
      '. . G4* . . . E4* . . . A4* . F4* . . .',
      'Bb4* . D5* . Bb4* A4* G4* Bb4* A4* . F4* . C4* . F4* A4*',
      'G4* . Bb4* . Bb4* . A4* G4* E4* . E4* F4* G4* E4* C4* E4*',
      // B Section playful echo harmony
      '. . D5* . C5* Bb4* A4* F4* C5* . A4* . E4* . A4* C5*',
      'D5* . Bb4* . F4* Bb4* D5* Bb4* A4* . F4* . C4* . F4* A4*',
      'D4* G4* Bb4* . A4* G4* F4* E4* E4* G4* C5* . Bb4* A4* G4* E4*',
      'C4* F4* A4* C5* F5* . E5* C5* A4* . C5* . A4* . . .',
    ]),
  },
  bass: {
    wave: 'gb-bass',
    gain: 0.21,
    attack: 0.007,
    decay: 0.055,
    sustainLevel: 0.68,
    release: 0.028,
    gateRatio: 0.72,
    notes: parseMelodyBars([
      'F2 . C3 . F2 . A2 . F2 . C3 . A2 . F2 .',
      'C2 . G2 . E2 . C2 . F2 . C3 . A2 . F2 .',
      'Bb2 . F3 . D3 . Bb2 . F2 . C3 . A2 . F2 .',
      'G2 . D3 . Bb2 . G2 . C3 . G2 . E2 . C2 .',
      'D2 . A2 . F2 . D2 . A2 . E3 . C3 . A2 .',
      'Bb2 . F3 . D3 . Bb2 . F2 . C3 . A2 . F2 .',
      'G2 . D3 . Bb2 . G2 . C3 . G2 . E2 . C2 .',
      'F2 . C3 . C2 . G2 . F2 . C3 . F2* . . .',
    ]),
  },
  drums: {
    gain: 0.74,
    hits: parseDrumBars([
      'K . H . S . H K . H K . S . H .',
      'K . H . S . H K . H K . S . H S',
      'K . H . S . H K . H K . S . H .',
      'K . H . S . H K . H S . T . S S',
      'K . H . S . H K . H K . S . H .',
      'K . H . S . H K . H K . S . O .',
      'K . H . S . H K . H K . S . H K',
      'K . H . S . H K K . S . K . . .',
    ]),
  },
};

// ============================================================================
// 4. WILD BATTLE THEME — Urgent, High-Energy Wild Encounter Battle
//    Key: E Minor | 158 BPM | 2-bar frantic intro + 8-bar intense loop
// ============================================================================
const wildBattleTrack: MusicTrackData = {
  id: 'wild-battle',
  bpm: 158,
  stepsPerBeat: 4,
  loopStartStep: 32,
  totalSteps: 160,
  lead: {
    wave: '25',
    gain: 0.195,
    attack: 0.005,
    decay: 0.045,
    sustainLevel: 0.66,
    release: 0.025,
    gateRatio: 0.82,
    vibratoHz: 6.4,
    vibratoCents: 13,
    vibratoDelay: 0.14,
    notes: parseMelodyBars([
      // Intro Bars 1-2: Frantic chromatic-arpeggio wild encounter surge!
      'E4* G4* B4* E5* F4* A4* C5* F5* F#4* A#4* C#5* F#5* G4* B4* D5* G5*',
      'B5! . A5* G5* F#5* E5* D#5* B4* E5! . B4* E5* G5* F#5* E5* D#5*',
      // A Section (Bars 3-6): Punchy urgent battle melody
      'E5! . E5* G5* B5 - A5* G5* F#5* G5* A5* F#5* G5* E5* B4* E5*',
      'D5! . D5* F#5* A5 - G5* F#5* E5* F#5* G5* E5* C5* E5* G5* C6*',
      'B5! - A5* G5* F#5! - D#5* F#5* E5* G5* B5* E6* B5* G5* E5* B4*',
      'C5! . E5* G5* C6* B5* A5* G5* F#5! . D#5* B4* B4* D#5* F#5* A5*',
      // B Section (Bars 7-10): High-stakes soaring climb
      'A5! - E5* A5* C6~ - B5* A5* G5! - E5* G5* B5~ - A5* G5*',
      'F#5* A5* D6* A5* F#5* A5* C6* A5* B5! . F#5* D#5* B4* D#5* F#5* B5*',
      'C5* E5* G5* C6* B5* G5* E5* G5* D5* F#5* A5* D6* C6* A5* F#5* A5*',
      'E6! - B5* G5* E5* G5* B5* E6* D#6! - B5* F#5* D#5* F#5* B5* D#6*',
    ]),
  },
  harmony: {
    wave: '12.5',
    gain: 0.115,
    attack: 0.005,
    decay: 0.04,
    sustainLevel: 0.48,
    release: 0.02,
    gateRatio: 0.68,
    notes: parseMelodyBars([
      // Intro tension backing
      'B3* E4* G4* B4* C4* F4* A4* C5* C#4* F#4* A#4* C#5* D4* G4* B4* D5*',
      'F#5* . E5* D5* C5* B4* A4* F#4* G4* . G4* B4* E5* D5* C5* B4*',
      // A Section interlocking stabs & counter-motion
      'B4* . B4* E5* G5 - F#5* E5* D5* E5* F#5* D5* E5* B4* G4* B4*',
      'A4* . A4* D5* F#5 - E5* D5* C5* D5* E5* C5* G4* C5* E5* G5*',
      'F#5* - E5* D#5* B4* - A4* B4* B4* E5* G5* B5* G5* E5* B4* G4*',
      'G4* . C5* E5* G5* G5* F#5* E5* D#5* . B4* F#4* F#4* B4* D#5* F#5*',
      // B Section rapid 16th-note battle arpeggios
      'E4* A4* C5* E5* A4* C5* E5* A5* E4* G4* B4* E5* G4* B4* E5* G5*',
      'D4* F#4* A4* D5* F#4* A4* D5* F#5* D#4* F#4* B4* D#5* F#4* B4* D#5* F#5*',
      'E4* G4* C5* E5* G4* C5* E5* G5* F#4* A4* D5* F#5* A4* D5* F#5* A5*',
      'G4* B4* E5* G5* B4* E5* G5* B5* F#4* B4* D#5* F#5* B4* D#5* F#5* B5*',
    ]),
  },
  bass: {
    wave: 'gb-bass',
    gain: 0.22,
    attack: 0.004,
    decay: 0.04,
    sustainLevel: 0.65,
    release: 0.02,
    gateRatio: 0.72,
    notes: parseMelodyBars([
      // Intro rising tension bass
      'E2* E3* E2* E3* F2* F3* F2* F3* F#2* F#3* F#2* F#3* G2* G3* G2* G3*',
      'B2* B1* B2* B1* B2* B1* B2* B1* E2* E3* E2* E3* B2* B2* B2* B2*',
      // Driving 16th-note octave battle ostinato!
      'E2* E3* E2* E3* E2* E3* E2* E3* E2* E3* B2* E3* G2* B2* E2* B2*',
      'D2* D3* D2* D3* D2* D3* A2* D3* C2* C3* C2* C3* C2* G2* C3* G2*',
      'B1* B2* B1* B2* B1* F#2* B2* F#2* E2* E3* E2* E3* E2* B2* G2* E2*',
      'C2* C3* C2* C3* C2* G2* C3* G2* B1* B2* B1* B2* B1* F#2* B2* D#2*',
      // B Section relentless drive
      'A2* A3* A2* A3* A2* E3* C3* A2* E2* E3* E2* E3* E2* B2* G2* E2*',
      'D2* D3* D2* D3* D2* A2* F#2* D2* B1* B2* B1* B2* B1* F#2* D#2* B1*',
      'C2* C3* C2* C3* C2* G2* E2* C2* D2* D3* D2* D3* D2* A2* F#2* D2*',
      'E2* E3* E2* E3* E2* B2* G2* E2* B1* B2* B1* B2* B1* B2* F#2* D#2*',
    ]),
  },
  drums: {
    gain: 0.86,
    hits: parseDrumBars([
      'C . K . S . K . K . K . S . K S',
      'K . S . K S K . C . S T S T S S',
      'C . H K S . H K K . H K S . H K',
      'K . H K S . H K K . H K S . O S',
      'K . H K S . H K K . H K S . H K',
      'K . H K S . H K K . S . T S T S',
      'C . H K S . H K K . H K S . H K',
      'K . H K S . H K K . H K S . T S',
      'K . H K S . H K K . H K S . O K',
      'C . H K S . H K K S T S T S S S',
    ]),
  },
};

// ============================================================================
// 5. TRAINER / HALL WARDEN BATTLE — Dramatic Heroic Rival & Hall Warden Theme
//    Key: D Minor -> F Major -> A7 | 166 BPM | 2-bar intro + 8-bar epic loop
// ============================================================================
const trainerBattleTrack: MusicTrackData = {
  id: 'trainer-battle',
  bpm: 166,
  stepsPerBeat: 4,
  loopStartStep: 32,
  totalSteps: 160,
  lead: {
    wave: '25',
    gain: 0.2,
    attack: 0.005,
    decay: 0.05,
    sustainLevel: 0.68,
    release: 0.028,
    gateRatio: 0.84,
    vibratoHz: 6.2,
    vibratoCents: 14,
    vibratoDelay: 0.13,
    notes: parseMelodyBars([
      // Intro Bars 1-2: Aggressive Rival/Hall Warden challenge fanfare!
      'D5! . . D5* F5* E5* D5* C#5* D5! . . A4* D5* E5* F5* G5*',
      'A5! . . G5* F5* E5* D5* C5* A4! . C#5* E5* A5! - . .',
      // A Section (Bars 3-6): Fierce minor-key heroic melody
      'D5! - - A4 F5 - E5 D5 A5!~ - - F5 E5 D5 C#5 D5',
      'C5! - - G4 E5 - D5 C5 Bb4! - D5 F5 A5~ - G5 F5',
      'G5! - Bb5 A5 G5 F5 E5 D5 F5~ - - D5 A4 - D5 F5',
      'Bb5! - A5 G5 F5 E5 D5 C#5 E5!~ - A5 - G5* F5* E5* C#5*',
      // B Section (Bars 7-10): Heroic minor-to-major lift & dramatic climax!
      'F5! - - C5 A5 - G5 F5 G5!~ - - E5 C5 - E5 G5',
      'Bb5! - - G5 D5 - G5 Bb5 A5!~ - - F5 D5 - F5 A5',
      'Bb5! - A5 G5 C6! - Bb5 A5 A5~ - G5 F5 C6 - A5 F5',
      'G5! - Bb5 D6 C#6! - A5 G5 A5!~ - E5 C#5 A4* C#5* E5* G5*',
    ]),
  },
  harmony: {
    wave: '50',
    gain: 0.125,
    attack: 0.005,
    decay: 0.045,
    sustainLevel: 0.54,
    release: 0.025,
    gateRatio: 0.74,
    notes: parseMelodyBars([
      // Intro power harmony
      'A4! . . A4* D5* C#5* Bb4* A4* A4! . . F4* A4* C5* D5* E5*',
      'F5! . . E5* D5* C5* Bb4* A4* E4! . A4* C#5* E5! - . .',
      // A Section dramatic harmonized thirds/sixths
      'A4 - - F4 D5 - C5 Bb4 F5 - - D5 C#5 Bb4 A4 A4',
      'G4 - - E4 C5 - Bb4 A4 F4 - Bb4 D5 F5 - E5 D5',
      'D5 - G5 F5 E5 D5 C5 Bb4 D5 - - A4 F4 - A4 D5',
      'G5 - F5 E5 D5 C#5 Bb4 A4 C#5 - E5 - E5* D5* C#5* A4*',
      // B Section soaring heroic counter-harmony
      'C5 - - A4 F5 - E5 C5 E5 - - C5 G4 - C5 E5',
      'G5 - - D5 Bb4 - D5 G5 F5 - - D5 A4 - D5 F5',
      'G5 - F5 D5 G5 - G5 F5 F5 - E5 C5 A5 - F5 C5',
      'D5 - G5 Bb5 A5 - E5 C#5 E5 - C#5 A4 E4* A4* C#5* E5*',
    ]),
  },
  bass: {
    wave: 'gb-bass',
    gain: 0.225,
    attack: 0.004,
    decay: 0.04,
    sustainLevel: 0.68,
    release: 0.02,
    gateRatio: 0.76,
    notes: parseMelodyBars([
      // Intro gallop
      'D2! . . D2* D2* A2* D3* A2* D2! . . D2* D2* A2* D3* C3*',
      'Bb2! . . Bb2* Bb2* F2* Bb2* G2* A2! . A2* E2* A1! . E2* A2*',
      // A Section galloping epic rock-chiptune bass
      'D2* D3* D2* A2* D2* D3* A2* D2* D2* D3* D2* A2* F2* A2* D2* A2*',
      'C2* C3* C2* G2* C2* C3* G2* C2* Bb1* Bb2* Bb1* F2* Bb1* Bb2* F2* Bb1*',
      'G2* G3* G2* D3* G2* Bb2* D3* G2* D2* D3* D2* A2* D2* F2* A2* D2*',
      'Bb1* Bb2* Bb1* F2* G2* Bb2* D3* G2* A2* A1* A2* E2* A2* A1* E2* A2*',
      // B Section soaring major-lift gallop
      'F2* F3* F2* C3* F2* A2* C3* F2* C2* C3* C2* G2* C2* E2* G2* C2*',
      'G2* G3* G2* D3* G2* Bb2* D3* G2* D2* D3* D2* A2* D2* F2* A2* D2*',
      'Bb1* Bb2* Bb1* F2* C2* C3* C2* G2* F2* F3* F2* C3* F2* A2* C3* F2*',
      'G2* G3* G2* D3* A2* A1* E2* A2* A2* A1* E2* A2* A2* E2* C#2* A1*',
    ]),
  },
  drums: {
    gain: 0.88,
    hits: parseDrumBars([
      'C . . K S . K K C . . K S . T S',
      'C . . K S . K K C . T T S T S S',
      'C . H K S . H K K K H K S . H K',
      'K . H K S . H K K K H K S . O S',
      'K . H K S . H K K K H K S . H K',
      'K . H K S . H K K S H K T S T S',
      'C . H K S . H K K K H K S . H K',
      'K . H K S . H K K K H K S . O K',
      'C . H K S . H K K K H K S . H K',
      'K . H K S . H K C S T S T S S S',
    ]),
  },
};

// ============================================================================
// 6. VICTORY THEME — Triumphant Fanfare Intro + Celebration Loop
//    Key: C Major | 144 BPM | 2-bar triumphant fanfare + 4-bar joyful loop
// ============================================================================
const victoryTrack: MusicTrackData = {
  id: 'victory',
  bpm: 144,
  stepsPerBeat: 4,
  loopStartStep: 32,
  totalSteps: 96,
  lead: {
    wave: '25',
    gain: 0.195,
    attack: 0.006,
    decay: 0.055,
    sustainLevel: 0.66,
    release: 0.032,
    gateRatio: 0.82,
    vibratoHz: 5.8,
    vibratoCents: 11,
    vibratoDelay: 0.16,
    notes: parseMelodyBars([
      // Intro Fanfare (Bars 1-2): Unmistakable classic RPG victory fanfare!
      'C5! . C5* C5* E5! - G5! - C6!~ - - - B5* A5* G5* F5*',
      'A5! - G5* F5* G5! - E5* C5* D5! - G5! - G4* A4* B4* D5*',
      // Celebration Loop (Bars 3-6): Cheerful bouncing victory dance!
      'E5! - C5* E5* G5 - C6* G5* B5 - G5* D5* G5 - . .',
      'A5! - E5* A5* C6 - B5* A5* F5! - C5* F5* A5 - G5* F5*',
      'E5* G5* C6! - G5* E5* C5* E5* D5* G5* B5! - A5* G5* F5* D5*',
      'F5* A5* C6! - B5* A5* G5* B5* C6!~ - - - G5* . E5* .',
    ]),
  },
  harmony: {
    wave: '12.5',
    gain: 0.12,
    attack: 0.005,
    decay: 0.045,
    sustainLevel: 0.5,
    release: 0.025,
    gateRatio: 0.72,
    notes: parseMelodyBars([
      // Fanfare brass harmony
      'G4! . G4* G4* C5! - E5! - G5! - - - G5* F5* E5* D5*',
      'F5! - E5* D5* E5! - C5* G4* B4! - D5! - . . . .',
      // Sparkling festive celebration arpeggios
      'C5* G4* E4* G4* C5* E5* G5* E5* D5* B4* G4* B4* D5* G5* D5* B4*',
      'C5* A4* E4* A4* C5* E5* A5* E5* C5* A4* F4* A4* C5* F5* C5* A4*',
      'C5* E5* G5* E5* C5* G4* E4* G4* B4* D5* G5* D5* B4* G4* D4* G4*',
      'A4* C5* F5* C5* G4* B4* D5* G5* E5* G5* C6* G5* E5* . C5* .',
    ]),
  },
  bass: {
    wave: 'gb-bass',
    gain: 0.21,
    attack: 0.006,
    decay: 0.05,
    sustainLevel: 0.7,
    release: 0.028,
    gateRatio: 0.76,
    notes: parseMelodyBars([
      // Fanfare bass
      'C3! . C3* C3* C3 - G2 - C3 - G2 - C3 . E3 .',
      'F2 - A2 - C3 - E2 - G2 - D3 - G2 . B2 .',
      // Bouncy celebratory bassline
      'C3 . G2 . C3 . E3 . G2 . D3 . B2 . G2 .',
      'A2 . E3 . C3 . A2 . F2 . C3 . A2 . F2 .',
      'C3 . G2 . E2 . C2 . G2 . D3 . B2 . G2 .',
      'F2 . C3 . G2 . D3 . C3 . G2 . C3* . . .',
    ]),
  },
  drums: {
    gain: 0.8,
    hits: parseDrumBars([
      'C . S S K . S . C . H K S . T S',
      'K . H . S . H . K . S . T S S S',
      'C . H . S . H K . H K . S . H .',
      'K . H . S . H K . H K . S . H S',
      'K . H . S . H K . H K . S . O .',
      'K . H . S . H K C . S . K . S .',
    ]),
  },
};

// ============================================================================
// 7. EVOLUTION THEME — Suspenseful Rising Rhythmic Pulse Building Anticipation
//    Key: Rising C -> D -> E -> F -> G | 126 BPM | 4-bar hypnotic tension loop
// ============================================================================
const evolutionTrack: MusicTrackData = {
  id: 'evolution',
  bpm: 126,
  stepsPerBeat: 4,
  loopStartStep: 0,
  totalSteps: 64,
  lead: {
    wave: '25',
    gain: 0.175,
    attack: 0.005,
    decay: 0.045,
    sustainLevel: 0.48,
    release: 0.025,
    gateRatio: 0.62,
    notes: parseMelodyBars([
      // Bar 1: C / Am glowing alternating shimmer
      'C5* G4* C5* G4* E5* G4* E5* G4* C5* A4* C5* A4* E5* A4* E5* A4*',
      // Bar 2: Step up to D / Bm
      'D5* A4* D5* A4* F#5* A4* F#5* A4* D5* B4* D5* B4* F#5* B4* F#5* B4*',
      // Bar 3: Rising energy E -> F
      'E5* B4* E5* B4* G#5* B4* G#5* B4* F5* C5* F5* C5* A5* C5* A5* C5*',
      // Bar 4: High-anticipation crescendo shimmer on G!
      'G5* D5* G5* D5* B5* D5* B5* D5* G5* B5* D6* B5* G5! B5! D6! G6!',
    ]),
  },
  harmony: {
    wave: '50',
    gain: 0.11,
    attack: 0.008,
    decay: 0.06,
    sustainLevel: 0.45,
    release: 0.03,
    gateRatio: 0.65,
    notes: parseMelodyBars([
      'G4* . C5* . G4* . C5* . A4* . C5* . A4* . C5* .',
      'A4* . D5* . A4* . D5* . B4* . D5* . B4* . D5* .',
      'B4* . E5* . B4* . E5* . C5* . F5* . C5* . F5* .',
      'D5* G5* D5* G5* D5* G5* B5* G5* D5* G5* B5* G5* D6* B5* G5* D6*',
    ]),
  },
  bass: {
    wave: 'triangle',
    gain: 0.24,
    attack: 0.006,
    decay: 0.06,
    sustainLevel: 0.65,
    release: 0.03,
    gateRatio: 0.72,
    notes: parseMelodyBars([
      'C3 . . C3 . . C3 . A2 . . A2 . . A2 .',
      'D3 . . D3 . . D3 . B2 . . B2 . . B2 .',
      'E3 . . E3 . . E3 . F3 . . F3 . . F3 .',
      'G3 . G3 . G3 . G3 . G3* G3* G3* G3* G3* G3* G3* G3*',
    ]),
  },
  drums: {
    gain: 0.62,
    hits: parseDrumBars([
      'K . . . H . . . K . . . H . . .',
      'K . H . H . H . K . H . H . H .',
      'K . H . S . H . K . H . S . H K',
      'K . H K S . H K K H K H S T S C',
    ]),
  },
};

export const MUSIC_TRACKS: Record<MusicTrackId, MusicTrackData> = {
  title: titleTrack,
  town: townTrack,
  route: routeTrack,
  'wild-battle': wildBattleTrack,
  'trainer-battle': trainerBattleTrack,
  victory: victoryTrack,
  evolution: evolutionTrack,
};
