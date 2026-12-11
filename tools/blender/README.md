# Blender scripts

Run with Blender's Python (`bpy` 5.x). Paths at the top of each script point at the machine they were written on; change them before running.

- `portraits.py` renders the creature portraits, `chars.py` the people. Output goes to `src/assets/portraits/` as WebP.
- `demon.py` bakes Impkin's missing clips from the dragon (body, wings) and ghost (arms) rigs.
- `author.py <asset> <blob|big> <out.glb>` keys the `Spit` / `Cast` ranged-attack clip on top of a creature's idle pose.
- `merge.mjs` (Node, gltf-transform) copies the new clips from a Blender export into the game model, matching joints by name.
- `strip.py` renders a filmstrip of a clip to check it by eye.
