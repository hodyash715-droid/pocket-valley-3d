import * as THREE from 'three';
import type { NightLamp } from '../rendering/nightLight';
import { getQualityLevel, onQualityChange, REALISTIC, type QualityLevel } from '../rendering/quality';
import { seeded as craftSeed, TownBuilder } from './town/craft';
import { createSoftMaterial, createTownMaterial, townLight, townPhotosReady } from './town/surfaces';

/**
 * Where the regions beyond the valley (the desert, the sea isles) are put together: things made with the
 * town's tools, each in a detailed version for close by and a simple one for far away. Phones and the
 * classic look get the simple one only, in plain colours.
 */

/** What each surface of the town photos looks like from afar, for looks without photos. */
const TONES = [[0.40, 0.38, 0.34], [0.36, 0.34, 0.30], [0.72, 0.68, 0.60], [0.52, 0.24, 0.13], [0.22, 0.25, 0.30], [0.38, 0.25, 0.15], [0.32, 0.21, 0.13], [0.46, 0.44, 0.40]];

/** The town's vertices in plain colours. */
export function plainHard(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTownGlow = townLight.glow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aMat; attribute vec4 aTint; varying vec3 vPaint; varying vec3 vShine; uniform float uTownGlow;
        const vec3 tones[8] = vec3[8](${TONES.map((t) => `vec3(${t.join(', ')})`).join(', ')});`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          int layer = int(aMat.x + 0.5) - 8;
          vPaint = aTint.rgb * (layer >= 0 ? tones[layer] : vec3(1.0));
          vShine = vec3(0.0);
          if (layer == -2) { vPaint = vec3(0.05, 0.06, 0.07); vShine = vec3(1.0, 0.55, 0.18) * aTint.r * (0.03 + 0.97 * uTownGlow); }
          if (layer == -4) vShine = aTint.rgb * 1.6;
          if (layer == -5) vShine = aTint.rgb * vec3(1.0, 0.76, 0.46) * aMat.w / 250.0 * 1.15 * uTownGlow;
          if (layer == -3) vShine = mix(aTint.rgb * 0.3, vec3(1.0, 0.62, 0.26) * 2.2, uTownGlow);
          vPaint *= mix(0.72, 1.0, clamp(aTint.a * 0.8 + 0.2, 0.0, 1.0));
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaint; varying vec3 vShine;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vPaint;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vShine;');
  };
  mat.customProgramCacheKey = () => 'pv-desert-plain-2';
  return mat;
}

/** Cloth and leaves without the weave; they still move in the wind. */
export function plainSoft(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTownTime = townLight.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSway; attribute vec4 aTint; varying vec3 vPaint; uniform float uTownTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = aTint.rgb * (aSway.w > 0.5 ? 1.9 : 1.35);\ntransformed += normal * sin(uTownTime * 2.8 + aSway.z - aSway.y * 5.0) * aSway.x;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPaint;').replace('#include <map_fragment>', 'diffuseColor.rgb = vPaint;');
  };
  mat.customProgramCacheKey = () => 'pv-desert-soft-1';
  return mat;
}

const NEAR: Record<QualityLevel, number> = { ultra: 60, high: 40, medium: 26, low: 14 };

interface Site { near: THREE.Mesh[]; far: THREE.Mesh[]; at: THREE.Vector3; reach: number; end: number; /** Share of the usual distance up to which it is detailed. */ sharp: number; whole?: THREE.Object3D }

/** Raises things with the town's tools and swaps the detailed version for the simple one with distance. */
export class Yard {
  readonly group = new THREE.Group();
  readonly lights: THREE.Vector3[] = [];
  readonly windows: NightLamp[] = [];
  private readonly fine = REALISTIC && townPhotosReady();
  private readonly hard = this.fine ? createTownMaterial() : plainHard();
  private readonly soft = this.fine ? createSoftMaterial() : plainSoft();
  private readonly sites: Site[] = [];
  private seed = 1;
  private near = NEAR[getQualityLevel()];
  private readonly forget = onQualityChange((_, l) => { this.near = NEAR[l]; });

  constructor(private readonly name: string) {}

  /** Several things in one site; `end` = metres at which it is no longer drawn; `simple` = never looked at closely; `sharp` below 1: detailed only closer by than usual. */
  raise(list: readonly { x: number; y?: number; z: number; turn?: number; fn: (b: TownBuilder) => void }[], end = 1e9, detail: 'both' | 'simple' = 'both', sharp = 1): void {
    if (!list.length) return;
    const s = this.seed++;
    const make = (fine: boolean): [THREE.Mesh[], TownBuilder] => {
      const b = new TownBuilder(fine, craftSeed(s * 7 + 3), 0), out: THREE.Mesh[] = [];
      for (const { x, y = 0, z, turn = 0, fn } of list) b.moved(x, y, z, turn, () => fn(b));
      for (const [geo, mat] of [[b.solid(), this.hard], [b.soft(), this.soft]] as const) {
        if (!geo) continue;
        const m = new THREE.Mesh(geo, mat);
        m.name = this.name;
        m.castShadow = m.receiveShadow = true;
        this.group.add(m);
        out.push(m);
      }
      return [out, b];
    };
    const [far, simple] = make(false);
    const [near, b] = this.fine && detail === 'both' ? make(true) : [far, simple];
    this.lights.push(...b.lights);
    for (const { at, before, lit } of b.panes) {
      const fx = before.x - at.x, fz = before.z - at.z, long = Math.hypot(fx, fz) || 1;
      this.windows.push({ x: at.x, y: at.y, z: at.z, light: [lit * 7, lit * 3.9, lit * 1.5], reach: 7, facing: [fx / long, fz / long] });
    }
    const ball = new THREE.Sphere();
    far.forEach((m, i) => { const q = m.geometry.boundingSphere!; if (i === 0) ball.copy(q); else ball.union(q); });
    if (near !== far) for (const m of near) m.visible = false;
    this.sites.push({ near, far, at: ball.center, reach: ball.radius, end, sharp });
  }

  /**
   * Something that moves: made round its own origin, hung up at x, y, z, turned by the caller through the object that
   * comes back (call `updateMatrix` on it; it is not worth it while the object is out of sight).
   */
  loose(x: number, y: number, z: number, fn: (b: TownBuilder) => void, end = 1e9): THREE.Object3D {
    const s = this.seed++, whole = new THREE.Group();
    const make = (fine: boolean): THREE.Mesh[] => {
      const b = new TownBuilder(fine, craftSeed(s * 7 + 3), -y);
      fn(b);
      return ([[b.solid(), this.hard], [b.soft(), this.soft]] as const).flatMap(([geo, mat]) => {
        if (!geo) return [];
        const m = new THREE.Mesh(geo, mat);
        m.name = this.name;
        m.castShadow = m.receiveShadow = true;
        whole.add(m);
        return [m];
      });
    };
    const far = make(false), near = this.fine ? make(true) : far;
    if (near !== far) for (const m of near) m.visible = false;
    whole.position.set(x, y, z);
    whole.matrixAutoUpdate = false;
    whole.updateMatrix();
    this.group.add(whole);
    this.sites.push({ near, far, at: new THREE.Vector3(x, y, z), reach: far.reduce((r, m) => Math.max(r, m.geometry.boundingSphere!.radius), 0), end, sharp: 1, whole });
    return whole;
  }

  look(eye: THREE.Vector3): void {
    for (const s of this.sites) {
      const away = Math.max(0, eye.distanceTo(s.at) - s.reach), close = away < this.near * s.sharp, seen = away < s.end;
      if (s.whole) s.whole.visible = seen;
      for (const m of s.far) m.visible = seen && (!close || s.near === s.far);
      if (s.near !== s.far) for (const m of s.near) m.visible = seen && close;
    }
  }

  dispose(): void {
    this.forget();
    for (const s of this.sites) for (const m of [...s.near, ...s.far]) m.geometry.dispose();
    this.hard.dispose();
    this.soft.dispose();
  }
}
