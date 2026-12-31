import * as THREE from 'three';
import { createBarkMaterial } from './bark';

/**
 * The bark of the tree as it looks on something as large as the trunk: a little more honey in it, and some of the
 * light that comes back from the sunny ground.
 */
export function warmBark(fine: boolean, kind: 'bark' | 'vault' = 'bark'): THREE.MeshStandardMaterial {
  const mat = createBarkMaterial(fine), first = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    first.call(mat, shader, renderer);
    let f = shader.fragmentShader;
    // from far away the seams are thinner than a pixel: wider and fainter there, or they turn into dotted lines
    f = f.replace('float seam = smoothstep(0.0, 0.16, abs(s2 - 0.5)) * smoothstep(0.0, 0.07, abs(s1 - 0.52));',
      'float w2 = max(0.16, wide * 5.0), w1 = max(0.07, wide * 2.2); float seam = mix(1.0, smoothstep(0.0, w2, abs(s2 - 0.5)), sqrt(0.16 / w2)) * mix(1.0, smoothstep(0.0, w1, abs(s1 - 0.52)), sqrt(0.07 / w1));');
    f = f.replace('#include <alphamap_fragment>', kind === 'bark'
      ? '{ vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.33)); diffuseColor.rgb = c * mix(vec3(0.92, 0.74, 0.50), vec3(1.02, 0.83, 0.54), smoothstep(0.05, 0.40, l)); }\n#include <alphamap_fragment>'
      // light wood, as inside a hollow tree: the same fibres, paler and softer
      : `{ float l = dot(diffuseColor.rgb, vec3(0.33)); diffuseColor.rgb = mix(${fine ? 'vec3(0.560, 0.300, 0.110), vec3(0.800, 0.500, 0.215)' : 'vec3(0.620, 0.310, 0.165), vec3(0.880, 0.520, 0.310)'}, smoothstep(0.04, 0.46, l)); }\n#include <alphamap_fragment>`);
    f = f.replace('#include <emissivemap_fragment>', `
      #if NUM_DIR_LIGHTS > 0
        totalEmissiveRadiance += diffuseColor.rgb * directionalLights[0].color * vec3(1.0, 0.74, 0.44) * vBark.z * ${kind === 'bark' ? '(0.030 + 0.085 * max(0.0, -normalize(vBarkN).y))' : '0.19'};
      #endif
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.018, 0.024, 0.040); // at night it is not quite black against the sky`);
    shader.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `${key}-${kind}`;
  return mat;
}
