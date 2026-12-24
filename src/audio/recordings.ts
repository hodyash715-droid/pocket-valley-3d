/**
 * Real recordings for the realistic picture's sound (computers only): fetched when first wanted, kept from then
 * on, and simply not heard when a file is missing. Used by weatherSound.ts and worldSound.ts.
 */

/** The loops carry a quarter second of themselves before and after, so the seam never falls on the file's edge. */
const EDGE = 0.25;

export type Load = (name: string) => Promise<AudioBuffer | null>;

export function createLoader(ctx: AudioContext, urlOf: (name: string) => string | undefined): Load {
  const kept = new Map<string, Promise<AudioBuffer | null>>();
  return (name) => {
    let file = kept.get(name);
    if (!file) {
      const url = urlOf(name);
      file = !url
        ? Promise.resolve(null)
        : fetch(url)
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
            .then((bytes) => ctx.decodeAudioData(bytes))
            .catch(() => null);
      kept.set(name, file);
    }
    return file;
  };
}

export interface Layer {
  /** How loud from now on; `glide` is the time it takes to get most of the way there, in seconds. */
  set(want: number, dt: number, glide?: number, rate?: number): void;
  stop(): void;
}

/** One recording that runs in a circle while it can be heard, and rests otherwise. */
export function createLayer(ctx: AudioContext, load: Load, name: string, into: AudioNode): Layer {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(into);
  let source: AudioBufferSourceNode | null = null, asked = false, gone = false, quiet = 0, level = 0;
  return {
    set(want, dt, glide = 0.35, rate = 1) {
      const now = ctx.currentTime;
      if (want > 0.002 && !source && !asked) {
        asked = true;
        void load(name).then((buffer) => {
          asked = false;
          if (!buffer || gone || source) return;
          source = ctx.createBufferSource();
          source.buffer = buffer;
          source.loop = true;
          source.loopStart = EDGE / 2;
          source.loopEnd = EDGE / 2 + buffer.duration - EDGE * 2;
          source.connect(gain);
          source.start(0, EDGE + Math.random() * (buffer.duration - EDGE * 3));
        });
      }
      if (Math.abs(want - level) > 0.004 || (want === 0 && level !== 0)) {
        level = want;
        gain.gain.setTargetAtTime(want, now, glide);
      }
      if (source && rate !== 1) source.playbackRate.setTargetAtTime(rate, now, 0.6);
      quiet = want > 0.002 ? 0 : quiet + dt;
      if (source && quiet > 5) {
        source.stop();
        source.disconnect();
        source = null;
      }
    },
    stop() {
      gone = true;
      source?.stop();
      source = null;
      gain.disconnect();
    },
  };
}
