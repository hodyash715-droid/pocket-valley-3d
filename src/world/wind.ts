/**
 * Computers: the wind that trees, grass and fur share. It has its own clock, which runs faster when it blows
 * harder: a changing speed must never be multiplied with the whole time that has passed, or everything jumps.
 */
export const windClock = { value: 0 };
/** 0 = a breeze, 1 = a storm. A uniform, shared by the shaders. */
export const windForce = { value: 0 };

export function blowWind(dt: number, metresPerSecond: number): void {
  const force = Math.min(1, Math.max(0, (metresPerSecond - 0.4) / 4.2));
  windForce.value += (force - windForce.value) * Math.min(1, dt * 1.6);
  windClock.value += dt * (1 + 0.55 * windForce.value);
}
