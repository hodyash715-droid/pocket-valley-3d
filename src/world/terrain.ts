import type * as THREE from 'three';
import { WORLD_LAYOUT } from '../data/worldLayout';
import { LAMP_POSTS, LAMP_POST_HALF } from '../data/lamps';
import { DESERT_WALKABLE, isInDesert } from '../data/desert';
import { desertHeight } from './desert/land';
import { ISLES_WALKABLE, isInIsles } from '../data/isles';
import { caveRoof, islesHeight } from './isles/land';
import { FOREST_ARCH, isInJungle, JUNGLE_ARCH, JUNGLE_WALKABLE } from '../data/jungle';
import { jungleHeight } from './jungle/land';
import { BOILER, CLOCK_TOWER, FURNACE, HALT, HAMMER, isInVale, TRAIN, VALE, VALE_HOUSES, VALE_WALKABLE, WINDMILLS } from '../data/clockwork';
import { valeHeight } from './clockwork/land';
import { COLUMN_CLUMPS, GLASS_SPIRES, isInVolcano, KETTLE, PASS_MOUTH, VOLCANO_HOUSES, VOLCANO_WALKABLE } from '../data/volcano';
import { volcanoHeight } from './volcano/land';
import { GIANTS, HOLLOW_HOUSES, HOLLOW_WALKABLE, isInHollow, MOLEHILL, OLD_UMBRELLA, RING_CAPS } from '../data/hollow';
import { hollowHeight, hollowRoof } from './hollow/land';
import { CASTLE_HOUSES, CASTLES_WALKABLE, GATE_TOWERS, GREAT_TOWERS, HALL_PILLARS, HEDGES, isInCastles, LONG_STAIR, WALL_TOWERS, WIND_HARP } from '../data/castles';
import { castlesHeight, castlesRoof } from './castles/land';
import { BIG_WHEEL, CAROUSEL, CHAIR_SWING, isInPark, LAUGHING_GATE, MIRROR_TENT, PARK_STALLS, PARK_WAGONS, PARK_WALKABLE, STAR_TENT, TICKET_BOOTH } from '../data/park';
import { parkHeight, parkRoof } from './park/land';
import { BOOK_PRESS, DESK, DOOR_BOOK, HUSH_TREE, INK_BOTTLE, isInLibrary, LEAF_PRESS, LEANING_GATE, LIBRARY_WALKABLE, OWL_HOUSES } from '../data/library';
import { libraryHeight, libraryRoof, libraryWall } from './library/land';
import { BIG_EGG, DALE_WALKABLE, DOOR_SHELL, EGG_HOUSES, isInDale, SKELETON, TOOTHGATE } from '../data/dale';
import { daleHeight, daleRoof } from './dale/land';
import { ACORN_HOUSES, DOOR_HOME, DOOR_STUMP, HOLLOW_CACTI, CROWN_TWIGS, isInTree, STEM, TOP_NEST, TREE_WALKABLE } from '../data/tree';
import { treeHeight, treeRoof } from './tree/land';
import type { BuildingKind, LedgeDefinition, Rect2D, Vec2 } from '../types/game';

export interface CircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface LedgeHopPlan {
  ledge: LedgeDefinition;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
}

/** Smooth continuous elevation across Willowbrook up to the elevated Stonecrest Hall Summit. */
export function getGroundHeight(x: number, z: number): number {
  // Stonecrest Hall occupies x in [-18, 18], z < -68
  if (x >= -18.5 && x <= 18.5 && z < -68.5 && z > -330) {
    // Grand stone staircase ascending from y=0 to y=1.2
    if (z >= -72.5) {
      const t = (-68.5 - z) / 4.0;
      return Math.max(0, Math.min(1, t)) * 1.2;
    }
    // Main arena courtyard at y=1.2
    if (z >= -89.5) {
      return 1.2;
    }
    // Ceremonial steps ascending to Warden Tessa's northern stone dais (y=1.2 -> 1.8)
    if (z >= -91.2) {
      const t = (-89.5 - z) / 1.7;
      return 1.2 + Math.max(0, Math.min(1, t)) * 0.6;
    }
    return 1.8;
  }
  return 0;
}

/**
 * Walkable zone union rectangles. Interior seams between connected zones meet seamlessly
 * while exterior edges stay inset inside perimeter trees and cliff faces.
 */
