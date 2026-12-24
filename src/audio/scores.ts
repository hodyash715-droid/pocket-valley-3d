/**
 * GENERATED (tools: music/publish.py). The orchestra's pieces: where the tune begins (`first`), how long one round of it
 * is, and the loop, `body` seconds from `start` on. `level` brings a piece to where the old music stood. Seconds.
 */
export interface Score { first: number; round: number; start: number; body: number; level: number }

export const SCORES: Record<string, Score> = {
  title: { first: 3.8700, round: 15.0000, start: 8.470000, body: 45.000000, level: 1.34 },
  town: { first: 0.1200, round: 20.8696, start: 4.720000, body: 83.478254, level: 1.25 },
  townnight: { first: 0.1200, round: 26.6667, start: 4.720000, body: 80.000000, level: 1.33 },
  route: { first: 0.1200, round: 15.2381, start: 4.720000, body: 60.952381, level: 1.13 },
  routenight: { first: 0.1200, round: 20.0000, start: 4.720000, body: 60.000000, level: 1.2 },
  wild: { first: 3.3200, round: 12.8000, start: 7.920000, body: 51.200000, level: 1.36 },
  trainer: { first: 3.1580, round: 12.1519, start: 7.757982, body: 48.607596, level: 1.39 },
  victory: { first: 3.5983, round: 6.9565, start: 8.198254, body: 27.826077, level: 1.56 },
  evolution: { first: 0.1200, round: 8.0000, start: 4.720000, body: 16.000000, level: 1.17 },
  catch: { first: 0, round: 0, start: 0, body: 0, level: 1.07 },
  level: { first: 0, round: 0, start: 0, body: 0, level: 1 },
  heal: { first: 0, round: 0, start: 0, body: 0, level: 0.97 },
  crest: { first: 0, round: 0, start: 0, body: 0, level: 1.22 },
};
