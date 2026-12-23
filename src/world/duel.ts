import * as THREE from 'three';
import { stage } from '../models/people/person';
import type { CharacterModelHandle } from '../types/game';

/** Someone who takes part in a duel: a villager as the world keeps them. */
interface Duellist {
  model: CharacterModelHandle;
  x: number;
  z: number;
  facing: number;
}

export interface DuelWorld {
  player(): { x: number; z: number; facing: number };
  placePlayer(x: number, z: number, facing: number): void;
  ground(x: number, z: number): number;
  /** Free ground for a person, leaving the two duellists themselves out of account. */
  clear(x: number, z: number, npc: Duellist): boolean;
}

/** Metres between two trainers who face each other: their creatures fight in between. */
const GAP = 6.6;
const PACE = 4.4;
/** Directions tried for a way back, in radians off the straight line. */
const WAYS = [0, 0.3, -0.3, 0.6, -0.6];

interface Walk {
  npc: Duellist | null;
  x: number;
  z: number;
}

const middle = new THREE.Vector3();

function turn(from: number, to: number, amount: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + d * amount;
}

/**
 * Computers only. Before a duel the opponent (and, with a wall behind them, the hero) steps back,
 * both follow the fight with their eyes, and afterwards the opponent walks up again to talk.
 */
export function createDuel(world: DuelWorld) {
  let npc: Duellist | null = null;
  let home: { x: number; z: number } | null = null;
  let walks: Walk[] = [];
  let arrived: (() => void) | null = null;
  let patience = 0;
  /** Seconds the opponent still turns to the hero after coming back. */
  let farewell = 0;

  /** How far someone can walk away from (cx, cz), and where that ends. */
  const wayBack = (who: { x: number; z: number }, cx: number, cz: number, limit: number, other: Duellist) => {
    const from = Math.hypot(who.x - cx, who.z - cz);
    const straight = Math.atan2(who.x - cx, who.z - cz);
    let best = { x: who.x, z: who.z, reach: from };
    for (const off of WAYS) {
      const dx = Math.sin(straight + off);
      const dz = Math.cos(straight + off);
      let walked = 0;
      while (from + walked < limit && world.clear(who.x + dx * (walked + 0.35), who.z + dz * (walked + 0.35), other)) walked += 0.35;
      const x = who.x + dx * walked;
      const z = who.z + dz * walked;
      const reach = Math.hypot(x - cx, z - cz);
      if (reach > best.reach + 0.5) best = { x, z, reach };
    }
    return best;
  };

  const settle = (): void => {
    walks = [];
    const done = arrived;
    arrived = null;
    done?.();
  };

  return {
    get busy(): boolean {
      return walks.length > 0;
    },

    /** Both step apart. Resolves when they stand. In an arena the leader keeps their place and the hero makes room. */
    open(opponent: Duellist, inArena: boolean): Promise<void> {
      settle();
      npc = opponent;
      home = { x: npc.x, z: npc.z };
      const hero = world.player();
      const spots = { npc: { x: npc.x, z: npc.z }, hero: { x: hero.x, z: hero.z } };
      for (const who of inArena ? (['hero', 'npc'] as const) : (['npc', 'hero'] as const)) {
        const other = who === 'npc' ? spots.hero : spots.npc;
        if (Math.hypot(spots.npc.x - spots.hero.x, spots.npc.z - spots.hero.z) > GAP - 1) break;
        const back = wayBack(spots[who], other.x, other.z, GAP, npc);
        if (Math.hypot(back.x - spots[who].x, back.z - spots[who].z) < 0.3) continue;
        spots[who] = { x: back.x, z: back.z };
        walks.push({ npc: who === 'npc' ? npc : null, x: back.x, z: back.z });
      }
      if (!walks.length) return Promise.resolve();
      patience = 2.4;
      return new Promise((resolve) => (arrived = resolve));
    },

    /** The duel is over: the opponent comes back to where they stood before. */
    close(walkBack: boolean): void {
      settle();
      stage.fight = null;
      if (npc && home) {
        if (walkBack) {
          walks.push({ npc, x: home.x, z: home.z });
          patience = 3;
        } else {
          npc.x = home.x;
          npc.z = home.z;
          npc.model.setMoving(false);
          npc.model.group.position.set(npc.x, world.ground(npc.x, npc.z), npc.z);
        }
      }
      if (!walkBack) npc = null;
      home = null;
      farewell = 1.2;
    },

    /** Returns true while the hero walks. */
    update(dt: number, fighting: boolean, ally: THREE.Vector3 | null, foe: THREE.Vector3 | null): boolean {
      const hero = world.player();
      let heroWalks = false;
      if (walks.length) {
        patience -= dt;
        walks = walks.filter((w) => {
          const who = w.npc ?? hero;
          const dx = w.x - who.x;
          const dz = w.z - who.z;
          const left = Math.hypot(dx, dz);
          const step = Math.min(left, PACE * dt);
          const there = left - step < 0.03 || patience <= 0;
          const facing = turn(who.facing, Math.atan2(dx, dz), 1 - Math.exp(-13 * dt));
          const x = there ? w.x : who.x + (dx / left) * step;
          const z = there ? w.z : who.z + (dz / left) * step;
          if (w.npc) {
            w.npc.x = x;
            w.npc.z = z;
            w.npc.facing = there ? w.npc.facing : facing;
            w.npc.model.group.position.set(x, world.ground(x, z), z);
            w.npc.model.group.rotation.y = w.npc.facing;
            w.npc.model.setMoving(!there, true);
          } else {
            world.placePlayer(x, z, there ? hero.facing : facing);
            heroWalks = !there;
          }
          return !there;
        });
        if (!walks.length) settle();
      }

      // whoever stands turns to the other, or to the fight
      if (fighting && (foe || ally)) {
        if (foe && ally) middle.lerpVectors(ally, foe, 0.5);
        else middle.copy((foe ?? ally)!);
        stage.fight = middle;
      } else stage.fight = null;
      if (npc && !walks.some((w) => w.npc)) {
        const at = stage.fight ?? hero;
        const want = Math.atan2(at.x - npc.x, at.z - npc.z);
        npc.facing = turn(npc.facing, want, 1 - Math.exp(-(fighting ? 2.2 : 9) * dt));
        npc.model.group.rotation.y = npc.facing;
        if (!fighting && !home && (farewell -= dt) <= 0) npc = null;
      }
      if (stage.fight && !heroWalks) {
        const want = Math.atan2(stage.fight.x - hero.x, stage.fight.z - hero.z);
        world.placePlayer(hero.x, hero.z, turn(hero.facing, want, 1 - Math.exp(-2.2 * dt)));
      }
      return heroWalks;
    },
  };
}