const WALKABLE_RECTS: readonly { minX: number; maxX: number; minZ: number; maxZ: number }[] = [
  // Starter Town (south capped safely before shoreline lake at z=20.5)
  { minX: -22.2, maxX: 22.2, minZ: -6.0, maxZ: 20.0 },
  // Meadow Trail
  { minX: -16.2, maxX: 16.2, minZ: -44.0, maxZ: -6.0 },
  // Crossroads Town (west edge seamlessly joins Sunlit Forest at x=-24)
  { minX: -24.0, maxX: 22.2, minZ: -68.0, maxZ: -44.0 },
  // Sunlit Forest
  { minX: -52.0, maxX: -24.0, minZ: -66.2, maxZ: -45.8 },
  // Stonecrest Hall Summit
  { minX: -14.2, maxX: 14.2, minZ: -95.0, maxZ: -68.0 },
  // Lakeshore Trail (east of the Stone Crest gate)
  { minX: 26.0, maxX: 64.5, minZ: -63.0, maxZ: -48.0 },
  // Tidewater Town
  { minX: 64.0, maxX: 100.0, minZ: -72.0, maxZ: -40.0 },
  // Ember Pass
  { minX: 70.0, maxX: 94.0, minZ: -100.5, maxZ: -76.0 },
  // Ember Hall
  { minX: 68.0, maxX: 96.0, minZ: -124.0, maxZ: -100.0 },
  // Cloud Summit
  { minX: 72.0, maxX: 92.0, minZ: -146.0, maxZ: -128.0 },
  // Starfall Plateau (west of the summit, opens after the ending)
  { minX: 38.0, maxX: 66.0, minZ: -146.0, maxZ: -126.0 },
  // Crown Arena (south of the plateau)
  { minX: 40.0, maxX: 64.0, minZ: -126.0, maxZ: -101.0 },
  // Mistfen Marsh (north of Sunlit Forest, through the Ember Crest gate)
  { minX: -52.0, maxX: -26.0, minZ: -98.0, maxZ: -72.2 },
  // Boardwalk from the marsh up to Stormspire Hall
  { minX: -42.0, maxX: -36.0, minZ: -102.6, maxZ: -97.0 },
  // Stormspire Hall
  { minX: -51.0, maxX: -27.0, minZ: -128.0, maxZ: -102.4 },
  // Frostveil Isle (far north across the sea, reached only by ferry): pier, harbor, wilds, hall
  { minX: -2.0, maxX: 6.0, minZ: 367.0, maxZ: 371.0 },
  { minX: -16.0, maxX: 16.0, minZ: 370.6, maxZ: 394.5 },
  { minX: -12.0, maxX: 12.0, minZ: 394.0, maxZ: 428.5 },
  { minX: -40.0, maxX: -11.5, minZ: 398.0, maxZ: 422.0 },
  { minX: 11.5, maxX: 42.0, minZ: 400.0, maxZ: 426.0 },
  { minX: -15.0, maxX: 15.0, minZ: 428.0, maxZ: 454.0 },
  // The desert (far east, reached only by caravan)
  ...DESERT_WALKABLE,
  // The Coral Isles (far west, reached only by boat)
  ...ISLES_WALKABLE,
  // The Emerald Deep (far south, reached only along the root path)
  ...JUNGLE_WALKABLE,
  ...VALE_WALKABLE,
  ...VOLCANO_WALKABLE,
  ...HOLLOW_WALKABLE,
  ...CASTLES_WALKABLE,
  ...PARK_WALKABLE,
  ...LIBRARY_WALKABLE,
  ...DALE_WALKABLE,
  ...TREE_WALKABLE,
];

/** The walkable land of Frostveil Isle, for the scenery that grows round it. */
export const ISLE_RECTS = WALKABLE_RECTS.filter((r) => r.minZ > 300);

/** Token that opens the road west of Cloud Summit once the story has been finished. */
export const CHAMPION_TOKEN = 'Valley Champion';

/** Crests plus story tokens: what the story gates are checked against. */
export function gateTokens(state: { badges: readonly string[]; storyComplete?: boolean }): string[] {
  return state.storyComplete ? [...state.badges, CHAMPION_TOKEN] : [...state.badges];
}

/** Story gates: narrow connectors that only open once the named crest is held. */
export const STORY_GATES: readonly { id: string; crest: string; minX: number; maxX: number; minZ: number; maxZ: number }[] = [
  { id: 'gate-lakeshore', crest: 'Stone Crest', minX: 22.0, maxX: 26.2, minZ: -60.0, maxZ: -52.0 },
  { id: 'gate-ember', crest: 'Tide Crest', minX: 78.0, maxX: 86.0, minZ: -76.2, maxZ: -71.8 },
  { id: 'gate-summit', crest: 'Ember Crest', minX: 78.0, maxX: 86.0, minZ: -128.2, maxZ: -123.8 },
  { id: 'gate-mistfen', crest: 'Ember Crest', minX: -42.5, maxX: -35.5, minZ: -72.6, maxZ: -65.8 },
  { id: 'gate-starfall', crest: CHAMPION_TOKEN, minX: 65.8, maxX: 72.2, minZ: -141.0, maxZ: -133.0 },
];

const openGates = new Set<string>();

/** Called with the player's crests; opens every story gate they have earned. */
export function setHeldCrests(crests: readonly string[]): void {
  openGates.clear();
  for (const g of STORY_GATES) if (crests.includes(g.crest)) openGates.add(g.id);
}

export function isInsideStoryGate(x: number, z: number, margin = 0): boolean {
  return STORY_GATES.some((g) => x >= g.minX - margin && x <= g.maxX + margin && z >= g.minZ - margin && z <= g.maxZ + margin);
}

export function isGateOpen(id: string): boolean {
  return openGates.has(id);
}

