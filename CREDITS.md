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
- **The twenty creatures of Dr. Maren's table** (families of Panglet, Coalf, Hippuddle and Jerbolt): bodies, skeletons and motions made from scratch (`tools/blender/evolve/partners.py`, `starterrig.py`)
- **The twenty creatures of the Winding Vale** (families of Tincub, Ohmlet, Chugling and Tickoo): bodies from the same "Ultimate Monsters" pack
  (CC0), reshaped and dressed with keys, cogwheels, coils, boilers, chimneys, clock faces, bells and the rest modelled in `tools/blender/evolve/clockwork.py`.
  The vale itself (train, town, windmills, foundry, hall, clock tower) is made by the game's own code in `src/world/clockwork/`,
  and the sound of metal moves (`src/assets/blows/hd-metal.mp3`) is worked out from nothing by `tools/audio/metal.py`.
- **The twenty creatures of Mount Mumble** (families of Capybub, Smolotl, Pumiglet and Pebblamb): bodies from the same "Ultimate Monsters" pack
  (CC0), reshaped and dressed with towels, hot stones, fiery gills, bristles, stone fleeces, horns, a volcano with its village and the rest modelled in `tools/blender/evolve/volcano.py`.
  The mountain itself (lava tube, village of black stone, bridges, rivers of lava, hot springs, black glass, crater hall) is made by the game's own code in `src/world/volcano/`,
  with its data in `src/data/volcano.ts`.
- **The twenty creatures of Umber Hollow** (families of Pincap, Badgit, Plipus and Lampin) and the **moles of Diggleby**: bodies from the same "Ultimate Monsters" pack
  (CC0), reshaped and dressed with quills, mushrooms, ore, crystals, bills, pools of dripstone, lamps, a lighthouse, and the clothes, hats and tools of eleven trades, modelled in
  `tools/blender/evolve/hollow.py` and `tools/blender/evolve/moles.py`.
  The caves themselves (bucket lift, burrows, giant mushrooms, the black lake, the hall of the ring) are made by the game's own code in `src/world/hollow/`,
  with their data in `src/data/hollow.ts`.
- **The twenty dinosaurs of Yesterdale** (families of Resnip, Necklet, Budhorn and Sippling) and the **dodos of Stillhere**: the four hatchlings and the dodos stand on bodies from the
  same "Ultimate Monsters" pack (CC0), reshaped and dressed; the sixteen grown dinosaurs have bodies, skeletons and movements of their own, made for this game in
  `tools/blender/evolve/dinorig.py`, `dinobody.py` and `dinos.py`. The dodos are modelled in `tools/blender/evolve/dodos.py`.
  The valley itself (the stone shell, the eggshell houses, the Big Egg and its cosy, the fern forest, the long skeleton, the tar, the footprint, the waterfall) is made by the
  game's own code in `src/world/dale/`, with its data in `src/data/dale.ts`.
- **The squirrels of Acornwick** (the First Tree): bodies from the same "Ultimate Monsters" pack (CC0), reshaped and dressed with bushy tails, acorns, leaves and the clothes, hats and
  tools of eleven trades, modelled in `tools/blender/evolve/squirrels.py`. The medal and the flowers that two of the people there wear are made by the game's own code in `src/models/people/extras.ts`.
  The tree itself (the foot with its village, the lake, the warm hollow, the golden crown and the topmost nest) is made by the game's own code in `src/world/tree/`, with its data in `src/data/tree.ts`.
- **The twenty creatures of Pagewood** (families of Conkit, Fawnel, Creaslet and Leaflit) and the **owls of Hushwick**: bodies from the same "Ultimate Monsters" pack
  (CC0), reshaped and dressed with acorns, leaves, branches, moss, folded paper, book covers, brass corners and pages, and the clothes, hats and tools of eleven trades, modelled in
  `tools/blender/evolve/library.py` and `tools/blender/evolve/owls.py`.
  The library itself (the door book, the village, the shelves, the books, the lake of ink, the open page, the armchair) is made by the game's own code in
  `src/world/library/`, with its data in `src/data/library.ts`.
- **The twenty creatures of Merrymoor** (families of Stitchpup, Whinnikin, Boinglet and Tuxlet) and the **raccoons of the park**: bodies from the same "Ultimate Monsters" pack
  (CC0), reshaped and dressed with patches, seams, buttons, rockers, carousel poles, springs, boxes, jesters' caps, tailcoats, top hats and wands, and the clothes, hats and tools of eleven trades, modelled in
  `tools/blender/evolve/park.py` and `tools/blender/evolve/coons.py`.
  The park itself (the mirror tent, the town, the carousel, the big wheel, the flying chairs, the teacups, the coaster, the stalls, the Big Top) is made by the game's own code in
  `src/world/park/`, with its data in `src/data/park.ts`.
