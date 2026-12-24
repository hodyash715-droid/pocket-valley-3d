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

## Sounds of the weather (computers only)

The rain, wind and thunder in `src/assets/weather/` are cut from field recordings released under CC0 1.0 on Freesound.
CC0 asks for no credit; thank you to the recordists all the same. Cut, joined into seamless loops, levelled and saved as MP3.

- **Rain**: "Light rain.wav" by Jeffreys2 (https://freesound.org/s/137022/), "Rain and Thunder Ambience Tübingen" by Sheyvan
  (https://freesound.org/s/369547/), "Soft rain on a tile roof" by richwise (https://freesound.org/s/466241/),
  "Rain from Half Open Window 2.aif" by RutgerMuller (https://freesound.org/s/158689/), "Heavy_Rain_Loop.wav" by Rubaoliva
  (https://freesound.org/s/624645/), "Rain Indoor Cabin (loop)" by PhilllChabbb (https://freesound.org/s/232731/).
- **Wind**: "Wind on bushes with muffled gust of wind, twig branch, close to desert ground" by felix.blume
  (https://freesound.org/s/711106/), "Howling winter storm ambient sounds" by DBlover (https://freesound.org/s/505999/).
- **Thunder**: "Closeup Thunder Strike 01" by loganzsound (https://freesound.org/s/840628/), "big thunder clap" by seth-m
  (https://freesound.org/s/458015/), "Thunderclap" by Fission9 (https://freesound.org/s/534023/), "Thunder Clap And Rumble #1"
  by Kinoton (https://freesound.org/s/397952/), "210914 Thunder, crack, pretty close" by TRP (https://freesound.org/s/616992/),
  "230405 Thunder DRY rolling distant low rumbles" by TRP (https://freesound.org/s/717845/), "2016-10-06 Thunder Crack.wav" by
  kingsrow (https://freesound.org/s/361772/), "Thunder (close up)" by Martineerok (https://freesound.org/s/264826/).

## Sounds of the world (computers only)

The birds, night animals, water, fire and footsteps in `src/assets/nature/` are cut from recordings released under CC0 1.0.
CC0 asks for no credit; thank you to the recordists all the same. Cut, joined into seamless loops, levelled and saved as MP3.

- **Birds**: "Forest quiet atmosphere with some birds" by felix.blume (https://freesound.org/s/414098/),
  "WoodThrushinMorningShawneeForestMay272012.wav" by kvgarlic (https://freesound.org/s/156826/),
  "Seagulls / gaviotas clean wildtrack.WAV" by Soojay (https://freesound.org/s/462462/).
- **Night**: crickets from "GOLD TAPE: 16 17 18 Ambience", USC Cinema and Sunset Editorial collection
  (https://archive.org/details/GOLD_TAPE_16_17_18_Ambience), "Froggy Swamp at Night" by flumpytripod
  (https://freesound.org/s/828795/), "Owl Hoot" by Breviceps (https://freesound.org/s/465697/), "owl.wav" by Anthousai
  (https://freesound.org/s/398734/).
- **Water and fire**: "Gentle lapping lake water waves cottage 24 96 180721.wav" by TRP (https://freesound.org/s/573163/),
  "Waterfall" by nsmusic (https://freesound.org/s/321886/), "Ocean Waves.wav" by Noted451 (https://freesound.org/s/531015/),
  "Campfire 01" by HECKFRICKER (https://freesound.org/s/729395/).
- **Steps**: grass from "FOOTSTEPS GRASS WALK1 (F).wav" by sillygrizzlies (https://freesound.org/s/635056/) and "Hiking Boot
  Footsteps on Grass" by Fission9 (https://freesound.org/s/521587/); paths from "footsteps - gravel 02.wav" by Anthousai
  (https://freesound.org/s/398777/) and "Footsteps_6_Dirt_shoe.wav" by monte32 (https://freesound.org/s/353799/); stone from
  "Footsteps on concrete" and wood from "Footsteps on hollow wood" by florianreichelt (https://freesound.org/s/459964/,
  https://freesound.org/s/459970/); snow from "Footsteps or Walking in Hard Crunchy Snow" by mshahen
  (https://freesound.org/s/559459/); ash and gravel from "Footsteps Gravel Stones - Walk" by Vrymaa
  (https://freesound.org/s/825854/); mud from "Footsteps_Mountain_Boots_Mud_Mono.wav" by Nox_Sound
  (https://freesound.org/s/548384/); wet ground from "WetFootsteps.wav" by sqeeeek (https://freesound.org/s/326543/).