/** Zone gateway framing colliders that match visual border trees/canyon cliffs cleanly. */
export const GATEWAY_COLLIDERS: readonly Rect2D[] = [
  // Willowbrook <-> Meadow Trail tree gate (opening x in [-6.0, 6.0])
  { x: -15.2, z: -6.0, w: 17.6, d: 1.6 },
  { x: 15.2, z: -6.0, w: 17.6, d: 1.6 },
  // Meadow Trail <-> Crossroads Town edge hedges (opening x in [-7.6, 7.6], positioned cleanly south of heal/mart)
  { x: -15.8, z: -43.6, w: 15.4, d: 1.2 },
  { x: 15.8, z: -43.6, w: 15.4, d: 1.2 },
  // Crossroads Town <-> Sunlit Forest canopy gateway (opening z in [-60.2, -50.8])
  { x: -24.0, z: -64.4, w: 1.8, d: 7.4 },
  { x: -24.0, z: -47.2, w: 1.8, d: 6.4 },
  // Crossroads Town <-> Stonecrest Hall canyon cliff gate (opening x in [-5.8, 5.8] for grand stairs)
  { x: -15.0, z: -68.0, w: 17.6, d: 2.0 },
  { x: 15.0, z: -68.0, w: 17.6, d: 2.0 },
  // Starfall Plateau <-> Crown Arena wall (opening x in [47.5, 56.5])
  { x: 43.2, z: -126.0, w: 8.6, d: 1.6 },
  { x: 60.8, z: -126.0, w: 8.6, d: 1.6 },
];

/** Returns true if a point lies inside the connected playable world zones. */
export function isWithinWalkableZones(x: number, z: number): boolean {
  for (const r of WALKABLE_RECTS) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      return true;
    }
  }
  for (const g of STORY_GATES) {
    if (openGates.has(g.id) && x >= g.minX && x <= g.maxX && z >= g.minZ && z <= g.maxZ) {
      return true;
    }
  }
  return false;
}

/** Collects all static AABB colliders (buildings, layout colliders, ponds, gateway frames, ledges). */
export function buildStaticAabbColliders(): Rect2D[] {
  const list: Rect2D[] = [];
  for (const b of WORLD_LAYOUT.buildings) {
    list.push(b.collider);
  }
  for (const c of WORLD_LAYOUT.colliders) {
    list.push(c);
  }
  for (const p of WORLD_LAYOUT.ponds) {
    list.push(p);
  }
  for (const g of GATEWAY_COLLIDERS) {
    list.push(g);
  }
  for (const [x, z] of LAMP_POSTS) {
    list.push({ x, z, w: LAMP_POST_HALF * 2, d: LAMP_POST_HALF * 2 });
  }
  for (const ledge of WORLD_LAYOUT.ledges) {
    list.push({
      x: ledge.x,
      z: ledge.z,
      w: ledge.width,
      d: 1.1,
    });
  }
  return list;
}

