import * as THREE from 'three';
import { REALISTIC } from '../rendering/quality';
import type { ElementType } from '../types/game';
import type { ActiveParticle, BattleVfxManager } from './index';

/**
 * Element-flavoured battle effects layered on top of the per-move effects:
 * wind-up charges, typed impacts with ground marks, and one large signature effect per element.
 */

type M = BattleVfxManager;
const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: readonly T[], i: number) => list[i % list.length];

/** Seconds from spawnSignature() to the moment the big hit lands. */
export const SIGNATURE_IMPACT_TIME = 0.9;

export const TYPE_FX: Record<ElementType, { core: number; mid: number; dark: number }> = {
  fire: { core: 0xfff1b0, mid: 0xff8a1c, dark: 0xe63900 },
  water: { core: 0xf0fbff, mid: 0x38bdf8, dark: 0x1d6df2 },
  grass: { core: 0xe9ff9e, mid: 0x70e000, dark: 0x2b9348 },
  electric: { core: 0xffffff, mid: 0xffe14d, dark: 0xffb000 },
  rock: { core: 0xf3e2c0, mid: 0xc79a5b, dark: 0x7a5a3a },
  wind: { core: 0xffffff, mid: 0xb8f2ff, dark: 0x6fd3e8 },
  metal: { core: 0xfff4d6, mid: 0xffc05a, dark: 0xc9782a },
  normal: { core: 0xffffff, mid: 0xffe9a8, dark: 0xffb84d },
};

/** A flat mark on the ground that lingers and fades (scorch, puddle, cracks). */
function decal(m: M, ground: THREE.Vector3, color: number, radius: number, life: number, opacity: number) {
  m.spawnParticle({
    geo: m.discGeo,
    color,
    pos: new V3(ground.x, ground.y + 0.02 + Math.random() * 0.02, ground.z),
    lifetime: life,
    scaleStart: radius * 0.55,
    scaleEnd: radius,
    opacity,
    noDepthWrite: true,
  });
}

/** A glowing column that swells out of the ground and fades. */
function pillar(m: M, ground: THREE.Vector3, color: number, radius: number, height: number, life: number, opacity = 0.4) {
  if (opacity >= 0.3 && m.plume(ground, color, radius, height, life)) return;
  m.spawnParticle({
    geo: m.pillarGeo,
    color,
    emissive: color,
    emissiveIntensity: 1.1,
    pos: ground.clone(),
    lifetime: life,
    scaleStart: radius * 0.45,
    scaleEnd: radius * 1.2,
    stretch: new V3(1, height / radius, 1),
    opacity,
    additive: true,
  });
}

/** A soft puff that grows as it fades (dust, steam). */
function puffs(m: M, at: THREE.Vector3, color: number, count: number, spread: number, size = 1) {
  for (let i = 0; i < count; i++) {
    const a = rnd(0, TAU);
    m.spawnParticle({
      geo: m.sphereGeo,
      color,
      pos: at.clone().add(new V3(Math.cos(a) * 0.3, 0.15, Math.sin(a) * 0.3)),
      vel: new V3(Math.cos(a) * spread, rnd(0.4, 1.1), Math.sin(a) * spread),
      drag: 2.2,
      lifetime: rnd(0.5, 0.8),
      scaleStart: 1.1 * size,
      scaleEnd: 3.4 * size,
      opacity: 0.3,
      noDepthWrite: true,
    });
  }
}

/** Glowing shards thrown outward and upward from a point. */
function spray(
  m: M,
  at: THREE.Vector3,
  count: number,
  colors: readonly number[],
  o: {
    speed: [number, number];
    up: [number, number];
    gravity?: number;
    drag?: number;
    life: [number, number];
    scale?: number;
    geo?: (i: number) => THREE.BufferGeometry;
    bounceY?: number;
    additive?: boolean;
    spin?: number;
    glow?: number;
  }
) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + rnd(-0.25, 0.25);
    const s = rnd(o.speed[0], o.speed[1]);
    const col = pick(colors, i);
    const additive = o.additive ?? true;
    m.spawnParticle({
      geo: o.geo ? o.geo(i) : i % 2 ? m.octaGeo : m.starGeo,
      color: col,
      emissive: col,
      emissiveIntensity: o.glow ?? (additive ? 2.8 : 0.5),
      standard: !additive,
      flatShading: !additive,
      pos: at.clone(),
      vel: new V3(Math.cos(a) * s, rnd(o.up[0], o.up[1]), Math.sin(a) * s),
      rotVel: new V3(o.spin ?? 10, (o.spin ?? 10) * 1.3, (o.spin ?? 10) * 0.8),
      gravity: o.gravity ?? 0,
      drag: o.drag ?? 0,
      bounceY: o.bounceY ?? null,
      lifetime: rnd(o.life[0], o.life[1]),
      scaleStart: (o.scale ?? 1) * rnd(0.85, 1.25),
      scaleEnd: 0.06,
      additive,
    });
  }
}

