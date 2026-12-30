import * as THREE from 'three';
import { BIG_WHEEL, CAROUSEL } from '../../data/park';
import { onTrack, RIDE_TIME, trainAt } from './coaster';

/** The rides somebody can sit in. */
export type RideKind = 'coaster' | 'wheel' | 'carousel';

const TAU = Math.PI * 2;
/** Metres from the middle of one coaster car to the next, and how many there are. */
export const COUPLED = 2.24;
export const CARS = 4;
/** Where the cabins hang and the horses stand after `t` seconds. */
export const wheelTurn = (t: number): number => -t * 0.075;
export const carouselTurn = (t: number): number => t * 0.36;
export const horseLift = (t: number, k: number): number => 0.50 + 0.20 * Math.sin(t * 1.45 + (k / 3) * TAU);

/** The train waits for whoever gets in: its clock may be moved, but only while nobody can see it. */
let trainLate = 0;
export const trainClock = (t: number): number => trainAt(t + trainLate);

interface Seat { kind: RideKind; from: number; place: number }
let seat: Seat | null = null;
const eye = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(), basis = new THREE.Matrix4(), turnTo = new THREE.Quaternion();
const smooth = (a: number, b: number, x: number): number => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Somebody sits down at second `t`. Gives how long the ride takes. */
export function sitDown(kind: RideKind, t: number): number {
  let place = 0;
  if (kind === 'coaster') {
    // two seconds more in the station, then once round
    trainLate = (((7 - t) % RIDE_TIME) + RIDE_TIME) % RIDE_TIME;
  } else if (kind === 'wheel') {
    // the cabin that is down just now
    const step = TAU / BIG_WHEEL.cars, q = Math.PI + wheelTurn(t);
    place = Math.round(q / step) * step;
  } else place = Math.PI / 6 * Math.round((-0.9 - carouselTurn(t)) / (Math.PI / 6));
  seat = { kind, from: t, place };
  return kind === 'coaster' ? RIDE_TIME - 6.4 : kind === 'wheel' ? TAU / 0.075 : 38;
}
export function standUp(): void { seat = null; }

/** Puts the camera where the head is. False when nobody rides. */
export function lookFromSeat(camera: THREE.PerspectiveCamera, t: number): boolean {
  if (!seat) return false;
  const gone = t - seat.from;
  if (seat.kind === 'coaster') {
    const s0 = trainClock(t) + 1.5 * COUPLED;
    let s = onTrack(s0);
    up.set(...s.u); eye.set(s.x + s.u[0] * 1.62 - s.f[0] * 0.28, s.y + s.u[1] * 1.62 - s.f[1] * 0.28, s.z + s.u[2] * 1.62 - s.f[2] * 0.28);
    s = onTrack(s0 + 5.5);
    to.set(s.x + s.u[0] * 1.15, s.y + s.u[1] * 1.15, s.z + s.u[2] * 1.15);
  } else if (seat.kind === 'wheel') {
    const w = BIG_WHEEL, q = seat.place - wheelTurn(t), k = (gone * 0.075) / TAU;
    eye.set(w.x + Math.sin(q) * w.r, w.y + Math.cos(q) * w.r - 0.78, w.z);
    // first the meadow and the coaster, over the top the whole Midway, and down with the town in front
    const yaw = 0.35 - 0.45 * smooth(0, 0.25, k) + (Math.PI + 0.25) * smooth(0.34, 0.70, k);
    to.set(eye.x - Math.sin(yaw) * 10, eye.y - 0.6 - 2.6 * smooth(0.1, 0.4, k) * (1 - smooth(0.72, 0.95, k)), eye.z - Math.cos(yaw) * 10);
    up.set(0.02 * Math.sin(t * 0.9), 1, 0);
  } else {
    const a = seat.place + carouselTurn(t), i = Math.round((seat.place / (Math.PI / 6)) % 3 + 3) % 3, y = 0.42 + horseLift(t, i) + 1.62;
    eye.set(CAROUSEL.x + Math.sin(a) * 4.75, y, CAROUSEL.z + Math.cos(a) * 4.75);
    const f = a + Math.PI / 2 - 0.35;
    to.set(eye.x + Math.sin(f) * 8, y - 0.9, eye.z + Math.cos(f) * 8);
    up.set(0, 1, 0);
  }
  camera.position.copy(eye);
  turnTo.setFromRotationMatrix(basis.lookAt(eye, to, up));
  camera.quaternion.copy(turnTo);
  camera.updateMatrixWorld();
  return true;
}
