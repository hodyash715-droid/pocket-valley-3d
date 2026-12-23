# Credits

Pocket Valley 3D uses free 3D models released into the public domain (CC0 1.0).

- **Characters and their animations**: "KayKit: Adventurers Character Pack (1.0)" by Kay Lousberg (www.kaylousberg.com). License: CC0.
  Source: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
- **Creatures and their animations**: "Ultimate Monsters" by Quaternius (quaternius.com). License: CC0.
  Source: https://quaternius.com/packs/ultimatemonsters.html
- **Buildings, cliffs and props**: "KayKit: Medieval Hexagon Pack (1.0)" by Kay Lousberg (www.kaylousberg.com). License: CC0.
  Source: https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0
  87 pieces are merged into `src/assets/models/env-kit.glb` (one shared palette texture).

CC0 means the assets may be used, modified and redistributed freely, including commercially. Thank you to the artists.

## Made for this game in Blender

- **Portraits** (`src/assets/portraits/`): rendered in Blender (Cycles) from the models above, one per creature and per person.
- **Extra animation clips**: Impkin's attack, hit, faint, dash and cheer clips were baked onto its rig from its sibling rigs;
  the `Spit` (round creatures) and `Cast` (two-legged creatures) ranged-attack clips were keyed by hand.
  The scripts are in `tools/blender/`, and the `.blend` sources in `blender/` open in Blender 5.
- **Final forms of the three starters** (Saguardian, Solardrake, Leviajaw): built from the pack's own models by script.
  New palette, scaled features and added parts (horns, spines, tail flame, blossoms, thorns, fins). See `tools/models/`.
- **Eighteen more evolved and baby forms** (Tempestrel, Duskreaver, Thundrone, Frostitan, Infernarch, Thornolith, Whorlbloom,
  Voltquin, Squallfang, Flaperor, Mournblaze, Totemarch, Zephlet, Zephyrion, Tadbit, Venoleap, Shardlet, Prismarch):
  designed in Blender on top of the pack's models. Bodies reshaped and recoloured; crowns, horns, crystals, wings, capes,
  flames and the rest modelled with `tools/blender/evolve/`. The `.blend` files are in `blender/evolved/`.
- **Mistfen Marsh families** (Sparkspore, Lumicap, Stormcap, Mirelet, Mirewade, Mirelord): six more forms designed the same
  way on top of the pack's mushroom and alien models (glowing spots, lanterns, thundercloud ruff, gills, lily-pad cape).

## Photo surfaces (computer picture only)
Grass001, Grass002, Grass004, Ground007, PavingStones006, PavingStones010, Bark012, Planks012, Rock010, PaintedPlaster017, RoofingTiles003, RoofingTiles011A from ambientCG (https://ambientcg.com), CC0 1.0. Resized and repacked into `src/assets/pbr/`.

## Realistic people (computer picture only)

The hero, trainers and villagers in `src/assets/people/` were made for this game from public-domain sources (all CC0 1.0):

- **Bodies, faces, skins, eyes, brows and lashes**: MakeHuman base mesh, targets and system assets, by the MakeHuman community.
  Source: https://github.com/makehumancommunity/makehuman (assets are CC0) and https://github.com/Makehuman-2/MH2_Asset_Repository_CCO
- **Boots**: "BootsViking" from the MakeHuman community's CC0 clothes.
- **Motions**: "Universal Animation Library" 1 and 2 by Quaternius (quaternius.com). License: CC0.
  Clip files taken from https://github.com/IAFahim/humanoid-clips

Everything else (tunics, coats, robes, armour, packs, scarves, hats, fur and hair) was cut, draped and painted by script in Blender.