- **The twenty creatures of Loftwhistle** (families of Crestling, Rimelet, Ermlet and Whispup) and the **goats of the castle**: bodies from the same "Ultimate Monsters" pack
  (CC0), reshaped and dressed with feathers, wings of ice, bells, helmets, shields, crowns, collars of cloud, tusks and thunderbolts, and the clothes, armour, hats and tools of eleven trades, modelled in
  `tools/blender/evolve/castles.py` and `tools/blender/evolve/goats.py`.
  The castle itself (the Long Stair, the high rocks, the sea of clouds, marble bridges, the town, the ice gardens, the hall without a roof) is made by the game's own code in
  `src/world/castles/`, with its data in `src/data/castles.ts`.
- **The twenty creatures of the Emerald Deep** (families of Nibseed, Trumpip, Glidgit and Swivlet): bodies from the same "Ultimate Monsters" pack
  (CC0), reshaped and dressed with pods, drums, leaves, stones, gliding skins, sails and the rest modelled in `tools/blender/evolve/jungle.py`.
  The jungle itself (river, falls, bridges, village, giant trees, temple, hall) is made by the game's own code in `src/world/jungle/`.
- **The twenty creatures of the Coral Isles** (families of Atollet, Pincrit, Pipuff and Blinkjel): bodies from the same "Ultimate Monsters" pack
  (CC0), reshaped and dressed with shells, islands, crystals, wings, bells and the rest modelled in `tools/blender/evolve/isles.py`.
  The isles themselves (beaches, lagoon, huts, boats, corals, grotto, crystals, hall) are made by the game's own code in `src/world/isles/`.
- **The desert's twenty creatures** (families of Dunekit, Scutlet, Toastail and Hexlet): bodies from the same "Ultimate Monsters" pack
  (CC0), reshaped and dressed with ears, manes, rock slabs, masks and the rest modelled in `tools/blender/evolve/desert.py`.
  The desert itself (dunes, canyon, houses, plants, wagon, hall) is made by the game's own code in `src/world/desert/`.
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

## Voices of the creatures and sounds of the attacks (computers only)

The voices in `src/assets/voices/` and the blows in `src/assets/blows/` are cut from recordings released under CC0 1.0 or, where
it says so, made by the government of the United States and in the public domain. No credit is asked for; thank you to the
recordists all the same. Cut, cleaned of background noise, some laid over one another, levelled and saved as MP3.

