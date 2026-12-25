import * as THREE from 'three';
import type { N8AOPass } from 'n8ao';

/**
 * The contact shadows must not be drawn over what is see-through (name marks, water, glows, smoke). The shadow
 * library learns where those things are by drawing them twice more on two extra pictures as large as the screen,
 * each with a copy of the whole depth. The picture itself has room for the answer: its alpha says how much contact
 * shadow a pixel takes (solid things write 1, grass and fur little), and nothing ever looks through it. So a
 * see-through thing, while it lays its colour over the picture, also takes its own share off that alpha.
 */
export function markSeeThrough(renderer: THREE.WebGLRenderer, pass: N8AOPass): void {
  // the library neither looks for see-through things in the whole valley every picture nor keeps pictures for them
  pass.autoDetectTransparency = false;
  pass.configuration.transparencyAware = false;

  const gl = renderer.getContext();
  const one = gl.blendFunc.bind(gl), two = gl.blendFuncSeparate.bind(gl);
  /** What three asked for last (colour from, colour to, alpha from, alpha to). */
  const asked = [gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA] as [number, number, number, number];
  let marking = false;
  const lay = (): void => {
    if (!marking) two(...asked);
    // light that is simply added (halos of lamps, fires) says nothing in its own alpha: its dark corners would count too
    else two(asked[0], asked[1], gl.ZERO, asked[0] === gl.ONE && asked[1] === gl.ONE ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
  };
  gl.blendFunc = (from, to) => {
    asked[0] = asked[2] = from;
    asked[1] = asked[3] = to;
    if (marking) lay();
    else one(from, to);
  };
  gl.blendFuncSeparate = (...all) => {
    asked.splice(0, 4, ...all);
    lay();
  };

  const draw = renderer.renderBufferDirect;
  renderer.renderBufferDirect = function (this: THREE.WebGLRenderer, camera, scene, geometry, material, object, group) {
    // a heap of copies with none in view: three would still choose the program and hand over every value, and then draw nothing
    if ((object as THREE.InstancedMesh).isInstancedMesh && (object as THREE.InstancedMesh).count === 0) return;
    if ((geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry && (geometry as THREE.InstancedBufferGeometry).instanceCount === 0) return;
    // things that also hide what is behind them count as solid
    const want = material.transparent && !material.depthWrite && !object.userData.treatAsOpaque && renderer.getRenderTarget() === pass.beautyRenderTarget;
    if (want !== marking) {
      marking = want;
      lay();
    }
    draw.call(this, camera, scene, geometry, material, object, group);
  };
}
