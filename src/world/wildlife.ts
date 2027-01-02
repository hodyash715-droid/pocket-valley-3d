import * as THREE from 'three';
import { WORLD_LAYOUT } from '../data/worldLayout';
import { isRareFamily } from '../data/creatures';
import { gameStore } from '../state/gameStore';
import { encountersFor, type WildSky } from '../systems/fieldGuide';
import { wildLevelBonus } from '../systems/journey';
import type { CreatureModelHandle, GrassPatchDefinition } from '../types/game';
import type { ModelsAndVfxContract } from '../types/modules';
import { getGroundHeight } from './terrain';
import { REALISTIC } from '../rendering/quality';
import { cries } from '../audio/cries';

export function fitFieldModel(model: CreatureModelHandle) {
  if (model.group.userData.fitted) return; // real models are already normalised to field size
  const size = new THREE.Box3().setFromObject(model.group).getSize(new THREE.Vector3());
  model.group.scale.setScalar(Math.min(1, 1.65 / Math.max(size.x, size.y, size.z, 0.01)));
}

export function rollWild(patch: GrassPatchDefinition, sky?: WildSky) {
  const choices = encountersFor(patch, sky, gameStore.getState().starterSpeciesId);
  let roll = Math.random() * choices.reduce((sum, e) => sum + e.weight, 0);
  const entry = choices.find(e => (roll -= e.weight) < 0) ?? choices[0];
  const level = entry.minLevel + Math.floor(Math.random() * (entry.maxLevel - entry.minLevel + 1));
  // Rematch journeys: the same creatures, grown much stronger
  // (Frostveil's grass is strong enough as it is, and the cubs of the rare families stay cubs)
  const bonus = patch.zone.startsWith('frostveil') || isRareFamily(entry.speciesId) ? 0 : wildLevelBonus(gameStore.getState());
  return { speciesId: entry.speciesId, level: Math.min(50, level + bonus) };
}

/** From here on a rare one has noticed the player, and wants to know who that is. */
const CURIOUS = 13;

export interface Roamer {
  model: CreatureModelHandle;
  level: number;
  angle: number;
  turn: number;
  age: number;
  /** Seconds of running away from trainers who are about to duel here. */
  flight?: number;
  /** Computers: metres a second right now, and whether it is standing about. */
  pace?: number;
  resting?: boolean;
  /** Computers: seconds until it may call again, and whether it has noticed the player. */
  hush?: number;
  noticed?: boolean;
}

