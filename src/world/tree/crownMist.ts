import * as THREE from 'three';
import { C, fbm, MIST, noise, smooth, X } from './land';

/**
 * What lies far below and far away: the morning mist, one soft floor that swells very slowly, all the way to the
 * horizon, and small blue hills that stand out of it. A floor, not fog: nothing of it is in the air, nothing is drawn
 * twice. (Its folds are those of the sea of clouds round Loftwhistle, larger and warmer.)
 */

export const mistTime = { value: 0 };

const HEAPS = /* glsl */ `
uniform float uMist;
float mtHash(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
vec3 mtNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = mtHash(i), b = mtHash(i + vec2(1.0, 0.0)), c = mtHash(i + vec2(0.0, 1.0)), d = mtHash(i + vec2(1.0, 1.0));
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}
vec3 mtHeap(vec2 q, float high) { vec3 n = mtNoise(q); float t = n.x * 2.0 - 1.0, s = sqrt(t * t + 0.03); return vec3(s * high, (t / s) * 2.0 * n.yz * high); }
vec3 mtSea(vec2 w, int octaves) {
  float t = uMist;
  vec3 n = mtNoise(w * 0.0065 + 9.0 + t * 0.0006), h = vec3((n.x - 0.5) * 9.0, n.yz * 9.0 * 0.0065), k;
  k = mtHeap(w * 0.021 + vec2(t * 0.0030, t * 0.0011), 5.5); h += vec3(k.x, k.yz * 0.021);
  k = mtHeap(w * 0.055 + vec2(t * 0.0050, -t * 0.0024) + 3.7, 2.0); h += vec3(k.x, k.yz * 0.055);
  if (octaves > 3) { k = mtHeap(w * 0.14 + vec2(t * 0.0090, t * 0.0050) + 8.1, 0.7); h += vec3(k.x, k.yz * 0.14); }
  if (octaves > 4) { k = mtHeap(w * 0.36 + vec2(-t * 0.0120, t * 0.0100) + 1.9, 0.22); h += vec3(k.x, k.yz * 0.36); }
  return h;
}`;

/** Far things fade into the colour of the sky at the horizon, whatever the weather's own fog does. */
const FADE = (from: number, to: number, most: number): string => `#ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, max(${most.toFixed(2)} * smoothstep(${from.toFixed(1)}, ${to.toFixed(1)}, vFogDepth), 0.0));
#endif`;

/** The simple pictures: by day the mist stays pale to its end; at night it goes dark and melts into the sky much sooner, or it lies there like sheets of ice. */
const SIMPLE_FADE = (end: number): string => `#ifdef USE_FOG
  float mtNight = 1.0 - smoothstep(0.03, 0.30, dot(fogColor, vec3(0.3, 0.6, 0.1)));
  gl_FragColor.rgb = mix(gl_FragColor.rgb * mix(1.0, 0.42, mtNight), fogColor, mix(0.55, 1.0, mtNight) * smoothstep(${end.toFixed(1)} * mix(0.62, 0.22, mtNight), ${end.toFixed(1)} * mix(1.02, 0.92, mtNight), vFogDepth));
#endif`;

