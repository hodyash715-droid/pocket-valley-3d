# Evolved creature designs (Blender)

Every creature family has three stages. Where the model pack had no model for a stage, it is built here from the
model of a neighbouring stage: the body is reshaped and recoloured and new parts are modelled around it in Blender.

- `kit.py`: the part kit. Splines swept into horns, feathers, fins and ribbons; crystals, crowns, armour plates
  (solidify + subdivision), fur and cloud collars (metaballs), flames, bolts, cloth. `Creature` loads a model, answers
  surface queries and records body edits.
- `designs.py`: one function per creature. `python designs.py <models dir> <out dir> <id> [...]` writes `<id>.json`
  (the design) and `<id>.blend` (open it in Blender to look at or change the parts).
- `peek.py <glb>`: prints a model's size, bones, colours and separate pieces in Blender space.

Then `node ../../models/build.mjs <out dir>/<id>.json <models dir>/<source>.glb <models dir>/mon-evo-<id>.glb`.
(The squirrels: `blender -b --python squirrels.py -- <models dir> <out dir> <ids>`, then `../../models/build-light.mjs`.)
The game plays the source model's clips on the result (`clips` in `src/models/creatures.ts`).

Needs Blender's Python module (`pip install bpy`, 4.2 or newer). The .blend files are in `blender/evolved/`.
