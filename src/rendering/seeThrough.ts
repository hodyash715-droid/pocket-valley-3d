import * as THREE from 'three';
import type { N8AOPass } from 'n8ao';
import { lightsIn } from './worldPlaces';

/**
 * The contact shadows must not be drawn over what is see-through (name marks, water, glows, smoke), so the shadow
 * library draws those things twice more by themselves, only to learn where they are. To find them it goes through
 * every single thing in the valley six times a picture, and draws the sun's shadows anew both times. The picture
 * that has just been drawn already knows which see-through things are in view: only those are taken here, and
 * nothing else is touched. What comes out is the same.
 */

const BLACK = new THREE.Color(0, 0, 0);
const NOBODY: THREE.Object3D[] = [];
const oldColour = new THREE.Color();

/** True for a thing the library would draw in this round; `writes` = the round of those that hide what is behind them. */
function belongs(o: THREE.Object3D, writes: boolean): boolean {
  const m = (o as THREE.Mesh).material as THREE.Material | undefined;
  return !!m && !!m.transparent && m.depthWrite === writes && !o.userData.treatAsOpaque;
}

/** The library hides what does not belong, and with it all that hangs on it. */
function hiddenWithCarrier(o: THREE.Object3D, writes: boolean): boolean {
  for (let p = o.parent; p; p = p.parent) if ((p as THREE.Mesh).material && !belongs(p, writes)) return true;
  return false;
}

export function lightenSeeThrough(pass: N8AOPass): void {
  // said out loud, so the library stops looking for see-through things in the whole valley every picture
  pass.configuration.transparencyAware = true;
  const found: THREE.Object3D[] = [];
  const households: THREE.Object3D[][] = [];

  pass.renderTransparency = (renderer) => {
    const { scene, camera } = pass;
    const drawn = renderer.renderLists.get(scene, 0).transparent;
    const before = {
      background: scene.background,
      children: scene.children,
      places: scene.matrixWorldAutoUpdate,
      alpha: renderer.getClearAlpha(),
      depth: renderer.autoClearDepth,
      shadows: renderer.shadowMap.autoUpdate,
      shadowsDue: renderer.shadowMap.needsUpdate,
    };
    renderer.getClearColor(oldColour);
    const things = new Set<THREE.Object3D>();
    for (const item of drawn) things.add(item.object);
    const depthCopy = pass.depthCopyPass;
    depthCopy.material.uniforms.depthTexture.value = pass.beautyRenderTarget.depthTexture;

    const round = (target: THREE.WebGLRenderTarget, writes: boolean): void => {
      found.length = 0;
      for (const o of things) if (belongs(o, writes) && !hiddenWithCarrier(o, writes)) found.push(o);
      renderer.setRenderTarget(target);
      renderer.clear(true, true, true);
      if (!found.length) return;
      depthCopy.render(renderer);
      // the lamps come along, or every material would have to be built anew for a world without them
      const cast = [...lightsIn(scene), ...found];
      households.length = 0;
      for (const o of cast) {
        households.push(o.children);
        o.children = NOBODY;
      }
      scene.children = cast;
      try {
        renderer.render(scene, camera);
      } finally {
        cast.forEach((o, i) => (o.children = households[i]));
        scene.children = before.children;
      }
    };

    scene.background = null;
    scene.matrixWorldAutoUpdate = false;
    renderer.autoClearDepth = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = false;
    renderer.setClearColor(BLACK, 0);
    try {
      round(pass.transparencyRenderTargetDWFalse, false);
      round(pass.transparencyRenderTargetDWTrue, true);
    } finally {
      scene.background = before.background;
      scene.matrixWorldAutoUpdate = before.places;
      renderer.autoClearDepth = before.depth;
      renderer.shadowMap.autoUpdate = before.shadows;
      renderer.shadowMap.needsUpdate = before.shadowsDue;
      renderer.setClearColor(oldColour, before.alpha);
      found.length = households.length = 0;
    }
  };
}
