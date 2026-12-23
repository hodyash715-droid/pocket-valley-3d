import * as THREE from 'three';

/**
 * Realistic picture (computers only): a woven runner of dyed wool, red with a gold border, a row of
 * diamonds down the middle and fringes at both ends. Lies flat, `w` metres along x and `d` along z.
 */
export function wovenRug(w: number, d: number): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, transparent: false, alphaTest: 0.5 });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRug;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRug = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vRug;
        vec3 rugNormal;
        float rugHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float rugNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rugHash(i), rugHash(i + vec2(1.0, 0.0)), f.x), mix(rugHash(i + vec2(0.0, 1.0)), rugHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `
        {
          const vec2 half_ = vec2(${(w / 2).toFixed(3)}, ${(d / 2).toFixed(3)});
          const float FRINGE = 0.16, KNOT = 0.016;
          vec2 p = vRug + (vec2(rugNoise(vRug * 2.1), rugNoise(vRug * 2.1 + 9.0)) - 0.5) * 0.02; // hand-made edges
          float px = max(length(dFdx(vRug)), length(dFdy(vRug)));
          // the picture is made of knots, so its lines step from knot to knot
          vec2 cell = floor(p / KNOT), q = mix((cell + 0.5) * KNOT, p, smoothstep(0.4, 1.2, px / KNOT));
          float side = half_.x - abs(q.x), end = half_.y - FRINGE - abs(q.y), rim = min(side, end), soft = px * 0.8 + 0.001;
          vec3 red = vec3(0.235, 0.022, 0.018), deep = vec3(0.045, 0.012, 0.022), gold = vec3(0.50, 0.29, 0.065), cream = vec3(0.56, 0.46, 0.30);
          #define BAND(a, b, x) (smoothstep(a - soft, a + soft, x) - smoothstep(b - soft, b + soft, x))
          vec3 c = red;
          // field: diamonds down the middle, small stars between them
          vec2 m = vec2(q.x, mod(q.y + 0.45, 0.9) - 0.45);
          float dia = abs(m.x) * 0.75 + abs(m.y);
          c = mix(c, deep, 1.0 - smoothstep(0.36 - soft, 0.36 + soft, dia));
          c = mix(c, gold, BAND(0.33, 0.36, dia) + BAND(0.17, 0.19, dia));
          c = mix(c, red * 1.35, 1.0 - smoothstep(0.17 - soft, 0.17 + soft, dia));
          c = mix(c, cream, 1.0 - smoothstep(0.055 - soft, 0.055 + soft, dia));
          vec2 st = abs(vec2(mod(q.x, 0.45) - 0.225, mod(q.y, 0.45) - 0.225));
          c = mix(c, gold * 0.8, (1.0 - smoothstep(0.03, 0.03 + soft, st.x + st.y)) * step(0.52, abs(q.x) * 0.75 + abs(m.y)) * step(0.36, rim));
          // border: gold lines round a dark band with a running zigzag
          float along = side < end ? q.y : q.x, zig = abs(mod(along, 0.16) - 0.08) * 1.6 + 0.10;
          c = mix(c, deep, 1.0 - smoothstep(0.31 - soft, 0.31 + soft, rim));
          c = mix(c, gold, BAND(0.285, 0.31, rim) + BAND(0.055, 0.085, rim));
          c = mix(c, cream * 0.9, BAND(zig, zig + 0.032, rim) * step(0.085, rim) * step(rim, 0.285));
          c = mix(c, red * 0.8, 1.0 - smoothstep(0.055 - soft, 0.055 + soft, rim));
          // threads: every knot has its own tone and stands a little proud
          float close = 1.0 - smoothstep(0.35, 1.0, px / KNOT);
          c *= 0.90 + 0.22 * mix(0.5, rugHash(cell), close) ;
          vec2 k = fract(p / KNOT) - 0.5;
          float over = step(0.5, fract((cell.x + cell.y) * 0.5));
          c *= mix(1.0, 0.62 + 0.55 * (1.0 - dot(k, k) * 1.9), close);
          rugNormal = normalize(vec3(mix(k.x * 0.7, k.x * 1.3, over) * close, 1.0, mix(k.y * 1.3, k.y * 0.7, over) * close));
          // feet have worn a paler path up the middle, dust lies along the edges
          float worn = rugNoise(p * 3.0) * 0.6 + rugNoise(p * 9.0) * 0.4;
          c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.35, 1.15, 0.95) + 0.018, (1.0 - smoothstep(0.2, 1.1, abs(p.x))) * 0.34 * worn + 0.10 * worn);
          // folds that never quite lie down
          rugNormal.xz += vec2(rugNoise(p * vec2(1.2, 2.4) + 3.0) - 0.5, rugNoise(p * vec2(1.2, 2.4) + 17.0) - 0.5) * 0.22;
          // fringe: knotted cords with gaps between them
          float tail = abs(p.y) - (half_.y - FRINGE);
          if (tail > 0.0) {
            float cord = p.x / 0.034 + (rugNoise(vec2(p.x * 14.0, p.y * 5.0)) - 0.5) * tail * 9.0, id = floor(cord), f = abs(fract(cord) - 0.5);
            float width = tail < 0.035 ? 0.47 : 0.30 + 0.10 * sin(tail * 60.0);
            diffuseColor.a = tail < FRINGE - 0.05 * rugHash(vec2(id, 3.0)) ? 1.0 - smoothstep(width - 0.02, width + px * 12.0, f) : 0.0;
            c = cream * (0.55 + 0.35 * rugHash(vec2(id, 1.0))) * (1.0 - f * 0.7);
            rugNormal = normalize(vec3((fract(cord) - 0.5) * 1.6, 1.0, 0.0));
          }
          diffuseColor.rgb = c;
        }`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mat3(viewMatrix) * rugNormal);');
  };
  mat.customProgramCacheKey = () => `pv-rug-${w}-${d}`;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 1, 1).rotateX(-Math.PI / 2), mat);
  mesh.name = 'WovenRug';
  mesh.receiveShadow = true;
  return mesh;
}
