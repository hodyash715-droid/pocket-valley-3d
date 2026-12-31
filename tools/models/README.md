# Model scripts

Node scripts (gltf-transform + gl-matrix). Run `npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions gl-matrix` in this folder first.

- `finals.mjs <models dir> [solardrake|saguardian|leviajaw]` builds the three third-stage starter models from their
  second-stage models: palette cells are remapped, some features are scaled (wings, hat brim, back sail, ear fins) and
  extra parts (horns, spines, tail flame, blossoms, thorns, fins) are added, each rigidly skinned to one joint.
  The results carry no animation: the game plays the second stage's clips on them (`clips` in `src/models/creatures.ts`).
- `meshkit.mjs` holds the helpers: palette recolouring, mesh islands, surface lookup, part placement, cone / ball / drop shapes.
- `atlas.py <pack atlas 32px> final-atlas.png` adds the final forms' colours to free cells of the pack's palette atlas.
- `probe.mjs <glb> "<cell;cell>" [axis] [step]` prints where each palette colour sits on a model, slice by slice.
- `build.mjs <design.json> <source.glb> <out.glb>` merges a creature design made in Blender (see `../blender/evolve`) into a
  skinned GLB: reshaped body vertices, repainted areas (new colours go into unused palette cells), limbs re-bound to one
  bone, and new parts skinned to the body next to them. The result carries no animation.
- `build-light.mjs <spec.json|-> <source.glb> <models dir> <design.json...>` does the same as build.mjs, `pack.mjs body` and anatomy.mjs together, with nothing
  installed but the game's own packages. The squirrels were built with it (`squirrels.spec.json`).
- `lighten.mjs <triangles> <glb...>` adds a second, lighter list of triangles over the same points to finished models (worn from afar, see
  `wearLight` in `src/assets/library.ts`). The squirrels have it: `node lighten.mjs 10000 ../../src/assets/models/mon-evo-squirrel-*.glb`.
- `info.mjs <glb>` lists a model's joints and the palette colours it uses.