/** Tests whether a circle (x, z, radius) overlaps an axis-aligned rectangle. */
function circleOverlapsRect(x: number, z: number, radius: number, rect: Rect2D): boolean {
  const halfW = rect.w * 0.5;
  const halfD = rect.d * 0.5;
  const closestX = Math.max(rect.x - halfW, Math.min(x, rect.x + halfW));
  const closestZ = Math.max(rect.z - halfD, Math.min(z, rect.z + halfD));
  const dx = x - closestX;
  const dz = z - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

/** Checks if a candidate position is completely unobstructed. */
export function isPositionFree(
  x: number,
  z: number,
  playerRadius: number,
  aabbColliders: readonly Rect2D[],
  circleColliders: readonly CircleCollider[]
): boolean {
  if (!isWithinWalkableZones(x, z)) {
    return false;
  }
  for (const rect of aabbColliders) {
    if (circleOverlapsRect(x, z, playerRadius, rect)) {
      return false;
    }
  }
  for (const circle of circleColliders) {
    const dx = x - circle.x;
    const dz = z - circle.z;
    const minDist = playerRadius + circle.radius;
    if (dx * dx + dz * dz < minDist * minDist) {
      return false;
    }
  }
  return true;
}

/**
 * Smooth axis-separated collision resolution so walking diagonally against buildings,
 * fences, ponds, trees, or ledges slides cleanly without snagging.
 */
export function resolvePlayerMovement(
  curX: number,
  curZ: number,
  targetX: number,
  targetZ: number,
  playerRadius: number,
  aabbColliders: readonly Rect2D[],
  circleColliders: readonly CircleCollider[]
): Vec2 {
  // Fast path: full movement is valid
  if (isPositionFree(targetX, targetZ, playerRadius, aabbColliders, circleColliders)) {
    return { x: targetX, z: targetZ };
  }

  // Try X-only slide
  let outX = curX;
  let outZ = curZ;
  if (isPositionFree(targetX, curZ, playerRadius, aabbColliders, circleColliders)) {
    outX = targetX;
  }
  // Try Z-only slide from updated outX
  if (isPositionFree(outX, targetZ, playerRadius, aabbColliders, circleColliders)) {
    outZ = targetZ;
  }
  return { x: outX, z: outZ };
}

/**
 * Checks whether the player is stepping across a one-way jumping ledge in its allowed direction.
 * Returns a safe LedgeHopPlan if triggered, or null otherwise.
 */
export function detectLedgeHop(
  playerX: number,
  playerZ: number,
  moveDirX: number,
  moveDirZ: number,
  playerRadius: number,
  aabbColliders: readonly Rect2D[],
  circleColliders: readonly CircleCollider[]
): LedgeHopPlan | null {
  for (const ledge of WORLD_LAYOUT.ledges) {
    const halfW = ledge.width * 0.5 - 0.15;
    if (ledge.jumpDir === '+z') {
      // Approaching from North (-Z side) pressing South (+Z)
      const withinX = playerX >= ledge.x - halfW && playerX <= ledge.x + halfW;
      const onNorthLip = playerZ >= ledge.z - 1.25 && playerZ <= ledge.z - 0.25;
      if (withinX && onNorthLip && moveDirZ > 0.35) {
        let landX = playerX;
        const landZ = ledge.z + 1.45;
        // Nudge landing slightly along ledge if an NPC stands right next to the south edge
        if (!isPositionFree(landX, landZ, playerRadius, aabbColliders, circleColliders)) {
          for (const offset of [-0.9, 0.9, -1.6, 1.6]) {
            const candidateX = Math.max(
              ledge.x - halfW,
              Math.min(ledge.x + halfW, playerX + offset)
            );
            if (isPositionFree(candidateX, landZ, playerRadius, aabbColliders, circleColliders)) {
              landX = candidateX;
              break;
            }
          }
        }
        return {
          ledge,
          startX: playerX,
          startZ: playerZ,
          endX: landX,
          endZ: landZ,
        };
      }
    } else if (ledge.jumpDir === '-z') {
      const withinX = playerX >= ledge.x - halfW && playerX <= ledge.x + halfW;
      const onSouthLip = playerZ <= ledge.z + 1.25 && playerZ >= ledge.z + 0.25;
      if (withinX && onSouthLip && moveDirZ < -0.35) {
        return {
          ledge,
          startX: playerX,
          startZ: playerZ,
          endX: playerX,
          endZ: ledge.z - 1.45,
        };
      }
    } else if (ledge.jumpDir === '+x') {
      const withinZ = playerZ >= ledge.z - halfW && playerZ <= ledge.z + halfW;
      const onWestLip = playerX >= ledge.x - 1.25 && playerX <= ledge.x - 0.25;
      if (withinZ && onWestLip && moveDirX > 0.35) {
        return {
          ledge,
          startX: playerX,
          startZ: playerZ,
          endX: ledge.x + 1.45,
          endZ: playerZ,
        };
      }
    } else if (ledge.jumpDir === '-x') {
      const withinZ = playerZ >= ledge.z - halfW && playerZ <= ledge.z + halfW;
      const onEastLip = playerX <= ledge.x + 1.25 && playerX >= ledge.x + 0.25;
      if (withinZ && onEastLip && moveDirX < -0.35) {
        return {
          ledge,
          startX: playerX,
          startZ: playerZ,
          endX: ledge.x - 1.45,
          endZ: playerZ,
        };
      }
    }
  }
  return null;
}

interface Box3Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

function getBuildingBoxHeight(kind: BuildingKind): number {
  switch (kind) {
    case 'gym-arena':
      return 9.2;
    case 'prof-lab':
      return 6.4;
    case 'healing-center':
    case 'item-mart':
      return 5.8;
    default:
      return 5.6;
  }
}

const CAMERA_OBSTACLE_BOXES: readonly Box3Bounds[] = [
  // All buildings expanded slightly for camera near-plane safety
  ...WORLD_LAYOUT.buildings.map((b) => {
    const pad = 0.45;
    const baseY = getGroundHeight(b.x, b.z);
    return {
      minX: b.collider.x - b.collider.w * 0.5 - pad,
      maxX: b.collider.x + b.collider.w * 0.5 + pad,
      minY: baseY - 0.5,
      maxY: baseY + getBuildingBoxHeight(b.kind),
      minZ: b.collider.z - b.collider.d * 0.5 - pad,
      maxZ: b.collider.z + b.collider.d * 0.5 + pad,
    };
  }),
  // the two arches of roots at the ends of the old path (the one in the forest stands further out in the simple picture)
  { minX: FOREST_ARCH.x - 8, maxX: FOREST_ARCH.x + 2.5, minY: -0.5, maxY: 4.6, minZ: FOREST_ARCH.z - 3, maxZ: FOREST_ARCH.z + 3 },
  { minX: JUNGLE_ARCH.x - 3, maxX: JUNGLE_ARCH.x + 3, minY: -0.5, maxY: 4.6, minZ: JUNGLE_ARCH.z - 0.5, maxZ: JUNGLE_ARCH.z + 8 },
  // the little railway's tunnel beside Meadow Trail
  { minX: HALT.x - 4.2, maxX: HALT.x + 10, minY: -0.5, maxY: 7.0, minZ: HALT.z - 6.5, maxZ: HALT.z + 6.5 },
  // the Winding Vale: houses, the train, the works on both sides of the foundry, the walls of the hall and the tower
  ...VALE_HOUSES.map((h) => ({ minX: h.x - h.w / 2 + 0.3, maxX: h.x + h.w / 2 - 0.3, minY: -0.5, maxY: h.kind === 'station' ? 4.2 : 6.5, minZ: h.z - h.d / 2 + 0.3, maxZ: h.z + h.d / 2 - 0.3 })),
  ...([[TRAIN, TRAIN.h], [FURNACE, 7], [BOILER, BOILER.h], [HAMMER, HAMMER.h]] as const).map(([q, h]) => ({ minX: q.x - q.w / 2, maxX: q.x + q.w / 2, minY: -0.5, maxY: h, minZ: q.z - q.d / 2, maxZ: q.z + q.d / 2 })),
  { minX: WINDMILLS[0][0] - 2.6, maxX: WINDMILLS[0][0] + 2.6, minY: -0.5, maxY: 9, minZ: WINDMILLS[0][1] - 2.6, maxZ: WINDMILLS[0][1] + 2.6 },
  ...[-1, 1].flatMap((s) => [
    { minX: VALE.x + (s < 0 ? -39 : 21.9), maxX: VALE.x + (s < 0 ? -21.9 : 39), minY: -0.5, maxY: 9, minZ: VALE.z - 59, maxZ: VALE.z - 32 },
    { minX: VALE.x + (s < 0 ? -21.6 : 4.5), maxX: VALE.x + (s < 0 ? -4.5 : 21.6), minY: -0.5, maxY: 1.9, minZ: VALE.z - 31.4, maxZ: VALE.z - 31.0 },
    { minX: VALE.x + (s < 0 ? -21.6 : 4.5), maxX: VALE.x + (s < 0 ? -4.5 : 21.6), minY: -0.5, maxY: 2.6, minZ: VALE.z - 59.8, maxZ: VALE.z - 59.3 },
    { minX: VALE.x + (s < 0 ? -16.6 : 15.3), maxX: VALE.x + (s < 0 ? -15.3 : 16.6), minY: -0.5, maxY: 7, minZ: VALE.z - 96.5, maxZ: VALE.z - 65 },
    { minX: VALE.x + (s < 0 ? -16.6 : 4.3), maxX: VALE.x + (s < 0 ? -4.3 : 16.6), minY: -0.5, maxY: 7, minZ: VALE.z - 66, maxZ: VALE.z - 65 },
    { minX: VALE.x + (s < 0 ? -16.6 : 4.5), maxX: VALE.x + (s < 0 ? -4.5 : 16.6), minY: -0.5, maxY: 7, minZ: VALE.z - 97, maxZ: VALE.z - 95.3 },
  ]),
  { minX: CLOCK_TOWER.x - 7.4, maxX: CLOCK_TOWER.x + 7.4, minY: -0.5, maxY: 50, minZ: CLOCK_TOWER.z - 7.4, maxZ: CLOCK_TOWER.z + 6.0 },
  // the lava tube in Ember Pass, and the village on Mount Mumble: houses, the kettle, clumps of columns and spires of glass
  { minX: PASS_MOUTH.x - 0.4, maxX: PASS_MOUTH.x + 10, minY: -0.5, maxY: 6.0, minZ: PASS_MOUTH.z - 6, maxZ: PASS_MOUTH.z + 6 },
  ...VOLCANO_HOUSES.map((h) => ({ minX: h.x - h.w / 2 + 0.3, maxX: h.x + h.w / 2 - 0.3, minY: -0.5, maxY: h.h, minZ: h.z - h.d / 2 + 0.3, maxZ: h.z + h.d / 2 - 0.3 })),
  { minX: KETTLE.x - 2, maxX: KETTLE.x + 2, minY: 0.6, maxY: 4.4, minZ: KETTLE.z - 2, maxZ: KETTLE.z + 2 },
  ...[...COLUMN_CLUMPS, ...GLASS_SPIRES].map(([x, z, r, h]) => ({ minX: x - r * 0.7, maxX: x + r * 0.7, minY: -0.5, maxY: h * 0.85, minZ: z - r * 0.7, maxZ: z + r * 0.7 })),
  // the foot of the Long Stair on Cloud Summit, the houses, towers, hedges and pillars of Loftwhistle
  { minX: LONG_STAIR.x + 0.6, maxX: LONG_STAIR.x + 8, minY: -0.5, maxY: 5.2, minZ: LONG_STAIR.z - 2.6, maxZ: LONG_STAIR.z + 2.6 },
  ...CASTLE_HOUSES.map((h) => ({ minX: h.x - h.w / 2 + 0.4, maxX: h.x + h.w / 2 - 0.4, minY: -0.5, maxY: h.h + 0.4, minZ: h.z - h.d / 2 + 0.5, maxZ: h.z + h.d / 2 - 0.5 })),
  ...[...GATE_TOWERS.map(([x, z, r]) => [x, z, r, 8] as const), ...WALL_TOWERS, ...GREAT_TOWERS].map(([x, z, r, h]) => ({ minX: x - r * 0.85, maxX: x + r * 0.85, minY: -0.5, maxY: h, minZ: z - r * 0.85, maxZ: z + r * 0.85 })),
  ...HALL_PILLARS.map(([x, z]) => ({ minX: x - 0.5, maxX: x + 0.5, minY: -0.5, maxY: 6.2, minZ: z - 0.5, maxZ: z + 0.5 })),
  ...HEDGES.map((h) => ({ minX: h.x - h.w / 2 + 0.2, maxX: h.x + h.w / 2 - 0.2, minY: -0.5, maxY: 1.2, minZ: h.z - h.d / 2 + 0.2, maxZ: h.z + h.d / 2 - 0.2 })),
  { minX: WIND_HARP.x - 0.8, maxX: WIND_HARP.x + 0.8, minY: -0.5, maxY: 5.4, minZ: WIND_HARP.z - 0.8, maxZ: WIND_HARP.z + 0.8 },
  // the mirror tent in the marsh, the wagons, rides and stalls of Merrymoor
  { minX: MIRROR_TENT.x - 0.8, maxX: MIRROR_TENT.x + 2.2, minY: -0.5, maxY: 3.8, minZ: MIRROR_TENT.z - 1.8, maxZ: MIRROR_TENT.z + 1.8 },
  ...PARK_WAGONS.map((h) => ({ minX: h.x - h.w / 2 + 0.3, maxX: h.x + h.w / 2 - 0.3, minY: -0.5, maxY: h.h, minZ: h.z - h.d / 2 + 0.3, maxZ: h.z + h.d / 2 - 0.3 })),
  ...PARK_STALLS.map((h) => ({ minX: h.x - h.w / 2 + 0.3, maxX: h.x + h.w / 2 - 0.3, minY: -0.5, maxY: 3.4, minZ: h.z - h.d / 2 + 0.3, maxZ: h.z + h.d / 2 - 0.3 })),
  { minX: CAROUSEL.x - 4.6, maxX: CAROUSEL.x + 4.6, minY: -0.5, maxY: 6.0, minZ: CAROUSEL.z - 4.6, maxZ: CAROUSEL.z + 4.6 },
  { minX: CHAIR_SWING.x - 1.5, maxX: CHAIR_SWING.x + 1.5, minY: -0.5, maxY: 9, minZ: CHAIR_SWING.z - 1.5, maxZ: CHAIR_SWING.z + 1.5 },
  { minX: STAR_TENT.x - 1.7, maxX: STAR_TENT.x + 1.7, minY: -0.5, maxY: 3.8, minZ: STAR_TENT.z - 1.7, maxZ: STAR_TENT.z + 1.7 },
  { minX: TICKET_BOOTH.x - 0.8, maxX: TICKET_BOOTH.x + 0.8, minY: -0.5, maxY: 3.0, minZ: TICKET_BOOTH.z - 0.8, maxZ: TICKET_BOOTH.z + 0.8 },
  { minX: BIG_WHEEL.x - 12.5, maxX: BIG_WHEEL.x + 12.5, minY: 1.6, maxY: 27, minZ: BIG_WHEEL.z - 1.4, maxZ: BIG_WHEEL.z + 1.4 },
  ...[-1, 1].map((s) => ({ minX: LAUGHING_GATE.x + s * 5.4 - 1.0, maxX: LAUGHING_GATE.x + s * 5.4 + 1.0, minY: -0.5, maxY: 8, minZ: LAUGHING_GATE.z - 1.0, maxZ: LAUGHING_GATE.z + 1.0 })),
  // the book on Lakeshore Trail, the houses of Hushwick, the Hush Tree and what lies about in the glade
  { minX: DOOR_BOOK.x - 1.9, maxX: DOOR_BOOK.x + 1.9, minY: -0.5, maxY: 5.2, minZ: DOOR_BOOK.z - 0.5, maxZ: DOOR_BOOK.z + 0.7 },
  ...OWL_HOUSES.map((h) => ({ minX: h.x - h.w / 2 + 0.4, maxX: h.x + h.w / 2 - 0.4, minY: -0.5, maxY: h.h * 0.8, minZ: h.z - h.d / 2 + 0.4, maxZ: h.z + h.d / 2 - 0.4 })),
  { minX: HUSH_TREE.x - 2.7, maxX: HUSH_TREE.x + 2.7, minY: -0.5, maxY: 12, minZ: HUSH_TREE.z - 2.7, maxZ: HUSH_TREE.z + 2.7 },
  ...[BOOK_PRESS, DESK, LEAF_PRESS].map((h) => ({ minX: h.x - h.w / 2 + 0.2, maxX: h.x + h.w / 2 - 0.2, minY: -0.5, maxY: 1.9, minZ: h.z - h.d / 2 + 0.2, maxZ: h.z + h.d / 2 - 0.2 })),
  { minX: INK_BOTTLE.x - 3.2, maxX: INK_BOTTLE.x + 3.2, minY: -0.5, maxY: 5.6, minZ: INK_BOTTLE.z - 3.0, maxZ: INK_BOTTLE.z + 3.0 },
  ...[-1, 1].map((s) => ({ minX: LEANING_GATE.x + s * (LEANING_GATE.half + 0.4) - 0.5, maxX: LEANING_GATE.x + s * (LEANING_GATE.half + 0.4) + 0.5, minY: -0.5, maxY: 3.0, minZ: LEANING_GATE.z - LEANING_GATE.long / 2, maxZ: LEANING_GATE.z + LEANING_GATE.long / 2 })),
  // the shell on Starfall Plateau, the eggs of Stillhere, the jaw on end, the hips and the skull
  { minX: DOOR_SHELL.x - 1.6, maxX: DOOR_SHELL.x + 1.9, minY: -0.5, maxY: 5.2, minZ: DOOR_SHELL.z - 1.7, maxZ: DOOR_SHELL.z + 1.4 },
  ...EGG_HOUSES.map((h) => ({ minX: h.x - h.w / 2 + 0.6, maxX: h.x + h.w / 2 - 0.6, minY: -0.5, maxY: h.h * 0.75, minZ: h.z - h.d / 2 + 0.6, maxZ: h.z + h.d / 2 - 0.6 })),
  { minX: BIG_EGG.x - 2.3, maxX: BIG_EGG.x + 2.3, minY: -0.5, maxY: 6.8, minZ: BIG_EGG.z - 2.3, maxZ: BIG_EGG.z + 2.3 },
  ...[-1, 1].flatMap((s) => [
    { minX: TOOTHGATE.x + s * (TOOTHGATE.half + 0.7) - 0.6, maxX: TOOTHGATE.x + s * (TOOTHGATE.half + 0.7) + 0.6, minY: -0.5, maxY: 7, minZ: TOOTHGATE.z - 0.6, maxZ: TOOTHGATE.z + 0.6 },
    { minX: SKELETON.x + s * 5.6 - 0.6, maxX: SKELETON.x + s * 5.6 + 0.6, minY: -0.5, maxY: 6, minZ: SKELETON.hips - 1.0, maxZ: SKELETON.hips + 0.8 },
    { minX: SKELETON.x + s * 4.8 - 0.7, maxX: SKELETON.x + s * 4.8 + 0.7, minY: -0.5, maxY: 5.4, minZ: SKELETON.jaws, maxZ: SKELETON.skull },
  ]),
  // the stump in Willowbrook and the hollow root on the other side of its door, the acorns of Acornwick, the cacti of the Warm Hollow and the stem in the crown
  { minX: DOOR_STUMP.x - 1.2, maxX: DOOR_STUMP.x + 1.4, minY: -0.5, maxY: 2.6, minZ: DOOR_STUMP.z - 1.3, maxZ: DOOR_STUMP.z + 1.3 },
  { minX: DOOR_HOME.x - 2.0, maxX: DOOR_HOME.x + 2.0, minY: -0.5, maxY: 3.7, minZ: DOOR_HOME.z - 0.7, maxZ: DOOR_HOME.z + 6.4 },
  ...ACORN_HOUSES.map((h) => ({ minX: h.x - h.w / 2 + 0.6, maxX: h.x + h.w / 2 - 0.6, minY: -0.5, maxY: h.h * 0.8, minZ: h.z - h.d / 2 + 0.6, maxZ: h.z + h.d / 2 - 0.6 })),
  ...HOLLOW_CACTI.map(([x, z, h]) => ({ minX: x - 0.5, maxX: x + 0.5, minY: -0.5, maxY: h * 0.8, minZ: z - 0.5, maxZ: z + 0.5 })),
  { minX: STEM.x - STEM.r * 0.85, maxX: STEM.x + STEM.r * 0.85, minY: -0.5, maxY: 30, minZ: STEM.z - STEM.r * 0.85, maxZ: STEM.z + STEM.r * 0.85 },
  // the twigs as thick as trees up there, and the three crowns on the rim of the nest
  ...CROWN_TWIGS.map(([x, z, h]) => ({ minX: x - 0.55, maxX: x + 0.55, minY: -0.5, maxY: h * 0.55, minZ: z - 0.55, maxZ: z + 0.55 })),
  { minX: TOP_NEST.x - 8.0, maxX: TOP_NEST.x + 8.0, minY: 1, maxY: 5.6, minZ: TOP_NEST.z - 22.5, maxZ: TOP_NEST.z - 16.9 },
  // the molehill in Willowbrook, the burrows of Diggleby and the stems of the great mushrooms
  { minX: MOLEHILL.x - 4.6, maxX: MOLEHILL.x - 0.4, minY: -0.5, maxY: 3.0, minZ: MOLEHILL.z - 2.9, maxZ: MOLEHILL.z + 2.9 },
  ...HOLLOW_HOUSES.map((h) => ({ minX: h.x - h.w / 2 + 0.6, maxX: h.x + h.w / 2 - 0.6, minY: -0.5, maxY: h.h - 0.9, minZ: h.z - h.d / 2 + 0.8, maxZ: h.z + h.d / 2 - 0.8 })),
  ...[OLD_UMBRELLA, ...GIANTS, ...RING_CAPS].map((g) => { const puff = 'kind' in g && g.kind === 'puff', q = g.r * (puff ? 0.85 : 0.75); return { minX: g.x - q, maxX: g.x + q, minY: -0.5, maxY: g.h * (puff ? 0.9 : 0.72), minZ: g.z - q, maxZ: g.z + q }; }),
  // Stonecrest Hall rocky canyon cliff walls
  { minX: -24, maxX: -15.4, minY: 0, maxY: 11, minZ: -106, maxZ: -67.5 },
  { minX: 15.4, maxX: 24, minY: 0, maxY: 11, minZ: -106, maxZ: -67.5 },
  { minX: -24, maxX: 24, minY: 0, maxY: 12, minZ: -110, maxZ: -100.2 },
];

/** Exact ray-segment vs 3D AABB slab test; returns entry t in [0, 1] or null if no hit. */
function segmentIntersectsBox(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  box: Box3Bounds
): number | null {
  let tMin = 0;
  let tMax = 1;

  // X slab
  if (Math.abs(dx) < 1e-6) {
    if (ox < box.minX || ox > box.maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (box.minX - ox) * inv;
    let t2 = (box.maxX - ox) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  // Y slab
  if (Math.abs(dy) < 1e-6) {
    if (oy < box.minY || oy > box.maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (box.minY - oy) * inv;
    let t2 = (box.maxY - oy) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  // Z slab
  if (Math.abs(dz) < 1e-6) {
    if (oz < box.minZ || oz > box.maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (box.minZ - oz) * inv;
    let t2 = (box.maxZ - oz) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin;
}

/**
 * Pulls the third-person or orbit camera smoothly forward along the hero-to-camera ray
 * whenever it would intersect a building or canyon cliff, and clamps safely above ground.
 */
export function clampCameraPosition(
  originX: number,
  originY: number,
  originZ: number,
  desiredX: number,
  desiredY: number,
  desiredZ: number,
  minGroundClearance: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const dx = desiredX - originX;
  const dy = desiredY - originY;
  const dz = desiredZ - originZ;
  const fullLen = Math.hypot(dx, dy, dz);

  let bestT = 1.0;
  if (fullLen > 0.01) {
    for (const box of CAMERA_OBSTACLE_BOXES) {
      const hitT = segmentIntersectsBox(originX, originY, originZ, dx, dy, dz, box);
      if (hitT !== null && hitT > 0.04 && hitT < bestT) {
        bestT = hitT;
      }
    }
    // Desert, isles, jungle, vale and volcano: dunes, canyon, cave and temple walls have no boxes, so the line of sight is walked along their real shape
    const isles = isInIsles(originX);
    const jungle = isInJungle(originZ);
    const vale = isInVale(originZ);
    const volcano = isInVolcano(originZ);
    const hollow = isInHollow(originZ);
    const castles = isInCastles(originZ);
    const park = isInPark(originZ);
    const library = isInLibrary(originZ);
    const dale = isInDale(originZ);
    const tree = isInTree(originZ);
    if (isles || jungle || vale || volcano || hollow || castles || park || library || dale || tree || isInDesert(originX)) {
      const steps = Math.ceil(fullLen / 0.45);
      for (let i = 2; i <= steps; i++) {
        const t = i / steps;
        if (t > bestT) break;
        const px = originX + dx * t, py = originY + dy * t, pz = originZ + dz * t;
        if ((isles ? islesHeight(px, pz) : jungle ? jungleHeight(px, pz) : vale ? valeHeight(px, pz) : volcano ? volcanoHeight(px, pz) : hollow ? hollowHeight(px, pz) : castles ? castlesHeight(px, pz) : park ? parkHeight(px, pz) : library ? Math.max(libraryHeight(px, pz), libraryWall(px, pz)) : dale ? daleHeight(px, pz) : tree ? treeHeight(px, pz) : desertHeight(px, pz)) + 0.35 > py || (isles && caveRoof(px, pz) - 0.5 < py) || (hollow && hollowRoof(px, pz) - 0.5 < py) || (castles && castlesRoof(px, pz) - 0.35 < py) || (park && parkRoof(px, pz) - 0.35 < py) || (library && libraryRoof(px, pz) - 0.4 < py) || (dale && daleRoof(px, pz) - 0.4 < py) || (tree && treeRoof(px, pz) - 0.4 < py)) {
          bestT = Math.min(t, 0.9999); // also when only the very end of the line is inside: the camera itself
          break;
        }
      }
    }
    // Pull slightly ahead of the hit surface while respecting a safe minimum hero clearance
    if (bestT < 1.0) {
      const pullBackT = Math.min(0.35 / fullLen, bestT * 0.4);
      const minT = Math.min(1.0, 1.45 / fullLen);
      bestT = Math.max(minT, bestT - pullBackT);
    }
  }

  const finalX = originX + dx * bestT;
  const finalZ = originZ + dz * bestT;
  const minY = getGroundHeight(finalX, finalZ) + minGroundClearance;
  const finalY = Math.max(minY, originY + dy * bestT);

  out.set(finalX, finalY, finalZ);
  return out;
}