/** Short electric streaks flying in every direction. */
function sparks(m: M, at: THREE.Vector3, count: number, colors: readonly number[], speed: [number, number]) {
  const up = new V3(0, 1, 0);
  const q = new THREE.Quaternion();
  for (let i = 0; i < count; i++) {
    const dir = new V3(rnd(-1, 1), rnd(-0.35, 1), rnd(-1, 1)).normalize();
    q.setFromUnitVectors(up, dir);
    const col = pick(colors, i);
    m.spawnParticle({
      geo: m.streakGeo,
      color: col,
      emissive: col,
      emissiveIntensity: 3.2,
      pos: at.clone(),
      rot: new THREE.Euler().setFromQuaternion(q),
      vel: dir.multiplyScalar(rnd(speed[0], speed[1])),
      drag: 5.5,
      lifetime: rnd(0.16, 0.36),
      scaleStart: rnd(0.7, 1.2),
      scaleEnd: 0.1,
      additive: true,
    });
  }
}

/* -------------------------------------------------------------------------
 * Wind-up charge
 * ------------------------------------------------------------------------- */
export function playCharge(m: M, type: ElementType, pos: THREE.Vector3, duration: number, big: boolean) {
  const c = TYPE_FX[type];
  const ground = m.getGroundPos(pos, 0.07);
  m.addRingPulse(ground, c.mid, duration, big ? 4.6 : 2.5, 0.35, Math.PI / 2, true, 2.2);
  if (big) {
    m.later(duration * 0.3, () => m.addRingPulse(ground, c.core, duration * 0.7, 3.4, 0.3, Math.PI / 2, true, 2.6));
    pillar(m, ground, c.mid, 0.85, 5.5, duration * 1.1, 0.14);
  }
  const count = big ? 30 : 9;
  for (let i = 0; i < count; i++) {
    m.later((i / count) * duration * 0.75, () => {
      const a = rnd(0, TAU);
      const r = big ? rnd(1.7, 2.9) : rnd(1.0, 1.7);
      const start = pos.clone().add(new V3(Math.cos(a) * r, rnd(-0.5, 1.5), Math.sin(a) * r));
      const col = i % 3 === 0 ? c.core : c.mid;
      m.spawnParticle({
        geo: i % 2 ? m.octaGeo : m.sphereGeo,
        color: col,
        emissive: col,
        emissiveIntensity: 2.7,
        pos: start,
        lifetime: big ? 0.36 : 0.27,
        scaleStart: big ? 0.95 : 0.6,
        scaleEnd: 0.15,
        additive: true,
        customUpdate: (p: ActiveParticle, t: number) => {
          p.mesh.position.lerpVectors(start, pos, t * t);
        },
      });
    });
  }
}

/* -------------------------------------------------------------------------
 * Typed impact
 * ------------------------------------------------------------------------- */
