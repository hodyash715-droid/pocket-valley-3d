import * as THREE from 'three';
import { gatherAudience, type Audience, type AudienceSeat } from '../../models/people/audience';
import { peopleAvailable } from '../../models/people/files';
import { visitor } from '../../models/people/person';
import { seeded } from './craft';
import { createCrowd, type Seat } from './crowd';

/** The audience is fetched when the player comes this close to the arena, in metres. */
const NEAR = 95;
/** Farther away than this, hills, walls and haze leave nothing of the people to be seen, so they are not drawn. */
const SEEN = 75;
/** Feet to edge of the seat, edge of the seat to the middle of its step, and the height of one step. */
const REACH = 0.15;
const HALF_STEP = 0.65;
const STEP = 0.55;

/**
 * People on the champions' stands (computers only): real ones once their files are here, and the simple
 * small folk when a file is missing. `spots` are the middles of the steps, as the simple crowd uses them.
 */
export function seatAudience(root: THREE.Object3D, spots: Seat[], middle: number, track: <T extends { dispose(): void }>(x: T) => T): { update(t: number): void } & Pick<Audience, 'dispose' | 'group'> {
  const group = new THREE.Group();
  group.name = 'Stands';
  root.add(group);
  let shown: { group: THREE.Object3D; update(t: number): void; dispose(): void } | null = null;
  let asked = false;
  let gone = false;
  const show = (who: NonNullable<typeof shown>): void => {
    if (gone) {
      who.dispose();
      return;
    }
    shown = who;
    group.add(who.group);
  };
  const rnd = seeded(812);
  const last = Math.max(...spots.map((s) => s.z)) - 0.5;
  const seats = (): AudienceSeat[] =>
    spots.flatMap((s) => {
      const x = s.x + Math.sign(middle - s.x) * (REACH + HALF_STEP);
      const y = s.y - STEP + (s.y < STEP * 1.5 ? 0.05 : 0);
      const z = s.z + (rnd() - 0.5) * 0.12;
      const here: AudienceSeat[] = [{ x, y, z, face: s.face + (rnd() - 0.5) * 0.24 }];
      // friends sit side by side
      if (rnd() < 0.4 && s.z < last) here.push({ x, y, z: z + 0.74, face: s.face + (rnd() - 0.5) * 0.24 });
      return here;
    });
  return track({
    group,
    update(t) {
      const away = Math.hypot(visitor.x - spots[0].x, visitor.z - spots[0].z);
      group.visible = away < SEEN;
      if (shown) {
        shown.update(t);
        return;
      }
      if (asked || away > NEAR) return;
      asked = true;
      if (!peopleAvailable()) {
        show(createCrowd(spots));
        return;
      }
      gatherAudience(seats(), rnd).then(show, (err) => {
        console.warn('The realistic audience could not load; keeping the simple one.', err);
        show(createCrowd(spots));
      });
    },
    dispose() {
      gone = true;
      shown?.dispose();
    },
  });
}
