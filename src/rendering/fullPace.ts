/** Computers: how large the world is drawn. A picture that misses one beat of the screen waits for the next, so a
 *  little too much work costs a whole beat, and a beat missed now and then is seen as a jerk. The world is therefore
 *  drawn as large as the full pace allows: one size up is tried after a calm while, and taken back at once when beats
 *  are missed. */
export const SMALLEST = 0.6;
const FULL = 1 / 57; // seconds a picture: every beat is met
const LATE = 1 / 42; // a picture that came a beat too late
const SLOW = 1 / 42; // the pace of a game that stalls
const MEMORY = 6; // seconds a late picture is remembered

export class FullPace {
  private held = 0; // the size that kept the full pace; 0 = none did yet (a slower screen or a slower computer)
  private tooLarge = Infinity; // the smallest size that did not, left alone until `notBefore`
  private notBefore = 0;
  private failures = 0;
  private now = 0;
  private since = 0; // when the size was last changed
  private calm = 0;
  private late = 0; // late pictures of the last seconds
  private lateFor = 0;
  private slow = 0;

  /** Another picture level: what was learned no longer counts. */
  forget(): void {
    this.held = this.notBefore = this.failures = 0;
    this.tooLarge = Infinity;
    this.moveTo(0);
  }

  /** The size to draw at from now on. `pace` = seconds a picture lately, `mayShrink` = no picture level is left to give up. */
  next(dt: number, pace: number, size: number, largest: number, mayShrink: boolean): number {
    this.now += dt;
    this.calm = pace < FULL ? this.calm + dt : 0;
    this.slow = pace > SLOW ? this.slow + dt : 0;
    this.late *= Math.exp(-dt / MEMORY);
    if (dt > LATE && this.now - this.since > 0.5) this.late++; // the change itself may cost a beat
    this.lateFor = this.late > 5 ? this.lateFor + dt : 0;
    if (this.calm > 5) this.held = size;
    if (this.now > this.notBefore) this.tooLarge = Infinity;

    const trying = size > this.held + 0.001;
    if (this.held && size > SMALLEST && (trying ? this.late > 3.5 : this.lateFor > 4)) {
      // a size on trial goes back; otherwise this place asks more of the card than the last one did
      this.tooLarge = size;
      this.notBefore = this.now + 120 * 2 ** Math.min(this.failures++, 4);
      return this.moveTo((this.held = Math.max(SMALLEST, trying ? this.held : size * 0.9)));
    }
    if (mayShrink && this.slow > 1.2 && size > SMALLEST) return this.moveTo(Math.max(SMALLEST, size * 0.85));
    const larger = Math.min(largest, size * 1.1);
    if (this.calm > 10 && size < largest && larger < this.tooLarge - 0.001) return this.moveTo(larger);
    return size;
  }

  /** The size worth starting the next game with: one that kept the pace, not one on trial. */
  lasting(size: number): number {
    return this.held ? Math.min(this.held, size) : size;
  }

  private moveTo(size: number): number {
    this.calm = this.late = this.lateFor = this.slow = 0;
    this.since = this.now;
    return size;
  }
}
