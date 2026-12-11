# Model scripts

Node scripts (gltf-transform + gl-matrix). Run `npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions gl-matrix` in this folder first.

- `finals.mjs <models dir> [solardrake|saguardian|leviajaw]` builds the three third-stage starter models from their
  second-stage models: palette cells are remapped, some features are scaled (wings, hat brim, back sail, ear fins) and
  extra parts (horns, spines, tail flame, blossoms, thorns, fins) are added, each rigidly skinned to one joint.
  The results carry no animation: the game plays the second stage's clips on them (`clips` in `src/models/creatures.ts`).
- `meshkit.mjs` holds the helpers: palette recolouring, mesh islands, surface lookup, part placement, cone / ball / drop shapes.
- `atlas.py <pack atlas 32px> final-atlas.png` adds the final forms' colours to free cells of the pack's palette atlas.
- `probe.mjs <glb> "<cell;cell>" [axis] [step]` prints where each palette colour sits on a model, slice by slice.