export function playTypeImpact(m: M, type: ElementType, pos: THREE.Vector3, strong: boolean) {
  const c = TYPE_FX[type];
  const center = m.liftAimPoint(pos);
  const ground = m.getGroundPos(pos, 0.05);
  const k = strong ? 1.5 : 1;
  const n = (base: number) => Math.round(base * k);

  switch (type) {
    case 'fire':
      decal(m, ground, 0x24140c, 1.1 * k, 2.6, 0.5);
      for (let i = 0; i < n(8); i++) {
        const col = pick([c.core, c.mid, c.dark], i);
        m.spawnParticle({
          geo: m.octaGeo,
          color: col,
          emissive: col,
          emissiveIntensity: 2.8,
          pos: center.clone().add(new V3(rnd(-0.5, 0.5), rnd(-0.4, 0.2), rnd(-0.5, 0.5))),
          vel: new V3(rnd(-0.8, 0.8), rnd(2, 4.2), rnd(-0.8, 0.8)),
          gravity: -1.5,
          drag: 1.5,
          rotVel: new V3(6, 9, 5),
          lifetime: rnd(0.45, 0.7),
          scaleStart: 1.3,
          scaleEnd: 0.05,
          additive: true,
        });
      }
      break;
    case 'water':
      decal(m, ground, 0x5cc3f5, 1.2 * k, 2.2, 0.36);
      spray(m, center, n(12), [0xffffff, 0x7dd3fc, c.mid], {
        speed: [1.5, 3.5],
        up: [2.5, 5],
        gravity: 11,
        bounceY: ground.y + 0.04,
        life: [0.5, 0.75],
        scale: 0.6,
        geo: () => m.sphereGeo,
        glow: 1.5,
      });
      break;
    case 'grass':
      decal(m, ground, 0x7ddc6a, 0.9 * k, 1.6, 0.22);
      spray(m, center, n(10), [0x38b000, 0x70e000, 0xb5e48c, 0x2b9348], {
        speed: [1, 2.6],
        up: [1.5, 3.4],
        gravity: 2.2,
        drag: 1.4,
        life: [0.7, 1.0],
        scale: 1.0,
        geo: () => m.leafGeo,
        additive: false,
        spin: 9,
      });
      break;
    case 'electric':
      decal(m, ground, 0x2b2620, 0.7 * k, 1.8, 0.35);
      sparks(m, center, n(12), [c.core, c.mid], [4, 8]);
      m.later(0.09, () => sparks(m, center, n(6), [c.core, c.dark], [3, 6]));
      break;
    case 'rock':
      decal(m, ground, 0x3a2f25, 0.9 * k, 2.8, 0.4);
      spray(m, center, n(9), [0x8b7355, 0xa08a6a, 0x6f5d48], {
        speed: [1.5, 4],
        up: [2.5, 5],
        gravity: 12,
        bounceY: ground.y + 0.05,
        life: [0.6, 0.9],
        scale: 0.42,
        geo: () => m.boulderGeo,
        additive: false,
        spin: 7,
      });
      puffs(m, ground, 0xc9b79a, n(4), 1.2);
      break;
    case 'metal':
      decal(m, ground, 0x2e2a26, 0.75 * k, 2.0, 0.32);
      sparks(m, center, n(10), [c.core, c.mid, c.dark], [3.5, 7]);
      spray(m, center, n(5), [0xd09a42, 0x9aa4ac, 0xb87333], {
        speed: [1.5, 3.6],
        up: [2, 4.4],
        gravity: 12,
        bounceY: ground.y + 0.05,
        life: [0.7, 1.0],
        scale: 0.3,
        geo: () => m.cogGeo,
        additive: false,
        spin: 9,
      });
      break;
    case 'wind':
      for (let i = 0; i < n(3); i++) {
        const a = (i / n(3)) * TAU + rnd(0, 1);
        m.spawnParticle({
          geo: m.crescentGeo,
          color: c.mid,
          emissive: c.mid,
          emissiveIntensity: 2.4,
          pos: center.clone(),
          rot: new THREE.Euler(Math.PI / 2, 0, a),
          vel: new V3(Math.cos(a) * 3.5, 0.4, Math.sin(a) * 3.5),
          rotVel: new V3(0, 0, 14),
          drag: 2.5,
          lifetime: 0.4,
          scaleStart: 0.7,
          scaleEnd: 1.3,
          opacity: 0.9,
          additive: true,
        });
      }
      puffs(m, ground, 0xeaf6f8, n(3), 1.6, 0.8);
      break;
    default:
      spray(m, center, n(8), [0xffffff, c.mid, c.dark], {
        speed: [2, 4.5],
        up: [0.5, 3],
        drag: 2.4,
        life: [0.35, 0.55],
        scale: 0.9,
        geo: () => m.starGeo,
      });
  }
}

/* -------------------------------------------------------------------------
 * Signature moves: one large set piece per element
 * ------------------------------------------------------------------------- */
