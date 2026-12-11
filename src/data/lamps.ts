/*
 * Where the street lamps stand. Plain data, so both the collision map and the lamp models can read it.
 */

/** [x, z] of every lamp post. Kept clear of paths, doors and people; see tests. */
export const LAMP_POSTS: readonly [number, number][] = [
  // Willowbrook
  [-16.4, 8.2], [16.4, 8.2], [-4.2, 11.4], [3.4, 3.4],
  // Meadow Trail
  [2.9, -22.5], [-5.0, -30.0],
  // Crossroads approach and forest gate
  [-20.6, -54.0], [19.8, -58.4],
  // Lakeshore Trail
  [31.5, -59.4], [40.0, -52.8], [51.8, -52.8],
  // Tidewater Town
  [72.2, -50.2], [73.6, -63.0], [89.8, -63.0], [79.0, -70.6], [85.0, -70.6], [77.2, -44.6],
  // Ember Pass
  [79.2, -80.4], [84.8, -88.6],
  // Starfall Plateau and Crown Arena
  [61.0, -133.0], [54.0, -128.2], [46.4, -124.4], [58.9, -124.4],
];

/** Half-width of the square a lamp post blocks. */
export const LAMP_POST_HALF = 0.16;
