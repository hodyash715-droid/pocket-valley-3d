/**
 * Work that would make a picture late is written as steps and done a few at a time, in the moments the processor
 * would spend waiting for the screen. Whoever needs the result right now does all that is left at once.
 */
export type Steps = Generator<void, void, void>;

export function atOnce(steps: Steps): void {
  while (!steps.next().done);
}

/** Resolves when all is done. While pictures are drawn a slice takes no more than what is left until the next. */
export function betweenPictures(steps: Steps): Promise<void> {
  if (typeof requestIdleCallback === 'undefined') return Promise.resolve(atOnce(steps));
  return new Promise((resolve, reject) => {
    const slice = (idle: IdleDeadline): void => {
      const left = idle.timeRemaining();
      const until = performance.now() + (left > 16 ? left : Math.max(3, Math.min(5, left - 1)));
      try {
        do if (steps.next().done) return resolve();
        while (performance.now() < until);
      } catch (error) {
        return reject(error as Error);
      }
      requestIdleCallback(slice, { timeout: 34 });
    };
    requestIdleCallback(slice, { timeout: 34 });
  });
}