export function playSignature(m: M, type: ElementType, from: THREE.Vector3, to: THREE.Vector3, rawTo: THREE.Vector3) {
  const c = TYPE_FX[type];
  const ground = m.getGroundPos(rawTo, 0.06);
  const T = SIGNATURE_IMPACT_TIME;
  const dir = new V3(to.x - from.x, 0, to.z - from.z);
  if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
  dir.normalize();

  // Shared blast at the moment of impact
  m.later(T, () => {
    m.addRingPulse(ground, c.mid, 0.6, 0.5, 7.5, Math.PI / 2, true, 3.0);
    m.addRingPulse(to, c.dark, 0.45, 0.3, 4.5, 0.5, true, 3.0);
    m.spawnParticle({
      geo: m.sphereGeo,
      color: 0xffffff,
      emissive: c.core,
      emissiveIntensity: 3.6,
      pos: to.clone(),
      lifetime: 0.22,
      scaleStart: 4.2,
      scaleEnd: 0.2,
      opacity: 0.8,
      additive: true,
    });
    playTypeImpact(m, type, rawTo, true);
  });
  m.later(T + 0.09, () => m.addRingPulse(ground, c.core, 0.55, 0.4, 5.6, Math.PI / 2, true, 3.2));
  m.later(T + 0.16, () => playTypeImpact(m, type, rawTo, true));

  switch (type) {
    case 'fire': {
      // A meteor drops out of the sky, then a pillar of fire and a ring of flames
      const start = to.clone().add(new V3(-dir.x * 3.2, 10.5, -dir.z * 3.2));
      let trail = 0;
      const fall = (emit: boolean) => (p: ActiveParticle, t: number, dt: number) => {
        p.mesh.position.lerpVectors(start, to, t * t);
        if (!emit) return;
        trail += dt;
        while (trail > 0.014) {
          trail -= 0.014;
          const col = Math.random() > 0.45 ? c.mid : c.dark;
          m.spawnParticle({
            geo: Math.random() > 0.5 ? m.octaGeo : m.sphereGeo,
            color: col,
            emissive: col,
            emissiveIntensity: 2.6,
            pos: p.mesh.position.clone().add(new V3(rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(-0.3, 0.3))),
            vel: new V3(rnd(-1, 1), rnd(0.5, 2.5), rnd(-1, 1)),
            lifetime: rnd(0.3, 0.5),
            scaleStart: 1.1,
            scaleEnd: 0.05,
            additive: true,
          });
        }
      };
      if (REALISTIC) m.spawnParticle({ geo: m.boulderGeo, color: 0x3a2a22, standard: true, emissive: 0xff3a00, emissiveIntensity: 0.3, pos: start, rotVel: new V3(4, 3, 5), lifetime: T, scaleStart: 1.6, scaleEnd: 2.2, customUpdate: fall(true) });
      else m.spawnParticle({ geo: m.sphereGeo, color: 0xffffff, emissive: c.core, emissiveIntensity: 3.5, pos: start, lifetime: T, scaleStart: 2.4, scaleEnd: 4.4, additive: true, customUpdate: fall(true) });
      m.spawnParticle({ geo: m.sphereGeo, color: c.dark, emissive: c.dark, emissiveIntensity: 2.0, pos: start, lifetime: T, scaleStart: 3.8, scaleEnd: 6.6, opacity: 0.6, additive: true, customUpdate: fall(false) });
      m.addRingPulse(ground, c.dark, T, 5.5, 0.5, Math.PI / 2, true, 2.2);
      m.later(T, () => {
        pillar(m, ground, c.mid, 1.6, 7.5, 0.75, 0.4);
        pillar(m, ground, c.core, 0.8, 8.5, 0.5, 0.45);
        decal(m, ground, 0x1c0f08, 2.9, 4.2, 0.6);
        if (REALISTIC) m.burstOfFire(to, 26, 6);
        spray(m, to, 44, [c.core, 0xffbe0b, c.mid, c.dark], { speed: [4, 9], up: [0, 7], gravity: 6, drag: 1.6, life: [0.5, 0.9], scale: 1.3 });
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU;
          m.later(i * 0.03, () =>
            pillar(m, new V3(ground.x + Math.cos(a) * 2.3, ground.y, ground.z + Math.sin(a) * 2.3), i % 2 ? c.mid : c.dark, 0.34, 2.4, 0.8, 0.6)
          );
        }
      });
      break;
    }
    case 'water': {
      // The ground floods, then a geyser erupts under the target
      decal(m, ground, 0x4db5f2, 2.5, T + 1.5, 0.4);
      m.addRingPulse(ground, c.mid, T, 6, 0.6, Math.PI / 2, true, 2.2);
      for (let i = 0; i < 12; i++) {
        m.later((i / 12) * T, () => {
          const a = rnd(0, TAU);
          const r = rnd(0.2, 1.8);
          m.spawnParticle({
            geo: m.sphereGeo,
            color: 0xdff6ff,
            emissive: c.mid,
            emissiveIntensity: 1.6,
            pos: new V3(ground.x + Math.cos(a) * r, ground.y + 0.1, ground.z + Math.sin(a) * r),
            vel: new V3(0, rnd(1.4, 2.6), 0),
            lifetime: 0.5,
            scaleStart: 0.7,
            scaleEnd: 0.1,
            opacity: 0.9,
          });
        });
      }
      m.later(T, () => {
        if (REALISTIC) m.splashOfWater(new V3(ground.x, ground.y + 0.3, ground.z), ground.y, 60, 6);
        pillar(m, ground, c.mid, 1.3, 8.5, 0.95, 0.4);
        pillar(m, ground, c.core, 0.7, 9.5, 0.7, 0.35);
        for (let w = 0; w < 5; w++) {
          m.later(w * 0.07, () => {
            for (let i = 0; i < 14; i++) {
              const col = pick([0xffffff, 0x7dd3fc, c.mid], i);
              m.spawnParticle({
                geo: m.sphereGeo,
                color: col,
                emissive: col,
                emissiveIntensity: 1.5,
                pos: new V3(ground.x + rnd(-0.6, 0.6), ground.y + 0.2, ground.z + rnd(-0.6, 0.6)),
                vel: new V3(rnd(-1.7, 1.7), rnd(9, 15), rnd(-1.7, 1.7)),
                gravity: 16,
                bounceY: ground.y + 0.04,
                lifetime: rnd(0.9, 1.3),
                scaleStart: 1.2,
                scaleEnd: 0.2,
                opacity: 0.9,
              });
            }
          });
        }
      });
      m.later(T + 0.35, () =>
        spray(m, to, 24, [0xffffff, 0x7dd3fc, c.mid], { speed: [3, 6], up: [3, 5.5], gravity: 11, bounceY: ground.y + 0.04, life: [0.6, 0.9], scale: 0.8, geo: () => m.sphereGeo, glow: 1.5 })
      );
      break;
    }
    case 'grass': {
      // Leaves spiral inward, then thorns and a burst of petals
      const leafColors = [0x38b000, 0x70e000, 0xb5e48c, 0x2b9348];
      for (let i = 0; i < 20; i++) {
        const a0 = (i / 20) * TAU;
        const col = pick(leafColors, i);
        m.spawnParticle({
          geo: m.leafGeo,
          color: col,
          emissive: i % 4 === 0 ? 0x9ef01a : col,
          emissiveIntensity: i % 4 === 0 ? 2.2 : 0.6,
          standard: true,
          pos: ground.clone(),
          rotVel: new V3(11, 15, 9),
          lifetime: T,
          scaleStart: 1.5,
          scaleEnd: 1.2,
          customUpdate: (p: ActiveParticle, t: number) => {
            const ang = a0 + p.age * 9;
            const r = 3.2 - 2.8 * t;
            p.mesh.position.set(ground.x + Math.cos(ang) * r, ground.y + 0.3 + t * 1.6 + Math.sin(ang * 2) * 0.2, ground.z + Math.sin(ang) * r);
          },
        });
      }
      m.addRingPulse(ground, c.mid, T, 6, 0.6, Math.PI / 2, true, 2.2);
      m.later(T, () => {
        pillar(m, ground, c.mid, 1.4, 6.5, 0.6, 0.35);
        decal(m, ground, 0x58b848, 2.7, 3.2, 0.3);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          m.later(i * 0.02, () =>
            m.spawnParticle({
              geo: m.octaGeo,
              color: 0x2b7a3a,
              emissive: 0x70e000,
              emissiveIntensity: 0.5,
              standard: true,
              flatShading: true,
              pos: new V3(ground.x + Math.cos(a) * 1.6, ground.y, ground.z + Math.sin(a) * 1.6),
              rot: new THREE.Euler(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35),
              lifetime: 0.95,
              scaleStart: 0.5,
              scaleEnd: 2.6,
              stretch: new V3(0.7, 4.6, 0.7),
            })
          );
        }
        spray(m, to, 46, [0xff8fab, 0xffd166, 0xb5e48c, 0x70e000, 0xffffff], {
          speed: [2, 6],
          up: [3, 8],
          gravity: 4,
          drag: 1.2,
          life: [0.8, 1.3],
          scale: 1.3,
          geo: (i) => (i % 3 === 0 ? m.starGeo : m.leafGeo),
          glow: 1.6,
        });
      });
      break;
    }
    case 'electric': {
      // Four bolts walk in around the target, then the big one lands
      m.addRingPulse(ground, c.mid, T, 6, 0.6, Math.PI / 2, true, 2.4);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.6;
        m.later(i * 0.2, () => void m.spawnMoveVfx('lightning', from, new V3(to.x + Math.cos(a) * 2, to.y, to.z + Math.sin(a) * 2)));
      }
      m.later(T - 0.08, () => void m.spawnMoveVfx('lightning', from, to));
      m.later(T, () => {
        pillar(m, ground, c.core, 0.9, 9.5, 0.36, 0.5);
        decal(m, ground, 0x26221c, 2.5, 3.6, 0.5);
        sparks(m, to, 50, [c.core, c.mid, c.dark], [5, 12]);
      });
      for (let i = 0; i < 2; i++) {
        const a = rnd(0, TAU);
        m.later(T + 0.12 + i * 0.12, () => void m.spawnMoveVfx('lightning', from, new V3(to.x + Math.cos(a) * 1.1, to.y, to.z + Math.sin(a) * 1.1)));
      }
      break;
    }
    case 'rock': {
      // Boulders rain down, the last one cracks the ground and stone spikes erupt
      m.addRingPulse(ground, c.mid, T, 6, 0.6, Math.PI / 2, true, 1.8);
      const rockColors = [0x8a7a66, 0x9c8a72, 0x75654f];
      for (let i = 0; i < 6; i++) {
        const last = i === 5;
        const landAt = last ? T : 0.42 + i * 0.09;
        const a = rnd(0, TAU);
        const r = last ? 0 : rnd(1.2, 2.3);
        const size = last ? 3.6 : rnd(1.5, 2.3);
        const land = new V3(ground.x + Math.cos(a) * r, ground.y + 0.28 * size * 0.5, ground.z + Math.sin(a) * r);
        const top = land.clone().add(new V3(-dir.x * 1.6, 10, -dir.z * 1.6));
        m.later(landAt - 0.42, () =>
          m.spawnParticle({
            geo: m.boulderGeo,
            color: pick(rockColors, i),
            standard: true,
            flatShading: true,
            pos: top,
            rotVel: new V3(5, 3, 4),
            lifetime: 0.44,
            scaleStart: size,
            scaleEnd: size,
            customUpdate: (p: ActiveParticle, t: number) => {
              p.mesh.position.lerpVectors(top, land, Math.min(1, t / 0.95) ** 2);
            },
          })
        );
        if (!last) {
          m.later(landAt, () => {
            const g = new V3(land.x, ground.y, land.z);
            m.addRingPulse(g, c.core, 0.35, 0.3, 2.4, Math.PI / 2, true, 2.0);
            decal(m, g, 0x3a2f25, 0.8, 2.4, 0.4);
            puffs(m, g, 0xc9b79a, 3, 1.2);
            spray(m, g.clone().add(new V3(0, 0.3, 0)), 6, rockColors, { speed: [1.5, 3.5], up: [2, 4.5], gravity: 12, bounceY: ground.y + 0.05, life: [0.5, 0.8], scale: 0.4, geo: () => m.boulderGeo, additive: false, spin: 7 });
          });
        }
      }
      m.later(T, () => {
        decal(m, ground, 0x2f261e, 3.1, 4.6, 0.5);
        puffs(m, ground, 0xc9b79a, 6, 2.6, 1.0);
        spray(m, to, 30, rockColors, { speed: [2.5, 7], up: [3, 8], gravity: 13, bounceY: ground.y + 0.05, life: [0.7, 1.1], scale: 0.5, geo: () => m.boulderGeo, additive: false, spin: 8 });
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU;
          m.later(i * 0.02, () =>
            m.spawnParticle({
              geo: m.octaGeo,
              color: pick(rockColors, i),
              standard: true,
              flatShading: true,
              pos: new V3(ground.x + Math.cos(a) * 2.1, ground.y, ground.z + Math.sin(a) * 2.1),
              rot: new THREE.Euler(Math.sin(a) * 0.45, a, -Math.cos(a) * 0.45),
              lifetime: 1.05,
              scaleStart: 0.4,
              scaleEnd: 2.9,
              stretch: new V3(1, 4.2, 1),
            })
          );
        }
      });
      break;
    }
    case 'metal': {
      // A clockwork closes round the foe: a ring of cogwheels runs in, then the greatest of them comes down flat
      m.addRingPulse(ground, c.mid, T, 6, 0.6, Math.PI / 2, true, 1.8);
      const alloy = [0xd09a42, 0x8f9aa4, 0xb87333, 0xe0b45a];
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * TAU, size = 1.7 + (i % 2) * 0.5, r = 0.5 * size;
        m.spawnParticle({
          geo: m.cogGeo,
          color: pick(alloy, i),
          standard: true,
          pos: ground.clone(),
          lifetime: T + 0.35,
          scaleStart: size,
          scaleEnd: size,
          customUpdate: (p: ActiveParticle, t: number) => {
            const go = Math.min(1, (t * (T + 0.35)) / T), away = 3.6 - 2.3 * go * go, a = a0 + p.age * 3.2;
            p.mesh.position.set(ground.x + Math.cos(a) * away, ground.y + r * 0.95, ground.z + Math.sin(a) * away);
            p.mesh.rotation.set(0, -a, 0);
            p.mesh.rotateZ(-p.age * 9);
          },
        });
      }
      const top = ground.clone().add(new V3(0, 8, 0));
      m.later(T - 0.4, () =>
        m.spawnParticle({
          geo: m.cogGeo,
          color: 0xe0b45a,
          standard: true,
          pos: top,
          lifetime: 0.95,
          scaleStart: 5.2,
          scaleEnd: 5.2,
          customUpdate: (p: ActiveParticle) => {
            const fall = Math.min(1, p.age / 0.4);
            p.mesh.position.set(ground.x, ground.y + 0.3 + (top.y - ground.y - 0.3) * (1 - fall * fall), ground.z);
            p.mesh.rotation.set(Math.PI / 2, 0, p.age * 5);
          },
        })
      );
      m.later(T, () => {
        pillar(m, ground, c.mid, 1.2, 5.5, 0.4, 0.3);
        decal(m, ground, 0x2e2a26, 2.7, 3.8, 0.42);
        sparks(m, to, 46, [c.core, c.mid, c.dark], [5, 11]);
        spray(m, to, 14, alloy, {
          speed: [2, 6],
          up: [4, 8],
          gravity: 13,
          bounceY: ground.y + 0.06,
          life: [0.9, 1.3],
          scale: 0.45,
          geo: () => m.cogGeo,
          additive: false,
          spin: 10,
        });
      });
      break;
    }
    case 'wind': {
      // A cyclone closes around the target, then bursts outward
      const life = T + 0.5;
      for (let i = 0; i < 36; i++) {
        const delay = (i / 36) * 0.5;
        const a0 = rnd(0, TAU);
        const h0 = rnd(0, 5);
        const col = i % 3 === 0 ? c.core : i % 3 === 1 ? c.mid : c.dark;
        m.later(delay, () =>
          m.spawnParticle({
            geo: i % 4 === 0 ? m.ribbonGeo : m.crescentGeo,
            color: col,
            emissive: col,
            emissiveIntensity: 2.3,
            pos: ground.clone(),
            rot: new THREE.Euler(Math.PI / 2, 0, 0),
            lifetime: life - delay,
            scaleStart: 0.85,
            scaleEnd: 1.1,
            opacity: 0.85,
            additive: true,
            customUpdate: (p: ActiveParticle) => {
              const ang = a0 + p.age * 11;
              const h = (h0 + p.age * 2.4) % 5.2;
              const r = 0.5 + h * 0.44;
              p.mesh.position.set(ground.x + Math.cos(ang) * r, ground.y + 0.15 + h, ground.z + Math.sin(ang) * r);
              p.mesh.rotation.z = -ang;
            },
          })
        );
      }
      for (let i = 0; i < 4; i++) m.later(i * 0.2, () => puffs(m, ground, 0xeaf6f8, 3, 2.0, 0.9));
      m.later(T, () => {
        pillar(m, ground, c.dark, 1.5, 6.5, 0.5, 0.16);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          m.spawnParticle({
            geo: m.crescentGeo,
            color: c.core,
            emissive: c.mid,
            emissiveIntensity: 2.6,
            pos: to.clone(),
            rot: new THREE.Euler(Math.PI / 2, 0, -a),
            vel: new V3(Math.cos(a) * 7.5, rnd(-0.2, 1.2), Math.sin(a) * 7.5),
            drag: 2.2,
            lifetime: 0.5,
            scaleStart: 1.0,
            scaleEnd: 2.2,
            opacity: 0.9,
            additive: true,
          });
        }
        puffs(m, ground, 0xeaf6f8, 5, 3.2, 0.8);
      });
      break;
    }
    default: {
      // A star gathers and streaks across, then goes nova
      const peak = from.clone().lerp(to, 0.5).add(new V3(0, 2.2, 0));
      let trail = 0;
      m.spawnParticle({
        geo: m.sphereGeo,
        color: 0xffffff,
        emissive: c.mid,
        emissiveIntensity: 3.4,
        pos: from.clone(),
        lifetime: T,
        scaleStart: 1.4,
        scaleEnd: 3.4,
        additive: true,
        customUpdate: (p: ActiveParticle, t: number, dt: number) => {
          const e = t * t;
          const a = from.clone().lerp(peak, e);
          const b = peak.clone().lerp(to, e);
          p.mesh.position.copy(a.lerp(b, e));
          trail += dt;
          while (trail > 0.02) {
            trail -= 0.02;
            const col = Math.random() > 0.5 ? c.core : c.dark;
            m.spawnParticle({
              geo: m.starGeo,
              color: col,
              emissive: col,
              emissiveIntensity: 2.8,
              pos: p.mesh.position.clone().add(new V3(rnd(-0.25, 0.25), rnd(-0.25, 0.25), rnd(-0.25, 0.25))),
              vel: new V3(rnd(-0.8, 0.8), rnd(0.2, 1.6), rnd(-0.8, 0.8)),
              rotVel: new V3(8, 11, 6),
              lifetime: 0.4,
              scaleStart: 0.9,
              scaleEnd: 0.05,
              additive: true,
            });
          }
        },
      });
      m.later(T, () => {
        pillar(m, ground, c.dark, 1.2, 7.5, 0.45, 0.2);
        for (let i = 0; i < 60; i++) {
          const d = new V3(rnd(-1, 1), rnd(-0.3, 1), rnd(-1, 1)).normalize();
          const col = pick([0xffffff, c.mid, 0xffd9a0, c.dark], i);
          m.spawnParticle({
            geo: i % 2 ? m.octaGeo : m.starGeo,
            color: col,
            emissive: col,
            emissiveIntensity: 3.1,
            pos: to.clone(),
            vel: d.multiplyScalar(rnd(4, 10)),
            rotVel: new V3(10, 14, 12),
            drag: 2.0,
            lifetime: rnd(0.5, 0.9),
            scaleStart: i % 2 ? 1.0 : 1.6,
            scaleEnd: 0.05,
            additive: true,
          });
        }
      });
      m.later(T + 0.18, () => m.addRingPulse(to, c.core, 0.5, 0.4, 6.5, Math.PI / 2, true, 3.0));
    }
  }
}

