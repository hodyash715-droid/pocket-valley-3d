import type * as THREE from 'three';

/** What the world tells the realistic grass and flowers (computers only). */
export const meadowState = {
  /** 0 = walking about, 1 = a fight is on and the tall grass round it lies down. */
  fight: 0,
  /** The hero, or the middle of the fight. */
  x: 0,
  z: 0,
  /** Wild creatures out on the grass. */
  roamers: [] as THREE.Vector3[],
  /** Where the flower beds bloom. */
  flowers: [] as { x: number; y: number; z: number; scale: number; phase: number }[],
  /** Reeds and water lilies stand here, `r` metres round the spot (waterside.ts). */
  reeds: [] as { x: number; y: number; z: number; r: number }[],
  pads: [] as { x: number; y: number; z: number; bloom: boolean }[],
};