- **Mammals**: "angry tiger.wav" by schots (https://freesound.org/s/439280/); pigs by felix.blume (https://freesound.org/s/158746/)
  and tompallant (https://freesound.org/s/257858/); cows by felix.blume (https://freesound.org/s/163727/,
  https://freesound.org/s/202111/) and lolamadeus (https://freesound.org/s/194899/); sea lions
  (https://freesound.org/s/499564/) and dolphins (https://freesound.org/s/161691/) by felix.blume; bears by the U.S. Fish & Wildlife Service (public domain) and "Beast Snarling" by Christopherderp
  (https://freesound.org/s/342204/); apes by J0ck0 (https://freesound.org/s/397054/), mosaichorse
  (https://freesound.org/s/763202/), stamperadam (https://freesound.org/s/59834/) and kfledman (https://freesound.org/s/205891/);
  cats by tuberatanka (https://freesound.org/s/110010/, https://freesound.org/s/110011/), philsapphire
  (https://freesound.org/s/256452/), Oneirophile (https://freesound.org/s/120160/) and aminut (https://freesound.org/s/177614/);
  sheep by mikewest (https://freesound.org/s/414342/) and zwier
  (https://freesound.org/s/200329/); dogs by davidmenke (https://freesound.org/s/231762/), ivolipa
  (https://freesound.org/s/332176/), CmdRobot (https://freesound.org/s/439535/), unfa (https://freesound.org/s/160478/) and
  johnnydekk (https://freesound.org/s/615307/); bats by polymorpheva (https://freesound.org/s/104205/); an elk by the
  U.S. National Park Service (public domain, https://www.nps.gov/subjects/sound/sounds-elk.htm).
- **Growls**: "Demon_Lion_Monster_Growl_Roar" by Manim8 (https://freesound.org/s/469123/), "growl1.wav" by ubecareful
  (https://freesound.org/s/20208/), "DRAGON_ROAR.wav" by JoelAudio (https://freesound.org/s/85568/).
- **Birds**: a bald eagle by the U.S. National Park Service (public domain, https://www.nps.gov/subjects/sound/sounds-bald-eagle.htm);
  a pigeon by JavierSerrat (https://freesound.org/s/524345/); an owl by Gerent (https://freesound.org/s/558397/); macaws by
  loganzsound (https://freesound.org/s/875522/); crows by nigelcoop (https://freesound.org/s/75162/), conleec
  (https://freesound.org/s/173865/) and Bansemer (https://freesound.org/s/117293/); hens by felix.blume
  (https://freesound.org/s/187549/); a turkey by JarredGibb (https://freesound.org/s/233125/); penguins by Bidone
  (https://freesound.org/s/66150/); geese by the U.S. Fish & Wildlife Service (public domain); small birds, ringing in glass, by
  keweldog (https://freesound.org/s/181132/).
- **Others**: an alligator by the U.S. Fish & Wildlife Service (public domain); frogs by kayceemixer
  (https://freesound.org/s/251495/), egomassive (https://freesound.org/s/536759/) and craigsmith
  (https://freesound.org/s/479833/); flies by galeku (https://freesound.org/s/46938/) and jamesrodavidson
  (https://freesound.org/s/195517/).
- **Blows and swings**: G40X (https://freesound.org/s/770176/), NearTheAtmoshphere (https://freesound.org/s/676461/,
  https://freesound.org/s/676465/, https://freesound.org/s/676466/, https://freesound.org/s/676468/), Kinoton
  (https://freesound.org/s/503277/), nebulasnails (https://freesound.org/s/405537/), Paul368 (https://freesound.org/s/322250/,
  https://freesound.org/s/237980/), Nightflame (https://freesound.org/s/422494/, https://freesound.org/s/422495/,
  https://freesound.org/s/422499/, https://freesound.org/s/422500/, https://freesound.org/s/422504/,
  https://freesound.org/s/422508/), ReadeOnly (https://freesound.org/s/186956/), qubodup (https://freesound.org/s/171255/),
  SoundDesignForYou (https://freesound.org/s/646664/), alegemaate (https://freesound.org/s/364690/), leonelmail
  (https://freesound.org/s/461697/), a drum by sazanami12 (https://freesound.org/s/856549/), booms by xkeril
  (https://freesound.org/s/701308/, https://freesound.org/s/701309/) and ROHHSADOTCOM (https://freesound.org/s/825964/).
- **Fire, water, leaves, sparks and stone**: "Fireball" by NearTheAtmoshphere (https://freesound.org/s/683179/), "Fireball
  Explosion.wav" by Blankened (https://freesound.org/s/431174/), explosions by bevibeldesign (https://freesound.org/s/315826/),
  Cyberios (https://freesound.org/s/145788/), qubodup (https://freesound.org/s/182429/) and derplayer
  (https://freesound.org/s/587193/), a campfire by moxobna (https://freesound.org/s/62487/); "Big Water Splash" by qubodup
  (https://freesound.org/s/442773/), "Water Explosion" by Sheyvan (https://freesound.org/s/519008/), a stream by jackthemurray
  (https://freesound.org/s/433589/); leaves by DSOADigital (https://freesound.org/s/362253/); sparks by JoelAudio
  (https://freesound.org/s/136542/), elliott.klein (https://freesound.org/s/189630/), michael_grinnell
  (https://freesound.org/s/512471/), AnthonyChan0 (https://freesound.org/s/264779/) and NachtmahrTV
  (https://freesound.org/s/556717/), lightning by loganzsound (https://freesound.org/s/840628/); stones by Sheyvan
  (https://freesound.org/s/569510/), deleted_user_1887925 (https://freesound.org/s/132929/), xkeril
  (https://freesound.org/s/703247/) and "Vintage Debris Smash", recorded by ElevatorFan2020 (https://freesound.org/s/848472/);
  the crunch of teeth is made of steps in snow and gravel by mshahen and Vrymaa (see above).

## Music by an orchestra (computers only)

The pieces in `src/assets/music/` are this game's own tunes. They are played, note by note, by recordings of real instruments
released under CC0 1.0. No credit is demanded; it is given gladly:

- **VSCO 2 Community Edition** (https://github.com/sgossner/VSCO-2-CE) by Versilian Studios and Sam Gossner, with recordings by
  Ivy Audio and Simon Dalzell: strings, woodwinds, brass, harp and percussion.
- **Versilian Community Sample Library** (https://github.com/sgossner/VCSL) by Versilian Studios and Sam Gossner: further instruments.

## Letters

- **Rubik** (https://github.com/googlefonts/rubik), its Hebrew letters (`src/assets/fonts/`): Copyright 2015 The Rubik Project Authors.
- **Frank Ruhl Libre** (https://github.com/fontef/frankruhllibre), headings of the skill tree (`src/assets/fonts/`): Copyright The Frank Ruhl Libre Project Authors, SIL Open Font License 1.1.
  License: SIL Open Font License 1.1 (https://openfontlicense.org).