/* -------------------------------------------------------------------------
 * Evolution
 * ------------------------------------------------------------------------- */
/** Light gathering around a creature that is about to evolve: closing rings and motes spiralling in. */
export function playEvolutionCharge(m: M, type: ElementType, pos: THREE.Vector3, duration: number) {
  const c = TYPE_FX[type];
  const ground = m.getGroundPos(pos, 0.07);
  for (let i = 0; i < 5; i++) {
    m.later(i * duration * 0.19, () =>
      m.addRingPulse(ground, i % 2 ? c.core : c.mid, duration * 0.26, 5.4, 0.4, Math.PI / 2, true, 2.4)
    );
  }
  pillar(m, ground, c.mid, 1.0, 7, duration * 1.05, 0.16);
  const count = 72;
  for (let i = 0; i < count; i++) {
    m.later((i / count) * duration * 0.94, () => {
      const a0 = i * 0.83;
      const r0 = rnd(1.9, 3.2);
      const y0 = rnd(-0.75, 0.1);
      const col = i % 4 === 0 ? 0xffffff : i % 2 ? c.core : c.mid;
      m.spawnParticle({
        geo: i % 3 === 0 ? m.starGeo : m.sphereGeo,
        color: col,
        emissive: col,
        emissiveIntensity: 2.8,
        pos: pos.clone().add(new V3(Math.cos(a0) * r0, y0, Math.sin(a0) * r0)),
        lifetime: 0.62,
        scaleStart: 0.9,
        scaleEnd: 0.12,
        additive: true,
        customUpdate: (p: ActiveParticle, t: number) => {
          const a = a0 + t * 5.2;
          const r = r0 * Math.pow(1 - t, 1.6);
          p.mesh.position.set(pos.x + Math.cos(a) * r, pos.y + y0 + t * (0.9 - y0), pos.z + Math.sin(a) * r);
        },
      });
    });
  }
}

