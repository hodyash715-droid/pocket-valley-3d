/** Phones with the realistic picture: how large the world is drawn. A phone's screen shows three or more dots for every
 *  one drawn, so a smaller picture is seen at once as blocks. A phone therefore keeps its picture sharp and is content
 *  with a calm 30 pictures a second (battery savers hold it there anyway); it gives up layers before sharpness, and
 *  nothing is remembered: a warm phone or a download in the background must not spoil the next game. */
export const PHONE_SIZES = [1.25, 1.1, 1] as const;
const SLOW = 1 / 27; // clearly under 30 pictures a second
const STALL = 1 / 22; // only then the last bit of sharpness goes
const EASY = 1 / 40;

export class PhonePace {
  private step = 0;
  private slow = 0;
  private easy = 0;
  private wait = 12; // calm seconds before a larger picture is tried again; longer each time it did not last

  get size(): number {
    return PHONE_SIZES[this.step];
  }

  /** `pace` = seconds a picture lately. Answers what to do now: another size, a lower picture level, or nothing. */
  next(dt: number, pace: number, canLowerLevel: boolean): 'size' | 'level' | 'heavy' | null {
    this.slow = pace > SLOW ? this.slow + dt : 0;
    this.easy = pace < EASY ? this.easy + dt : 0;
    if (this.slow > 3) {
      this.slow = 0;
      if (this.step === 0) return this.moveTo(1);
      if (canLowerLevel) return 'level';
      if (pace > STALL) return this.step < PHONE_SIZES.length - 1 ? this.moveTo(this.step + 1) : 'heavy';
    }
    if (this.easy > this.wait && this.step > 0) return this.moveTo(this.step - 1);
    return null;
  }

  private moveTo(step: number): 'size' {
    if (step > this.step) this.wait = Math.min(this.wait * 2, 200);
    this.step = step;
    this.easy = 0;
    return 'size';
  }
}