export function createMist(fine: boolean, phone: boolean): { group: THREE.Group; dispose(): void } {
  const group = new THREE.Group(), end = fine ? 660 : phone ? 200 : 225, from = 0, rings = fine ? 60 : phone ? 24 : 34, turns = fine ? 144 : phone ? 56 : 90;
  group.name = 'CrownMist';
  // where the picture ends sooner the mist rises softly towards its end, or one would see where it stops
  const level = (r: number): number => (fine ? MIST : MIST + (-5 - MIST) * Math.min(1, Math.max(0, (r - 88) / (end - 88))) ** 1.35);
  const pos = new Float32Array((rings + 1) * (turns + 1) * 3), idx: number[] = [], mid = C - 14;
  for (let i = 0, k = 0; i <= rings; i++) for (let j = 0; j <= turns; j++, k++) {
    const r = from + (end - from) * (i / rings) ** 1.6, a = (j / turns) * Math.PI * 2;
    pos.set([X + Math.sin(a) * r, level(r), mid + Math.cos(a) * r], k * 3);
    if (i < rings && j < turns) { const b = k + turns + 1; idx.push(k, b, k + 1, k + 1, b, b + 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(X, MIST, mid), end + 20);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMist = mistTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSea; varying vec2 vFold;\n${HEAPS}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal; { vec3 h = mtSea(position.xz, 4); objectNormal = normalize(vec3(-h.y, 1.0, -h.z)); }')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 h = mtSea(position.xz, 3); transformed.y += h.x - 3.0; vSea = vec3(position.x, h.x, position.z); vFold = h.yz; }');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSea; varying vec2 vFold;\n${fine ? HEAPS : ''}`)
      .replace('#include <map_fragment>', `
        float mtHigh = vSea.y;
        ${fine ? 'float mtPx = length(fwidth(vSea.xz)); vec3 mtH = mtSea(vSea.xz, mtPx > 3.0 ? 3 : mtPx > 0.8 ? 4 : 5); mtHigh = mtH.x;' : ''}
        float mtOpen = smoothstep(-2.5, 7.0, mtHigh);
        diffuseColor.rgb = mix(${fine ? 'vec3(0.54, 0.56, 0.70), vec3(0.97, 0.87, 0.74)' : 'vec3(0.42, 0.48, 0.70), vec3(1.0, 0.92, 0.80)'}, mtOpen);`)
      .replace('#include <fog_fragment>', fine ? FADE(end * 0.30, end * 0.93, 1) : SIMPLE_FADE(end));
    if (fine) shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-mtH.y, 1.0, -mtH.z)), 0.0)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(0.70, 1.15, mtOpen); reflectedLight.indirectSpecular *= 0.0; reflectedLight.directSpecular *= 0.0;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  mat.customProgramCacheKey = () => `pv-crown-mist-${fine ? 1 : phone ? 2 : 0}`;
  const sea = new THREE.Mesh(geo, mat);
  sea.name = 'CrownMist';
  sea.renderOrder = 2;
  group.add(sea);

  // hills: rows of them, one behind the other, each paler than the one before
  const hills: number[] = [], air: number[] = [], hi: number[] = [], rows = fine ? [[380, 14, 0.2], [480, 23, 0.48], [600, 36, 0.76]] : [[end * 0.80, 20, 0.15], [end * 0.97, 24, 0.55]], parts = fine ? 260 : phone ? 132 : 170, ups = fine ? 3 : 2;
  rows.forEach(([r, tall, pale], row) => {
    const foot = level(r) - 6;
    const first = hills.length / 3;
    for (let j = 0; j <= parts; j++) {
      const a = ((j % parts) / parts) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a), ridge = smooth(0.36, 0.74, fbm(sx * 5.2 + row * 9 + 30, sz * 5.2 + row * 5)), top = foot + tall * (0.16 + 1.25 * ridge) * (0.45 + 0.85 * noise(sx * 11 + row * 4, sz * 11 + 7)) + (fine ? tall * 0.10 * noise(sx * 40, sz * 40 + row) : 0) + 8 * ridge;
      for (let i = 0; i <= ups; i++) { const t = i / ups, near = r - (1 - t) * tall * 0.9; hills.push(X + sx * near, foot + (top - foot) * t ** 1.25, mid + sz * near); air.push(pale, t); if (i < ups && j < parts) { const k = first + j * (ups + 1) + i, b = k + ups + 1; hi.push(k, k + 1, b, b, k + 1, b + 1); } }
    }
  });
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(hills), 3));
  hg.setAttribute('aAir', new THREE.BufferAttribute(new Float32Array(air), 2));
  hg.setIndex(hi);
  hg.computeVertexNormals();
  hg.boundingSphere = new THREE.Sphere(new THREE.Vector3(X, MIST, mid), 700);
  const hm = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  hm.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aAir; varying vec2 vAir;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAir = aAir;');
    // so far away a hill is nothing but air: the colour of the horizon, a little bluer
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vAir;')
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        vec3 far_ = fogColor * mix(vec3(0.50, 0.64, 0.86), vec3(0.80, 0.88, 0.98), vAir.x);
        gl_FragColor.rgb = mix(far_, gl_FragColor.rgb * vec3(0.42, 0.56, 0.72), 0.22 * (1.0 - vAir.x));
        gl_FragColor.rgb = mix(fogColor * vec3(1.0, 0.99, 0.97), gl_FragColor.rgb, smoothstep(0.10, 0.95, vAir.y));
      #endif`);
    if (fine) shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.08;');
  };
  hm.customProgramCacheKey = () => `pv-crown-hills-${fine ? 1 : 0}`;
  const far = new THREE.Mesh(hg, hm);
  far.name = 'CrownHills';
  far.renderOrder = 2;
  group.add(far);
  return { group, dispose() { geo.dispose(); mat.dispose(); hg.dispose(); hm.dispose(); } };
}