export function createWildlife(scene: THREE.Scene, models: ModelsAndVfxContract, free: (x:number,z:number)=>boolean) {
  const habitats = WORLD_LAYOUT.grassPatches.map(patch => ({patch, wait: 0, warm: 0, animal: null as Roamer | null}));
  const face = new THREE.Vector3();
  /** Seconds since any of them called: they do not talk over one another. */
  let still = 0;
  function release(h: typeof habitats[number]) {
    if (!h.animal) return;
    h.animal.model.group.removeFromParent();
    h.animal.model.dispose();
    h.animal = null;
  }
  /** Runs straight away from where it was startled, then is gone. */
  function flee(h: typeof habitats[number], dt: number, time: number) {
    const a = h.animal!, g = a.model.group;
    a.flight! -= dt;
    if (a.flight! <= 0) {
      release(h);
      h.wait = 7;
      return;
    }
    g.position.x += Math.sin(a.angle) * dt * 6.5;
    g.position.z += Math.cos(a.angle) * dt * 6.5;
    g.position.y = getGroundHeight(g.position.x, g.position.z);
    const turn = a.angle - g.rotation.y;
    g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 14);
    if (a.flight! < 0.3) g.scale.multiplyScalar(Math.max(0.01, 1 - dt * 6)); // lost from sight in the grass
    a.model.setAnim('walk');
    a.model.setFocus?.(null);
    a.model.update(dt * 2, time);
  }
  /** Computers: strolls, stops to look round, sniffs, and watches whoever comes near before it turns to them. */
  function live(h: typeof habitats[number], dt: number, time: number, player: THREE.Vector3) {
    const a = h.animal!, p = h.patch, g = a.model.group, pos = g.position;
    const away = pos.distanceTo(player);
    const watching = away < 5.5;
    // the rare ones are not shy at all: they trot up to the edge of their grass to have a look
    const curious = !watching && away < CURIOUS && isRareFamily(a.model.speciesId);
    if (curious && !a.resting) a.angle = Math.atan2(player.x - pos.x, player.z - pos.z);
    if ((a.turn -= dt) <= 0) {
      a.resting = !a.resting && Math.random() < 0.7;
      a.turn = a.resting ? 2.5 + Math.random() * 4.5 : 1.8 + Math.random() * 3;
      if (!a.resting) a.angle = g.rotation.y + (Math.random() - 0.5) * 3.6;
    }
    const heading = watching ? Math.atan2(player.x - pos.x, player.z - pos.z) : a.angle;
    const off = Math.atan2(Math.sin(heading - g.rotation.y), Math.cos(heading - g.rotation.y));
    // the head goes first; the body follows only when that is not enough
    if (watching ? Math.abs(off) > 0.7 : !a.resting) g.rotation.y += THREE.MathUtils.clamp(off * 3.2, -2.4, 2.4) * dt;
    const want = watching || a.resting ? 0 : (curious ? 1.5 : 0.92) * Math.max(0.25, 1 - Math.abs(off) * 0.6);
    a.pace = (a.pace ?? 0) + (want - (a.pace ?? 0)) * (1 - Math.exp(-(want ? 3 : 5) * dt));
    if (a.pace > 0.02) {
      const x = pos.x + Math.sin(g.rotation.y) * dt * a.pace, z = pos.z + Math.cos(g.rotation.y) * dt * a.pace;
      if (Math.abs(x - p.x) < p.w * 0.43 && Math.abs(z - p.z) < p.d * 0.43 && free(x, z)) pos.set(x, getGroundHeight(x, z), z);
      else {
        // the edge of its patch: back towards the middle
        a.angle = Math.atan2(p.x - pos.x, p.z - pos.z) + (Math.random() - 0.5);
        a.resting = curious;
        a.turn = 2;
        a.pace *= 0.5;
      }
    }
    // it calls when it notices the player, and now and then for itself
    a.hush = (a.hush ?? 3 + Math.random() * 14) - dt;
    const met = watching && !a.noticed && a.hush < 12;
    a.noticed = watching;
    if (still > (met ? 0.8 : 2.5) && (met || a.hush <= 0)) {
      still = 0;
      a.hush = 14 + Math.random() * 22;
      cries.on?.cry(a.model.speciesId, 'call', pos);
    }
    a.model.setAnim(a.pace > 0.06 ? 'walk' : 'idle');
    a.model.setFocus?.(watching || curious ? face.copy(player).setY(player.y + 1.5) : null);
    a.model.update(dt, time);
  }
  return {
    /** Everyone within `r` metres of a coming duel takes to their heels. */
    scatter(x: number, z: number, r: number) {
      for (const { animal } of habitats) {
        if (!animal) continue;
        const p = animal.model.group.position;
        if (Math.hypot(p.x - x, p.z - z) > r) continue;
        animal.angle = Math.atan2(p.x - x, p.z - z);
        animal.flight = 1.5;
        cries.on?.cry(animal.model.speciesId, 'startled', p, Math.random() * 0.25);
      }
    },
    /** Keeps those who run running while the rest of the wild holds its breath (a fight is on). */
    updateFlight(dt: number, time: number) {
      for (const h of habitats) if (h.animal?.flight !== undefined) flee(h, dt, time);
    },
    update(dt:number, time:number, player:THREE.Vector3, sky?: WildSky) {
      const st = gameStore.getState();
      still += dt;
      for (const h of habitats) {
        const p = h.patch;
        const distance = Math.hypot(p.x-player.x, p.z-player.z);
        h.wait = Math.max(0,h.wait-dt);
        if (!st.starterChosen || distance > 38 || (h.animal && h.animal.age > (isRareFamily(h.animal.model.speciesId) ? 150 : 55) && distance > 14)) {
          release(h);
          continue;
        }
        // computers: fetch the detailed models of what lives here while the player is still walking up
        if (!h.animal && distance < 64 && (h.warm -= dt) <= 0) {
          h.warm = 4;
          models.warmCreatureDetail(encountersFor(p, sky, st.starterSpeciesId).map(e => e.speciesId));
        }
        if (!h.animal && distance < 32 && !h.wait) {
          const x = p.x + (Math.random() - 0.5) * p.w * 0.78;
          const z = p.z + (Math.random() - 0.5) * p.d * 0.78;
          if (!free(x, z) || Math.hypot(x - player.x, z - player.z) < 2) continue;
          const roll = rollWild(p, sky);
          if (models.creatureDetailPending(roll.speciesId)) continue; // a moment more and it appears in full detail
          const model = models.createCreatureModel(roll.speciesId);
          fitFieldModel(model);
          scene.add(model.group);
          model.group.position.set(x, getGroundHeight(x, z), z);
          h.animal = { model, level: roll.level, turn: 0, angle: 0, age: 0 };
          cries.on?.ready(roll.speciesId);
        }
        const a = h.animal;
        if (!a) continue;
        if (a.flight !== undefined) {
          flee(h, dt, time);
          continue;
        }
        a.age += dt;
        if (REALISTIC) {
          live(h, dt, time, player);
          continue;
        }
        const g = a.model.group, pos = g.position;
        const watching = pos.distanceTo(player) < 5.5;
        if ((a.turn-=dt)<=0) {
          const curious = pos.distanceTo(player) < CURIOUS && isRareFamily(a.model.speciesId) && Math.random() < 0.6;
          a.angle = curious ? Math.atan2(player.x-pos.x,player.z-pos.z) : Math.random()*Math.PI*2;
          a.turn = 1.2+Math.random()*2;
        }
        const x = pos.x+Math.sin(a.angle)*dt*.86, z = pos.z+Math.cos(a.angle)*dt*.86;
        if (!watching) {
          if (Math.abs(x-p.x)<p.w*.43 && Math.abs(z-p.z)<p.d*.43 && free(x,z)) pos.set(x,getGroundHeight(x,z),z);
          else a.turn=0;
        }
        const heading = watching ? Math.atan2(player.x-pos.x,player.z-pos.z) : a.angle;
        const turn = heading-g.rotation.y;
        g.rotation.y += Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*8);
        a.model.setAnim(watching?'idle':'walk');
        a.model.update(dt,time);
      }
    },
    positions: () => habitats.flatMap(h => h.animal ? [h.animal.model.group.position] : []),
    nearest(player:THREE.Vector3, limit:number) {
      let best:Roamer|null=null;
      for (const {animal} of habitats) {
        if (!animal || animal.flight !== undefined) continue;
        const d=animal.model.group.position.distanceTo(player);
        if (d<limit) { best=animal; limit=d; }
      }
      return best;
    },
    take(animal:Roamer) {
      const h=habitats.find(h=>h.animal===animal);
      if (!h) return null;
      h.animal=null;
      h.wait=7;
      return animal.model;
    },
    dispose(){ habitats.forEach(release); },
  };
}