/** The burst of light when the new form breaks out. */
export function playEvolutionBurst(m: M, type: ElementType, pos: THREE.Vector3) {
  const c = TYPE_FX[type];
  const ground = m.getGroundPos(pos, 0.07);
  m.addRingPulse(ground, 0xffffff, 0.55, 0.5, 7.5, Math.PI / 2, true, 2.8);
  m.later(0.1, () => m.addRingPulse(ground, c.mid, 0.7, 0.5, 6.2, Math.PI / 2, true, 2.4));
  m.later(0.22, () => m.addRingPulse(ground, c.dark, 0.8, 0.5, 5.0, Math.PI / 2, true, 2.0));
  pillar(m, ground, 0xffffff, 1.2, 9, 0.6, 0.26);
  pillar(m, ground, c.mid, 1.9, 7, 0.95, 0.18);
  spray(m, pos, 36, [c.core, c.mid, 0xffffff], { speed: [3.5, 7.5], up: [1.5, 5.5], gravity: 6.5, drag: 1.1, life: [0.6, 1.15], scale: 1.1 });
  sparks(m, pos, 24, [0xffffff, c.core], [6, 12]);
  decal(m, ground, c.mid, 2.7, 2.6, 0.22);
  m.spawnEvolutionSparkles(pos);
  m.later(0.45, () => m.spawnEvolutionSparkles(pos));
}
