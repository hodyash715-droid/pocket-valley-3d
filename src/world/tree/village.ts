/**
 * Things the squirrels made. Every one stands at 0,0,0 and looks to +z (a house: its door looks to +z; from there it is
 * `house.d` wide and `house.w` deep). wingStand reaches along z, as WING_STAND is measured, so it needs no turn.
 *
 * Small things for whoever builds the ground (a few hundred triangles each, nothing one can walk into is wider than a post):
 *   notHereSign(b)      "it is not here": a board with a crossed-out nut; beside dug holes and wherever a flag would do
 *   twigFence(b, long)  a knee-high fence of woven twigs along x; round flower beds, along paths, 1.5 to 5 m at a time
 *   letterBox(b)        a hazelnut on a twig; beside the doors of the houses, its slot to the path
 *   laundry(b, long)    washing between two twigs along x, 2 to 5 m; behind the houses of the elder and the healer
 *   sleepBasket(b)      a basket to sleep in, its low side to +z; beside a house, 1.1 m across
 *   toadstool(b, h, colour)  one toadstool, 0.12 to 0.9 m high; in groups of three
 *   nut(b, kind, s, tip)     one nut lying about, 'acorn' | 'hazel' | 'walnut' | 'chestnut', s = radius, its middle at the origin
 *   bloom(b, p, n, s, kind)  one flower of a cactus at p looking along n; on the sand of the hollow as fallen blossoms
 */
export { acornHouse } from './villageHouses';
export { acornLamp, doorHome, doorStump, dugHole, greatMap, laundry, letterBox, logBench, notHereSign, nutHeap, sleepBasket, twigFence, wingStand } from './villageThings';
export { bloom, bloomCactus, hatStand, sunTowel } from './villageHollow';
export { nut } from './villageBits';
export { toadstool } from './villageKit';
