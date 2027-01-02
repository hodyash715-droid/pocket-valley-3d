import * as THREE from 'three';
import { keepOnlyDetail, findClip, getModelAsset, instantiateModel, hasHighDetail, hasModelAsset, prepareHighDetail, requestHighDetail, highDetailPending } from '../assets/library';
import { getSpecies } from '../data/creatures';
import { FOLK } from '../data/folk';
import type { CreatureAnimState, CreatureAttackStyle, CreatureModelHandle } from '../types/game';
import { applyGlowWhite, collectGlowMaterials, createContactShadow } from './materials';
import { addOutline, applyToonShading } from './toon';
import { DETAIL_IN_BATTLE, getQualitySettings, PHONE_HIGH, phoneLoad, REALISTIC } from '../rendering/quality';
import { creatureFamily, livingFillUniform, makeLivingMaterial, type LivingFamily } from '../rendering/livingSurfaces';
import { throwsLampShadow, throwsNoLampShadow } from '../rendering/lampShadow';
import { bakeCreatureOcclusion, coatSteps, makeCoatGeometry, occlusionSteps, setCoatDetail } from '../rendering/creatureDetail';
import { betweenPictures, type Steps } from '../rendering/inSlices';
import { creatureHidesReady, type CreatureSkin } from '../rendering/creatureSkin';
import { CREATURE_ANATOMY } from './creatureAnatomy';
import { createEyeLife, creatureSkin, markBody, markSteps } from './creatureEyes';
import { createCreatureMotion } from './creatureMotion';

/**
 * Creatures are rigged, hand-animated models (see CREDITS.md). Three body plans share three
 * animation sets; the short procedural lunge / recoil on top keeps battles snappy and readable.
 */
type RigKind = 'blob' | 'big' | 'flying';

interface CreatureLook {
  asset: string;
  rig: RigKind;
  /** Uses its held weapon to attack instead of a punch. */
  weapon?: boolean;
  /** Built forms (tools/blender/evolve, tools/models) carry no clips: they play the clips of the model they were made from. */
  clips?: string;
  /** Long bodies: how much of the height and of the length counts for the size (1 and 1 when left out). */
  counts?: readonly [number, number];
}

// species id -> model. Ids are stable save keys.
const LOOKS: Record<string, CreatureLook> = {
  sproutling: { asset: 'mon-blob-cactoro', rig: 'blob' },
  floradon: { asset: 'mon-big-cactoro', rig: 'big' },
  emberkit: { asset: 'mon-flying-dragon', rig: 'flying' },
  pyrodrake: { asset: 'mon-flying-dragon-evolved', rig: 'flying' },
  aquashell: { asset: 'mon-blob-fish', rig: 'blob' },
  tidaltort: { asset: 'mon-big-fish', rig: 'big' },
  breezeling: { asset: 'mon-blob-pigeon', rig: 'blob' },
  galeplume: { asset: 'mon-flying-pigeon', rig: 'flying' },
  acornip: { asset: 'mon-blob-orc', rig: 'blob' },
  oakquill: { asset: 'mon-big-orc', rig: 'big', weapon: true },
  mossbug: { asset: 'mon-blob-mushnub', rig: 'blob' },
  shroomshell: { asset: 'mon-blob-mushnub-evolved', rig: 'blob' },
  sparkmouse: { asset: 'mon-flying-armabee', rig: 'flying' },
  lumimoth: { asset: 'mon-flying-armabee-evolved', rig: 'flying' },
  ripploon: { asset: 'mon-blob-yeti', rig: 'blob' },
  brinewal: { asset: 'mon-big-yeti', rig: 'big' },
  cinderpup: { asset: 'mon-flying-demon', rig: 'flying' },
  magmaboar: { asset: 'mon-big-demon', rig: 'big', weapon: true },
  pebblor: { asset: 'mon-blob-greenblob', rig: 'blob' },
  bouldillo: { asset: 'mon-blob-greenspikyblob', rig: 'blob' },
  granitox: { asset: 'mon-big-orc-skull', rig: 'big', weapon: true },
  voltpaca: { asset: 'mon-flying-alpaking-evolved', rig: 'flying' },
  zephyray: { asset: 'mon-flying-squidle', rig: 'flying' },
  cactoad: { asset: 'mon-big-frog', rig: 'big' },
  wispflame: { asset: 'mon-flying-ghost', rig: 'flying' },
  shockeel: { asset: 'mon-big-birb', rig: 'big' },
  crystalynx: { asset: 'mon-flying-hywirl', rig: 'flying' },
  nimbuluma: { asset: 'mon-flying-tribal', rig: 'flying' },
  saguardian: { asset: 'mon-big-cactoro-final', rig: 'big', clips: 'mon-big-cactoro' },
  solardrake: { asset: 'mon-flying-dragon-final', rig: 'flying', clips: 'mon-flying-dragon-evolved' },
  leviajaw: { asset: 'mon-big-fish-final', rig: 'big', clips: 'mon-big-fish' },
  cactitan: { asset: 'mon-evo-cactitan', rig: 'big', clips: 'mon-big-cactoro' },
  thornmonarch: { asset: 'mon-evo-thornmonarch', rig: 'big', clips: 'mon-big-cactoro' },
  solarwyrm: { asset: 'mon-evo-solarwyrm', rig: 'flying', clips: 'mon-flying-dragon-evolved' },
  sunsovereign: { asset: 'mon-evo-sunsovereign', rig: 'flying', clips: 'mon-flying-dragon-evolved' },
  tidalmaw: { asset: 'mon-evo-tidalmaw', rig: 'big', clips: 'mon-big-fish' },
  abyssking: { asset: 'mon-evo-abyssking', rig: 'big', clips: 'mon-big-fish' },
  cinderlord: { asset: 'mon-evo-cinderlord', rig: 'big', clips: 'mon-big-demon', weapon: true },
  volcanarch: { asset: 'mon-evo-volcanarch', rig: 'big', clips: 'mon-big-demon', weapon: true },
  glaciarch: { asset: 'mon-evo-glaciarch', rig: 'big', clips: 'mon-big-yeti' },
  avalanchor: { asset: 'mon-evo-avalanchor', rig: 'big', clips: 'mon-big-yeti' },
  stormhive: { asset: 'mon-evo-stormhive', rig: 'flying', clips: 'mon-flying-armabee-evolved' },
  voltempress: { asset: 'mon-evo-voltempress', rig: 'flying', clips: 'mon-flying-armabee-evolved' },
  cyclonis: { asset: 'mon-evo-cyclonis', rig: 'flying', clips: 'mon-flying-pigeon' },
  stratowing: { asset: 'mon-evo-stratowing', rig: 'flying', clips: 'mon-flying-pigeon' },
  umbrashade: { asset: 'mon-evo-umbrashade', rig: 'big', clips: 'mon-big-ninja', weapon: true },
  eclipsar: { asset: 'mon-evo-eclipsar', rig: 'big', clips: 'mon-big-ninja', weapon: true },
  tempestusk: { asset: 'mon-evo-tempestusk', rig: 'big', clips: 'mon-big-birb' },
  maelstrex: { asset: 'mon-evo-maelstrex', rig: 'big', clips: 'mon-big-birb' },
  nimbray: { asset: 'mon-evo-nimbray', rig: 'flying', clips: 'mon-flying-squidle' },
  aetherion: { asset: 'mon-evo-aetherion', rig: 'flying', clips: 'mon-flying-squidle' },
  prismagus: { asset: 'mon-evo-prismagus', rig: 'flying', clips: 'mon-flying-hywirl' },
  diamonarch: { asset: 'mon-evo-diamonarch', rig: 'flying', clips: 'mon-flying-hywirl' },
  voltsire: { asset: 'mon-evo-voltsire', rig: 'flying', clips: 'mon-flying-alpaking-evolved' },
  fulgurex: { asset: 'mon-evo-fulgurex', rig: 'flying', clips: 'mon-flying-alpaking-evolved' },
  skyperor: { asset: 'mon-evo-skyperor', rig: 'flying', clips: 'mon-flying-goleling-evolved' },
  aeromonarch: { asset: 'mon-evo-aeromonarch', rig: 'flying', clips: 'mon-flying-goleling-evolved' },
  soulpyre: { asset: 'mon-evo-soulpyre', rig: 'flying', clips: 'mon-flying-ghost-skull' },
  netherblaze: { asset: 'mon-evo-netherblaze', rig: 'flying', clips: 'mon-flying-ghost-skull' },
  totemlord: { asset: 'mon-evo-totemlord', rig: 'flying', clips: 'mon-flying-glub-evolved' },
  monolithar: { asset: 'mon-evo-monolithar', rig: 'flying', clips: 'mon-flying-glub-evolved' },
  gardenwhorl: { asset: 'mon-evo-gardenwhorl', rig: 'big', clips: 'mon-big-alien' },
  edenbloom: { asset: 'mon-evo-edenbloom', rig: 'big', clips: 'mon-big-alien' },
  toxileap: { asset: 'mon-evo-toxileap', rig: 'big', clips: 'mon-big-frog' },
  miasmaw: { asset: 'mon-evo-miasmaw', rig: 'big', clips: 'mon-big-frog' },
  thundershroom: { asset: 'mon-evo-thundershroom', rig: 'big', clips: 'mon-big-mushroomking', weapon: true },
  monsooncap: { asset: 'mon-evo-monsooncap', rig: 'big', clips: 'mon-big-mushroomking', weapon: true },
  marshking: { asset: 'mon-evo-marshking', rig: 'big', clips: 'mon-big-alien' },
  delugeon: { asset: 'mon-evo-delugeon', rig: 'big', clips: 'mon-big-alien' },
  skullwarden: { asset: 'mon-evo-skullwarden', rig: 'big', clips: 'mon-big-orc-skull', weapon: true },
  ossarok: { asset: 'mon-evo-ossarok', rig: 'big', clips: 'mon-big-orc-skull', weapon: true },
  grandcap: { asset: 'mon-evo-grandcap', rig: 'big', clips: 'mon-big-mushroomking', weapon: true },
  elderspore: { asset: 'mon-evo-elderspore', rig: 'big', clips: 'mon-big-mushroomking', weapon: true },
  spirelith: { asset: 'mon-evo-spirelith', rig: 'blob', clips: 'mon-blob-greenspikyblob' },
  titanolith: { asset: 'mon-evo-titanolith', rig: 'blob', clips: 'mon-blob-greenspikyblob' },
  tempestrel: { asset: 'mon-evo-tempestrel', rig: 'flying', clips: 'mon-flying-pigeon' },
  duskreaver: { asset: 'mon-evo-duskreaver', rig: 'big', clips: 'mon-big-ninja', weapon: true },
  thundrone: { asset: 'mon-evo-thundrone', rig: 'flying', clips: 'mon-flying-armabee-evolved' },
  frostitan: { asset: 'mon-evo-frostitan', rig: 'big', clips: 'mon-big-yeti' },
  infernarch: { asset: 'mon-evo-infernarch', rig: 'big', clips: 'mon-big-demon', weapon: true },
  thornolith: { asset: 'mon-evo-thornolith', rig: 'blob', clips: 'mon-blob-greenspikyblob' },
  whorlbloom: { asset: 'mon-evo-whorlbloom', rig: 'big', clips: 'mon-big-alien' },
  voltquin: { asset: 'mon-evo-voltquin', rig: 'flying', clips: 'mon-flying-alpaking-evolved' },
  squallfang: { asset: 'mon-evo-squallfang', rig: 'big', clips: 'mon-big-birb' },
  zephlet: { asset: 'mon-evo-zephlet', rig: 'flying', clips: 'mon-flying-squidle' },
  zephyrion: { asset: 'mon-evo-zephyrion', rig: 'flying', clips: 'mon-flying-squidle' },
  tadbit: { asset: 'mon-evo-tadbit', rig: 'big', clips: 'mon-big-frog' },
  venoleap: { asset: 'mon-evo-venoleap', rig: 'big', clips: 'mon-big-frog' },
  flaperor: { asset: 'mon-evo-flaperor', rig: 'flying', clips: 'mon-flying-goleling-evolved' },
  mournblaze: { asset: 'mon-evo-mournblaze', rig: 'flying', clips: 'mon-flying-ghost-skull' },
  totemarch: { asset: 'mon-evo-totemarch', rig: 'flying', clips: 'mon-flying-glub-evolved' },
  shardlet: { asset: 'mon-evo-shardlet', rig: 'flying', clips: 'mon-flying-hywirl' },
  prismarch: { asset: 'mon-evo-prismarch', rig: 'flying', clips: 'mon-flying-hywirl' },
  kingcap: { asset: 'mon-big-mushroomking', rig: 'big', weapon: true },
  hushlet: { asset: 'mon-blob-ninja', rig: 'blob' },
  hushblade: { asset: 'mon-big-ninja', rig: 'big', weapon: true },
  curlbud: { asset: 'mon-blob-alien', rig: 'blob' },
  vinewhorl: { asset: 'mon-big-alien', rig: 'big' },
  voltuno: { asset: 'mon-flying-alpaking', rig: 'flying' },
  zapnib: { asset: 'mon-blob-birb', rig: 'blob' },
  flapkin: { asset: 'mon-flying-goleling', rig: 'flying' },
  flapking: { asset: 'mon-flying-goleling-evolved', rig: 'flying' },
  grimwick: { asset: 'mon-flying-ghost-skull', rig: 'flying' },
  beadwing: { asset: 'mon-flying-glub', rig: 'flying' },
  totemwing: { asset: 'mon-flying-glub-evolved', rig: 'flying' },
  sparkspore: { asset: 'mon-evo-sparkspore', rig: 'blob', clips: 'mon-blob-mushnub' },
  lumicap: { asset: 'mon-evo-lumicap', rig: 'blob', clips: 'mon-blob-mushnub-evolved' },
  stormcap: { asset: 'mon-evo-stormcap', rig: 'big', clips: 'mon-big-mushroomking', weapon: true },
  mirelet: { asset: 'mon-evo-mirelet', rig: 'blob', clips: 'mon-blob-alien' },
  mirewade: { asset: 'mon-evo-mirewade', rig: 'big', clips: 'mon-big-alien' },
  mirelord: { asset: 'mon-evo-mirelord', rig: 'big', clips: 'mon-big-alien' },
  // the desert: the pack's rigs share their motion, so these borrow the clips of models that are here already (the hare's ears have a file of their own)
  dunekit: { asset: 'mon-evo-dunekit', rig: 'blob', clips: 'mon-blob-ninja' },
  duneflit: { asset: 'mon-evo-duneflit', rig: 'big', clips: 'clips-big-bunny' },
  miravix: { asset: 'mon-evo-miravix', rig: 'big', clips: 'clips-big-bunny' },
  mirathane: { asset: 'mon-evo-mirathane', rig: 'big', clips: 'clips-big-bunny' },
  mirasolar: { asset: 'mon-evo-mirasolar', rig: 'big', clips: 'clips-big-bunny' },
  scutlet: { asset: 'mon-evo-scutlet', rig: 'blob', clips: 'mon-blob-ninja' },
  gritjaw: { asset: 'mon-evo-gritjaw', rig: 'big', clips: 'mon-big-frog' },
  canyodon: { asset: 'mon-evo-canyodon', rig: 'big', clips: 'mon-big-frog' },
  mesaurus: { asset: 'mon-evo-mesaurus', rig: 'big', clips: 'mon-big-frog' },
  stratarex: { asset: 'mon-evo-stratarex', rig: 'big', clips: 'mon-big-frog' },
  toastail: { asset: 'mon-evo-toastail', rig: 'blob', clips: 'mon-blob-ninja' },
  blazoon: { asset: 'mon-evo-blazoon', rig: 'big', clips: 'mon-big-frog' },
  scorchimp: { asset: 'mon-evo-scorchimp', rig: 'big', clips: 'mon-big-frog' },
  solarilla: { asset: 'mon-evo-solarilla', rig: 'big', clips: 'mon-big-frog' },
  helioking: { asset: 'mon-evo-helioking', rig: 'big', clips: 'mon-big-frog' },
  hexlet: { asset: 'mon-evo-hexlet', rig: 'blob', clips: 'mon-blob-ninja' },
  dusthex: { asset: 'mon-evo-dusthex', rig: 'blob', clips: 'mon-blob-ninja' },
  maskvolt: { asset: 'mon-evo-maskvolt', rig: 'big', clips: 'mon-big-frog' },
  stormidol: { asset: 'mon-evo-stormidol', rig: 'big', clips: 'mon-big-frog' },
  thunderidol: { asset: 'mon-evo-thunderidol', rig: 'big', clips: 'mon-big-frog' },
  // the Coral Isles: again only borrowed motion
  atollet: { asset: 'mon-evo-atollet', rig: 'blob', clips: 'mon-blob-ninja' },
  shoalback: { asset: 'mon-evo-shoalback', rig: 'big', clips: 'mon-big-frog' },
  reefgard: { asset: 'mon-evo-reefgard', rig: 'big', clips: 'mon-big-frog' },
  atollarch: { asset: 'mon-evo-atollarch', rig: 'big', clips: 'mon-big-frog' },
  archipelord: { asset: 'mon-evo-archipelord', rig: 'big', clips: 'mon-big-frog' },
  pincrit: { asset: 'mon-evo-pincrit', rig: 'blob', clips: 'mon-blob-ninja' },
  quartzclaw: { asset: 'mon-evo-quartzclaw', rig: 'big', clips: 'mon-big-frog' },
  geodermit: { asset: 'mon-evo-geodermit', rig: 'big', clips: 'mon-big-frog' },
  amethyrant: { asset: 'mon-evo-amethyrant', rig: 'big', clips: 'mon-big-frog' },
  crystalossus: { asset: 'mon-evo-crystalossus', rig: 'big', clips: 'mon-big-frog' },
  pipuff: { asset: 'mon-evo-pipuff', rig: 'blob', clips: 'mon-blob-ninja' },
  driftbill: { asset: 'mon-evo-driftbill', rig: 'big', clips: 'mon-big-frog' },
  spraybeak: { asset: 'mon-evo-spraybeak', rig: 'big', clips: 'mon-big-frog' },
  tradewarden: { asset: 'mon-evo-tradewarden', rig: 'big', clips: 'mon-big-frog' },
  typhoonarch: { asset: 'mon-evo-typhoonarch', rig: 'big', clips: 'mon-big-frog' },
  blinkjel: { asset: 'mon-evo-blinkjel', rig: 'blob', clips: 'mon-blob-mushnub' },
  lampelle: { asset: 'mon-evo-lampelle', rig: 'blob', clips: 'mon-blob-mushnub' },
  medusine: { asset: 'mon-evo-medusine', rig: 'flying', clips: 'mon-flying-ghost' },
  stormedusa: { asset: 'mon-evo-stormedusa', rig: 'flying', clips: 'mon-flying-ghost' },
  auroreign: { asset: 'mon-evo-auroreign', rig: 'flying', clips: 'mon-flying-ghost' },
  // the Emerald Deep: borrowed motion once more
  nibseed: { asset: 'mon-evo-nibseed', rig: 'blob', clips: 'mon-blob-ninja' },
  podrum: { asset: 'mon-evo-podrum', rig: 'big', clips: 'mon-big-frog' },
  cacaboom: { asset: 'mon-evo-cacaboom', rig: 'big', clips: 'mon-big-frog' },
  timbrawl: { asset: 'mon-evo-timbrawl', rig: 'big', clips: 'mon-big-frog' },
  drumarch: { asset: 'mon-evo-drumarch', rig: 'big', clips: 'mon-big-frog' },
  trumpip: { asset: 'mon-evo-trumpip', rig: 'blob', clips: 'mon-blob-ninja' },
  elefern: { asset: 'mon-evo-elefern', rig: 'big', clips: 'mon-big-frog' },
  mossodon: { asset: 'mon-evo-mossodon', rig: 'big', clips: 'mon-big-frog' },
  templephant: { asset: 'mon-evo-templephant', rig: 'big', clips: 'mon-big-frog' },
  monumoth: { asset: 'mon-evo-monumoth', rig: 'big', clips: 'mon-big-frog' },
  glidgit: { asset: 'mon-evo-glidgit', rig: 'blob', clips: 'mon-blob-ninja' },
  sailynx: { asset: 'mon-evo-sailynx', rig: 'big', clips: 'mon-big-frog' },
  canopard: { asset: 'mon-evo-canopard', rig: 'big', clips: 'mon-big-frog' },
  zephard: { asset: 'mon-evo-zephard', rig: 'big', clips: 'mon-big-frog' },
  monsoonyx: { asset: 'mon-evo-monsoonyx', rig: 'big', clips: 'mon-big-frog' },
  swivlet: { asset: 'mon-evo-swivlet', rig: 'blob', clips: 'mon-blob-ninja' },
  huelisk: { asset: 'mon-evo-huelisk', rig: 'big', clips: 'mon-big-frog' },
  chromaleon: { asset: 'mon-evo-chromaleon', rig: 'big', clips: 'mon-big-frog' },
  spectrazor: { asset: 'mon-evo-spectrazor', rig: 'big', clips: 'mon-big-frog' },
  kaleidrax: { asset: 'mon-evo-kaleidrax', rig: 'big', clips: 'mon-big-frog' },
  // the vale: wind-up bears, snails with coils for shells, rhinos that are engines and the birds of the clocks
  tincub: { asset: 'mon-evo-tincub', rig: 'blob', clips: 'mon-blob-ninja' },
  keybruin: { asset: 'mon-evo-keybruin', rig: 'big', clips: 'mon-big-frog' },
  grizzlock: { asset: 'mon-evo-grizzlock', rig: 'big', clips: 'mon-big-frog' },
  ursprocket: { asset: 'mon-evo-ursprocket', rig: 'big', clips: 'mon-big-frog' },
  ursamaton: { asset: 'mon-evo-ursamaton', rig: 'big', clips: 'mon-big-frog' },
  ohmlet: { asset: 'mon-evo-ohmlet', rig: 'blob', clips: 'mon-blob-ninja' },
  coilusk: { asset: 'mon-evo-coilusk', rig: 'big', clips: 'mon-big-frog' },
  solenail: { asset: 'mon-evo-solenail', rig: 'big', clips: 'mon-big-frog' },
  dynamollusk: { asset: 'mon-evo-dynamollusk', rig: 'big', clips: 'mon-big-frog' },
  galvanaut: { asset: 'mon-evo-galvanaut', rig: 'big', clips: 'mon-big-frog' },
  chugling: { asset: 'mon-evo-chugling', rig: 'blob', clips: 'mon-blob-ninja' },
  boilhorn: { asset: 'mon-evo-boilhorn', rig: 'big', clips: 'mon-big-frog' },
  railceros: { asset: 'mon-evo-railceros', rig: 'big', clips: 'mon-big-frog' },
  steamoceros: { asset: 'mon-evo-steamoceros', rig: 'big', clips: 'mon-big-frog' },
  colossteam: { asset: 'mon-evo-colossteam', rig: 'big', clips: 'mon-big-frog' },
  tickoo: { asset: 'mon-evo-tickoo', rig: 'blob', clips: 'mon-blob-ninja' },
  clockoo: { asset: 'mon-evo-clockoo', rig: 'big', clips: 'mon-big-frog' },
  pendulark: { asset: 'mon-evo-pendulark', rig: 'big', clips: 'mon-big-frog' },
  belfrook: { asset: 'mon-evo-belfrook', rig: 'big', clips: 'mon-big-frog' },
  chronarch: { asset: 'mon-evo-chronarch', rig: 'big', clips: 'mon-big-frog' },
  // Mount Mumble: capybaras of the baths, axolotls out of the lava, hogs and rams of stone
  capybub: { asset: 'mon-evo-capybub', rig: 'blob', clips: 'mon-blob-ninja' },
  simmerbara: { asset: 'mon-evo-simmerbara', rig: 'big', clips: 'mon-big-frog' },
  capyburn: { asset: 'mon-evo-capyburn', rig: 'big', clips: 'mon-big-frog' },
  geysabara: { asset: 'mon-evo-geysabara', rig: 'big', clips: 'mon-big-frog' },
  thermarch: { asset: 'mon-evo-thermarch', rig: 'big', clips: 'mon-big-frog' },
  smolotl: { asset: 'mon-evo-smolotl', rig: 'blob', clips: 'mon-blob-ninja' },
  kindlotl: { asset: 'mon-evo-kindlotl', rig: 'big', clips: 'mon-big-frog' },
  blazolotl: { asset: 'mon-evo-blazolotl', rig: 'big', clips: 'mon-big-frog' },
  magmolotl: { asset: 'mon-evo-magmolotl', rig: 'big', clips: 'mon-big-frog' },
  volcaxol: { asset: 'mon-evo-volcaxol', rig: 'big', clips: 'mon-big-frog' },
  pumiglet: { asset: 'mon-evo-pumiglet', rig: 'blob', clips: 'mon-blob-ninja' },
  scorihog: { asset: 'mon-evo-scorihog', rig: 'big', clips: 'mon-big-frog' },
  hogsidian: { asset: 'mon-evo-hogsidian', rig: 'big', clips: 'mon-big-frog' },
  warthrock: { asset: 'mon-evo-warthrock', rig: 'big', clips: 'mon-big-frog' },
  eruptusk: { asset: 'mon-evo-eruptusk', rig: 'big', clips: 'mon-big-frog' },
  pebblamb: { asset: 'mon-evo-pebblamb', rig: 'blob', clips: 'mon-blob-ninja' },
  basalamb: { asset: 'mon-evo-basalamb', rig: 'big', clips: 'mon-big-frog' },
  ramparock: { asset: 'mon-evo-ramparock', rig: 'big', clips: 'mon-big-frog' },
  obsidram: { asset: 'mon-evo-obsidram', rig: 'big', clips: 'mon-big-frog' },
  calderam: { asset: 'mon-evo-calderam', rig: 'big', clips: 'mon-big-frog' },
  // Umber Hollow: hedgehogs with a wood on their backs, badgers of the ore, platypuses of the still lake, rabbits with a lamp
  pincap: { asset: 'mon-evo-pincap', rig: 'blob', clips: 'mon-blob-ninja' },
  sporquill: { asset: 'mon-evo-sporquill', rig: 'big', clips: 'mon-big-frog' },
  toadbristle: { asset: 'mon-evo-toadbristle', rig: 'big', clips: 'mon-big-frog' },
  thornmorel: { asset: 'mon-evo-thornmorel', rig: 'big', clips: 'mon-big-frog' },
  myceliarch: { asset: 'mon-evo-myceliarch', rig: 'big', clips: 'mon-big-frog' },
  badgit: { asset: 'mon-evo-badgit', rig: 'blob', clips: 'mon-blob-ninja' },
  stripick: { asset: 'mon-evo-stripick', rig: 'big', clips: 'mon-big-frog' },
  lodestripe: { asset: 'mon-evo-lodestripe', rig: 'big', clips: 'mon-big-frog' },
  delvadger: { asset: 'mon-evo-delvadger', rig: 'big', clips: 'mon-big-frog' },
  motherlode: { asset: 'mon-evo-motherlode', rig: 'big', clips: 'mon-big-frog' },
  plipus: { asset: 'mon-evo-plipus', rig: 'blob', clips: 'mon-blob-ninja' },
  paddlepus: { asset: 'mon-evo-paddlepus', rig: 'big', clips: 'mon-big-frog' },
  plashypus: { asset: 'mon-evo-plashypus', rig: 'big', clips: 'mon-big-frog' },
  fathompus: { asset: 'mon-evo-fathompus', rig: 'big', clips: 'mon-big-frog' },
  tarnarch: { asset: 'mon-evo-tarnarch', rig: 'big', clips: 'mon-big-frog' },
  lampin: { asset: 'mon-evo-lampin', rig: 'blob', clips: 'mon-blob-ninja' },
  glimlop: { asset: 'mon-evo-glimlop', rig: 'big', clips: 'mon-big-frog' },
  lanterlop: { asset: 'mon-evo-lanterlop', rig: 'big', clips: 'mon-big-frog' },
  beaconhare: { asset: 'mon-evo-beaconhare', rig: 'big', clips: 'mon-big-frog' },
  pharolop: { asset: 'mon-evo-pharolop', rig: 'big', clips: 'mon-big-frog' },
  crestling: { asset: 'mon-evo-crestling', rig: 'blob', clips: 'mon-blob-ninja' },
  gryflet: { asset: 'mon-evo-gryflet', rig: 'big', clips: 'mon-big-frog' },
  gryphant: { asset: 'mon-evo-gryphant', rig: 'big', clips: 'mon-big-frog' },
  heraldryx: { asset: 'mon-evo-heraldryx', rig: 'big', clips: 'mon-big-frog' },
  sovrynx: { asset: 'mon-evo-sovrynx', rig: 'big', clips: 'mon-big-frog' },
  rimelet: { asset: 'mon-evo-rimelet', rig: 'blob', clips: 'mon-blob-ninja' },
  sleetail: { asset: 'mon-evo-sleetail', rig: 'big', clips: 'mon-big-frog' },
  icendrake: { asset: 'mon-evo-icendrake', rig: 'big', clips: 'mon-big-frog' },
  winterwyrm: { asset: 'mon-evo-winterwyrm', rig: 'big', clips: 'mon-big-frog' },
  hibernax: { asset: 'mon-evo-hibernax', rig: 'big', clips: 'mon-big-frog' },
  ermlet: { asset: 'mon-evo-ermlet', rig: 'blob', clips: 'mon-blob-ninja' },
  squirmine: { asset: 'mon-evo-squirmine', rig: 'big', clips: 'mon-big-frog' },
  stoatguard: { asset: 'mon-evo-stoatguard', rig: 'big', clips: 'mon-big-frog' },
  paladermine: { asset: 'mon-evo-paladermine', rig: 'big', clips: 'mon-big-frog' },
  ermonarch: { asset: 'mon-evo-ermonarch', rig: 'big', clips: 'mon-big-frog' },
  whispup: { asset: 'mon-evo-whispup', rig: 'blob', clips: 'mon-blob-ninja' },
  cumulump: { asset: 'mon-evo-cumulump', rig: 'big', clips: 'mon-big-frog' },
  nimbusk: { asset: 'mon-evo-nimbusk', rig: 'big', clips: 'mon-big-frog' },
  stormtusk: { asset: 'mon-evo-stormtusk', rig: 'big', clips: 'mon-big-frog' },
  skymarch: { asset: 'mon-evo-skymarch', rig: 'big', clips: 'mon-big-frog' },
  stitchpup: { asset: 'mon-evo-stitchpup', rig: 'blob', clips: 'mon-blob-ninja' },
  patchund: { asset: 'mon-evo-patchund', rig: 'big', clips: 'mon-big-frog' },
  quilthound: { asset: 'mon-evo-quilthound', rig: 'big', clips: 'mon-big-frog' },
  mastitch: { asset: 'mon-evo-mastitch', rig: 'big', clips: 'mon-big-frog' },
  threadbaron: { asset: 'mon-evo-threadbaron', rig: 'big', clips: 'mon-big-frog' },
  whinnikin: { asset: 'mon-evo-whinnikin', rig: 'blob', clips: 'mon-blob-ninja' },
  rockolt: { asset: 'mon-evo-rockolt', rig: 'big', clips: 'mon-big-frog' },
  gallopole: { asset: 'mon-evo-gallopole', rig: 'big', clips: 'mon-big-frog' },
  carousteed: { asset: 'mon-evo-carousteed', rig: 'big', clips: 'mon-big-frog' },
  merrygrand: { asset: 'mon-evo-merrygrand', rig: 'big', clips: 'mon-big-frog' },
  boinglet: { asset: 'mon-evo-boinglet', rig: 'blob', clips: 'mon-blob-ninja' },
  springjack: { asset: 'mon-evo-springjack', rig: 'big', clips: 'mon-big-frog' },
  jinglester: { asset: 'mon-evo-jinglester', rig: 'big', clips: 'mon-big-frog' },
  harlecoil: { asset: 'mon-evo-harlecoil', rig: 'big', clips: 'mon-big-frog' },
  motleyrex: { asset: 'mon-evo-motleyrex', rig: 'big', clips: 'mon-big-frog' },
  tuxlet: { asset: 'mon-evo-tuxlet', rig: 'blob', clips: 'mon-blob-ninja' },
  wandwaddle: { asset: 'mon-evo-wandwaddle', rig: 'big', clips: 'mon-big-frog' },
  prestiguin: { asset: 'mon-evo-prestiguin', rig: 'big', clips: 'mon-big-frog' },
  illusquin: { asset: 'mon-evo-illusquin', rig: 'big', clips: 'mon-big-frog' },
  mirabilord: { asset: 'mon-evo-mirabilord', rig: 'big', clips: 'mon-big-frog' },
  // the moles of Diggleby: people of the village (data/folk.ts), never met in a fight
  'mole-digger': { asset: 'mon-evo-mole-digger', rig: 'big', clips: 'mon-big-frog' },
  'mole-healer': { asset: 'mon-evo-mole-healer', rig: 'big', clips: 'mon-big-frog' },
  'mole-trader': { asset: 'mon-evo-mole-trader', rig: 'big', clips: 'mon-big-frog' },
  'mole-elder': { asset: 'mon-evo-mole-elder', rig: 'big', clips: 'mon-big-frog' },
  'mole-cook': { asset: 'mon-evo-mole-cook', rig: 'big', clips: 'mon-big-frog' },
  'mole-gardener': { asset: 'mon-evo-mole-gardener', rig: 'big', clips: 'mon-big-frog' },
  'mole-kid': { asset: 'mon-evo-mole-kid', rig: 'big', clips: 'mon-big-frog' },
  'mole-boatman': { asset: 'mon-evo-mole-boatman', rig: 'big', clips: 'mon-big-frog' },
  'mole-carver': { asset: 'mon-evo-mole-carver', rig: 'big', clips: 'mon-big-frog' },
  'mole-keeper': { asset: 'mon-evo-mole-keeper', rig: 'big', clips: 'mon-big-frog' },
  'mole-warden': { asset: 'mon-evo-mole-warden', rig: 'big', clips: 'mon-big-frog' },
  // the people of Loftwhistle
  'goat-herald': { asset: 'mon-evo-goat-herald', rig: 'big', clips: 'mon-big-frog' },
  'goat-healer': { asset: 'mon-evo-goat-healer', rig: 'big', clips: 'mon-big-frog' },
  'goat-trader': { asset: 'mon-evo-goat-trader', rig: 'big', clips: 'mon-big-frog' },
  'goat-elder': { asset: 'mon-evo-goat-elder', rig: 'big', clips: 'mon-big-frog' },
  'goat-baker': { asset: 'mon-evo-goat-baker', rig: 'big', clips: 'mon-big-frog' },
  'goat-kid': { asset: 'mon-evo-goat-kid', rig: 'big', clips: 'mon-big-frog' },
  'goat-shepherd': { asset: 'mon-evo-goat-shepherd', rig: 'big', clips: 'mon-big-frog' },
  'goat-gardener': { asset: 'mon-evo-goat-gardener', rig: 'big', clips: 'mon-big-frog' },
  'goat-knight': { asset: 'mon-evo-goat-knight', rig: 'big', clips: 'mon-big-frog' },
  'goat-chamberlain': { asset: 'mon-evo-goat-chamberlain', rig: 'big', clips: 'mon-big-frog' },
  'goat-warden': { asset: 'mon-evo-goat-warden', rig: 'big', clips: 'mon-big-frog' },
  // the raccoons of Merrymoor
  'coon-usher': { asset: 'mon-evo-coon-usher', rig: 'big', clips: 'mon-big-frog' },
  'coon-healer': { asset: 'mon-evo-coon-healer', rig: 'big', clips: 'mon-big-frog' },
  'coon-trader': { asset: 'mon-evo-coon-trader', rig: 'big', clips: 'mon-big-frog' },
  'coon-elder': { asset: 'mon-evo-coon-elder', rig: 'big', clips: 'mon-big-frog' },
  'coon-popcorn': { asset: 'mon-evo-coon-popcorn', rig: 'big', clips: 'mon-big-frog' },
  'coon-kid': { asset: 'mon-evo-coon-kid', rig: 'big', clips: 'mon-big-frog' },
  'coon-mechanic': { asset: 'mon-evo-coon-mechanic', rig: 'big', clips: 'mon-big-frog' },
  'coon-sweeper': { asset: 'mon-evo-coon-sweeper', rig: 'big', clips: 'mon-big-frog' },
  'coon-strongman': { asset: 'mon-evo-coon-strongman', rig: 'big', clips: 'mon-big-frog' },
  'coon-fortune': { asset: 'mon-evo-coon-fortune', rig: 'big', clips: 'mon-big-frog' },
  'coon-warden': { asset: 'mon-evo-coon-warden', rig: 'big', clips: 'mon-big-frog' },
  // Pagewood: squirrels of October, deer with boughs for antlers, paper dragons, bats with books for wings
  conkit: { asset: 'mon-evo-conkit', rig: 'blob', clips: 'mon-blob-ninja' },
  chestnip: { asset: 'mon-evo-chestnip', rig: 'big', clips: 'mon-big-frog' },
  russetail: { asset: 'mon-evo-russetail', rig: 'big', clips: 'mon-big-frog' },
  autumnace: { asset: 'mon-evo-autumnace', rig: 'big', clips: 'mon-big-frog' },
  octoberon: { asset: 'mon-evo-octoberon', rig: 'big', clips: 'mon-big-frog' },
  fawnel: { asset: 'mon-evo-fawnel', rig: 'blob', clips: 'mon-blob-ninja' },
  brackbuck: { asset: 'mon-evo-brackbuck', rig: 'big', clips: 'mon-big-frog' },
  branchorn: { asset: 'mon-evo-branchorn', rig: 'big', clips: 'mon-big-frog' },
  stagrove: { asset: 'mon-evo-stagrove', rig: 'big', clips: 'mon-big-frog' },
  antlerion: { asset: 'mon-evo-antlerion', rig: 'big', clips: 'mon-big-frog' },
  creaslet: { asset: 'mon-evo-creaslet', rig: 'blob', clips: 'mon-blob-ninja' },
  foldrake: { asset: 'mon-evo-foldrake', rig: 'big', clips: 'mon-big-frog' },
  pleatwing: { asset: 'mon-evo-pleatwing', rig: 'big', clips: 'mon-big-frog' },
  origon: { asset: 'mon-evo-origon', rig: 'big', clips: 'mon-big-frog' },
  thousandfold: { asset: 'mon-evo-thousandfold', rig: 'big', clips: 'mon-big-frog' },
  leaflit: { asset: 'mon-evo-leaflit', rig: 'blob', clips: 'mon-blob-ninja' },
  folibat: { asset: 'mon-evo-folibat', rig: 'big', clips: 'mon-big-frog' },
  paperbat: { asset: 'mon-evo-paperbat', rig: 'big', clips: 'mon-big-frog' },
  hardbat: { asset: 'mon-evo-hardbat', rig: 'big', clips: 'mon-big-frog' },
  vampyrus: { asset: 'mon-evo-vampyrus', rig: 'big', clips: 'mon-big-frog' },
  // the owls of Hushwick
  'owl-lender': { asset: 'mon-evo-owl-lender', rig: 'big', clips: 'mon-big-frog' },
  'owl-healer': { asset: 'mon-evo-owl-healer', rig: 'big', clips: 'mon-big-frog' },
  'owl-trader': { asset: 'mon-evo-owl-trader', rig: 'big', clips: 'mon-big-frog' },
  'owl-elder': { asset: 'mon-evo-owl-elder', rig: 'big', clips: 'mon-big-frog' },
  'owl-tea': { asset: 'mon-evo-owl-tea', rig: 'big', clips: 'mon-big-frog' },
  'owl-kid': { asset: 'mon-evo-owl-kid', rig: 'big', clips: 'mon-big-frog' },
  'owl-binder': { asset: 'mon-evo-owl-binder', rig: 'big', clips: 'mon-big-frog' },
  'owl-raker': { asset: 'mon-evo-owl-raker', rig: 'big', clips: 'mon-big-frog' },
  'owl-watch': { asset: 'mon-evo-owl-watch', rig: 'big', clips: 'mon-big-frog' },
  'owl-scribe': { asset: 'mon-evo-owl-scribe', rig: 'big', clips: 'mon-big-frog' },
  'owl-warden': { asset: 'mon-evo-owl-warden', rig: 'big', clips: 'mon-big-frog' },
  // Yesterdale: thunder lizards full of amber, long necks in scarves, three-horns in bloom, the good china
  resnip: { asset: 'mon-evo-resnip', rig: 'blob', clips: 'mon-blob-ninja' },
  ambite: { asset: 'mon-evo-ambite', rig: 'big', clips: 'clips-big-jawdino', counts: [0.86, 0.62] },
  gnashock: { asset: 'mon-evo-gnashock', rig: 'big', clips: 'clips-big-jawdino', counts: [0.86, 0.62] },
  voltooth: { asset: 'mon-evo-voltooth', rig: 'big', clips: 'clips-big-jawdino', counts: [0.86, 0.62] },
  tyramber: { asset: 'mon-evo-tyramber', rig: 'big', clips: 'clips-big-jawdino', counts: [0.86, 0.62] },
  necklet: { asset: 'mon-evo-necklet', rig: 'blob', clips: 'mon-blob-ninja' },
  mufflong: { asset: 'mon-evo-mufflong', rig: 'big', clips: 'clips-big-longdino', counts: [0.72, 0.6] },
  scarvosaur: { asset: 'mon-evo-scarvosaur', rig: 'big', clips: 'clips-big-longdino', counts: [0.72, 0.6] },
  purladon: { asset: 'mon-evo-purladon', rig: 'big', clips: 'clips-big-longdino', counts: [0.72, 0.6] },
  brontowool: { asset: 'mon-evo-brontowool', rig: 'big', clips: 'clips-big-longdino', counts: [0.72, 0.6] },
  budhorn: { asset: 'mon-evo-budhorn', rig: 'blob', clips: 'mon-blob-ninja' },
  frillip: { asset: 'mon-evo-frillip', rig: 'big', clips: 'clips-big-quaddino', counts: [1, 0.62] },
  tripetal: { asset: 'mon-evo-tripetal', rig: 'big', clips: 'clips-big-quaddino', counts: [1, 0.62] },
  dahliatops: { asset: 'mon-evo-dahliatops', rig: 'big', clips: 'clips-big-quaddino', counts: [1, 0.62] },
  tricerosa: { asset: 'mon-evo-tricerosa', rig: 'big', clips: 'clips-big-quaddino', counts: [1, 0.62] },
  sippling: { asset: 'mon-evo-sippling', rig: 'blob', clips: 'mon-blob-ninja' },
  cuppasaur: { asset: 'mon-evo-cuppasaur', rig: 'big', clips: 'clips-big-quaddino', counts: [0.86, 0.62], weapon: true },
  stegosaucer: { asset: 'mon-evo-stegosaucer', rig: 'big', clips: 'clips-big-quaddino', counts: [0.86, 0.62], weapon: true },
  delftadon: { asset: 'mon-evo-delftadon', rig: 'big', clips: 'clips-big-quaddino', counts: [0.86, 0.62], weapon: true },
  porcelarch: { asset: 'mon-evo-porcelarch', rig: 'big', clips: 'clips-big-quaddino', counts: [0.86, 0.62], weapon: true },
  // the four on Dr. Maren's table: leaf pangolin, forge ox, river hippo, thunder kangaroo
  panglet: { asset: 'mon-evo-panglet', rig: 'big', clips: 'clips-big-pup', counts: [1, 0.72], weapon: true },
  pangleaf: { asset: 'mon-evo-pangleaf', rig: 'big', clips: 'clips-big-pango', counts: [0.94, 0.62], weapon: true },
  artigolin: { asset: 'mon-evo-artigolin', rig: 'big', clips: 'clips-big-pango', counts: [0.94, 0.62], weapon: true },
  thistlord: { asset: 'mon-evo-thistlord', rig: 'big', clips: 'clips-big-pango', counts: [0.94, 0.62], weapon: true },
  cynarch: { asset: 'mon-evo-cynarch', rig: 'big', clips: 'clips-big-pango', counts: [0.94, 0.62], weapon: true },
  coalf: { asset: 'mon-evo-coalf', rig: 'big', clips: 'clips-big-calf', counts: [1, 0.72] },
  kilnox: { asset: 'mon-evo-kilnox', rig: 'big', clips: 'clips-big-quaddino', counts: [0.94, 0.62] },
  forgehorn: { asset: 'mon-evo-forgehorn', rig: 'big', clips: 'clips-big-quaddino', counts: [0.94, 0.62] },
  anvilhorn: { asset: 'mon-evo-anvilhorn', rig: 'big', clips: 'clips-big-quaddino', counts: [0.94, 0.62] },
  hearthrone: { asset: 'mon-evo-hearthrone', rig: 'big', clips: 'clips-big-quaddino', counts: [0.94, 0.62] },
  hippuddle: { asset: 'mon-evo-hippuddle', rig: 'big', clips: 'clips-big-calf', counts: [1, 0.72] },
  pondamus: { asset: 'mon-evo-pondamus', rig: 'big', clips: 'clips-big-quaddino', counts: [0.94, 0.62] },
  rivermaw: { asset: 'mon-evo-rivermaw', rig: 'big', clips: 'clips-big-quaddino', counts: [0.94, 0.62] },
  torrentusk: { asset: 'mon-evo-torrentusk', rig: 'big', clips: 'clips-big-quaddino', counts: [0.94, 0.62] },
  cataramus: { asset: 'mon-evo-cataramus', rig: 'big', clips: 'clips-big-quaddino', counts: [0.94, 0.62] },
  jerbolt: { asset: 'mon-evo-jerbolt', rig: 'big', clips: 'clips-big-joey', counts: [0.84, 0.62] },
  wattaby: { asset: 'mon-evo-wattaby', rig: 'big', clips: 'clips-big-roo', counts: [0.88, 0.6] },
  voltaroo: { asset: 'mon-evo-voltaroo', rig: 'big', clips: 'clips-big-roo', counts: [0.88, 0.6] },
  boomeroo: { asset: 'mon-evo-boomeroo', rig: 'big', clips: 'clips-big-roo', counts: [0.88, 0.6] },
  marsupiter: { asset: 'mon-evo-marsupiter', rig: 'big', clips: 'clips-big-roo', counts: [0.88, 0.6] },
  // the dodos of Stillhere
  'dodo-digger': { asset: 'mon-evo-dodo-digger', rig: 'big', clips: 'mon-big-frog' },
  'dodo-healer': { asset: 'mon-evo-dodo-healer', rig: 'big', clips: 'mon-big-frog' },
  'dodo-trader': { asset: 'mon-evo-dodo-trader', rig: 'big', clips: 'mon-big-frog' },
  'dodo-elder': { asset: 'mon-evo-dodo-elder', rig: 'big', clips: 'mon-big-frog' },
  'dodo-cook': { asset: 'mon-evo-dodo-cook', rig: 'big', clips: 'mon-big-frog' },
  'dodo-kid': { asset: 'mon-evo-dodo-kid', rig: 'big', clips: 'mon-big-frog' },
  'dodo-knitter': { asset: 'mon-evo-dodo-knitter', rig: 'big', clips: 'mon-big-frog' },
  'dodo-post': { asset: 'mon-evo-dodo-post', rig: 'big', clips: 'mon-big-frog' },
  'dodo-sitter': { asset: 'mon-evo-dodo-sitter', rig: 'big', clips: 'mon-big-frog' },
  'dodo-watch': { asset: 'mon-evo-dodo-watch', rig: 'big', clips: 'mon-big-frog' },
  'dodo-warden': { asset: 'mon-evo-dodo-warden', rig: 'big', clips: 'mon-big-frog' },
  // the squirrels of Acornwick; the tail and what they carry count for less
  'squirrel-door': { asset: 'mon-evo-squirrel-door', rig: 'big', clips: 'mon-big-frog', counts: [0.94, 0.7] },
  'squirrel-healer': { asset: 'mon-evo-squirrel-healer', rig: 'big', clips: 'mon-big-frog', counts: [0.94, 0.7] },
  'squirrel-trader': { asset: 'mon-evo-squirrel-trader', rig: 'big', clips: 'mon-big-frog', counts: [0.94, 0.7] },
  'squirrel-elder': { asset: 'mon-evo-squirrel-elder', rig: 'big', clips: 'mon-big-frog', counts: [0.94, 0.7] },
  'squirrel-roaster': { asset: 'mon-evo-squirrel-roaster', rig: 'big', clips: 'mon-big-frog', counts: [0.94, 0.7] },
  'squirrel-kid': { asset: 'mon-evo-squirrel-kid', rig: 'big', clips: 'mon-big-frog', counts: [0.94, 0.7] },
  'squirrel-mapper': { asset: 'mon-evo-squirrel-mapper', rig: 'big', clips: 'mon-big-frog', counts: [0.94, 0.7] },
  'squirrel-stairs': { asset: 'mon-evo-squirrel-stairs', rig: 'big', clips: 'mon-big-frog', counts: [0.94, 0.7] },
  'squirrel-guard': { asset: 'mon-evo-squirrel-guard', rig: 'big', clips: 'mon-big-frog', counts: [0.94, 0.7] },
  'squirrel-catcher': { asset: 'mon-evo-squirrel-catcher', rig: 'big', clips: 'mon-big-frog', counts: [0.94, 0.7] },
  'squirrel-warden': { asset: 'mon-evo-squirrel-warden', rig: 'big', clips: 'mon-big-frog', counts: [0.94, 0.7] },
};

interface RigClips {
  idle: string;
  walk: string;
  /** Close-range strike. */
  attack: string[];
  /** Thrown, spat or cast attacks: the body stays put and the pose sells the launch. */
  ranged: string[];
  /** Self-boosts and taunts. */
  boost: string[];
  hit: string;
  faint: string;
  celebrate: string[];
}

const RIG_CLIPS: Record<RigKind, RigClips> = {
  blob: { idle: 'Idle', walk: 'Walk', attack: ['Bite_Front'], ranged: ['Spit', 'Bite_Front'], boost: ['Jump', 'Yes'], hit: 'HitRecieve', faint: 'Death', celebrate: ['Dance', 'Jump'] },
  big: { idle: 'Idle', walk: 'Run', attack: ['Punch'], ranged: ['Cast', 'Punch'], boost: ['Yes', 'Wave'], hit: 'HitReact', faint: 'Death', celebrate: ['Wave', 'Yes'] },
  flying: { idle: 'Flying_Idle', walk: 'Fast_Flying', attack: ['Headbutt', 'Punch'], ranged: ['Punch', 'Headbutt'], boost: ['Yes'], hit: 'HitReact', faint: 'Death', celebrate: ['Yes'] },
};

/** How far the quick procedural lunge carries the body for each kind of attack. */
const LUNGE: Record<CreatureAttackStyle, number> = { melee: 1, ranged: 0.3, boost: 0.08 };

const ATTACK_DURATION = 0.46;
const HIT_DURATION = 0.42;
const FAINT_DURATION = 0.8;
/** Body size of a scale-1 creature in world units. */
const BASE_SIZE = 1.22;

interface AssetFit {
  scale: number;
  lift: number;
  shadow: number;
}

const fitCache = new Map<string, AssetFit>();
const fitBox = new THREE.Box3();
const fitSize = new THREE.Vector3();

/** Normalises every model to the same body size (wings count less than the body), feet on the ground. */
function fitAsset(look: CreatureLook, speciesScale: number): AssetFit {
  const key = `${look.asset}|${speciesScale}`;
  const cached = fitCache.get(key);
  if (cached) return cached;
  const scene = getModelAsset(look.asset).scene;
  scene.updateMatrixWorld(true);
  fitBox.setFromObject(scene);
  fitBox.getSize(fitSize);
  const [tall, long] = look.counts ?? [1, 1];
  const body = Math.max(fitSize.y * tall, fitSize.z * long, fitSize.x * (look.rig === 'flying' ? 0.6 : 0.72), 0.01);
  const target = BASE_SIZE * speciesScale;
  const scale = target / body;
  const hover = look.rig === 'flying' ? target * 0.3 : 0;
  const fit: AssetFit = {
    scale,
    lift: -fitBox.min.y * scale + hover,
    shadow: Math.min(fitSize.x * (look.rig === 'flying' ? 0.3 : 0.45), fitSize.z * 0.8 + 0.2) * scale,
  };
  fitCache.set(key, fit);
  return fit;
}

/** How deep the folds of each kind of hide are (1 = a toad's). */
const HIDE_FOLD: Record<LivingFamily, number> = { skin: 0.7, fur: 0.6, wet: 1, plant: 0.6, velvet: 0.5, stone: 1, crystal: 0.4, bone: 0.7, metal: 0.3 };

/** Wet, but no toad: a snail is smooth, and so is an axolotl. */
const SMOOTH = /olotl|volcaxol|ohmlet|coilusk|solenail|dynamollusk|galvanaut|sippling|cuppasaur|stegosaucer|delftadon|porcelarch|hippuddle|pondamus|rivermaw|torrentusk|cataramus/;

/** Models with a tail, cape or scarf that is modelled but has no bones: it swings in the shader. */
const TRAILING = /tidal|abyss|cinder|volcan|infern|tempest|maelstr|squall|umbra|eclips|duskr|garden|eden|whorlbloom|toxi|miasma|veno|tadbit|marshking|deluge|mire|nimbray|aether|zephyrion|cyclonis|strato(?!rex)|dunek|dunef|mira|scutl|gritj|canyod|mesaur|stratarex|driftb|sprayb|tradew|typhoon|medus|aurorei|glidgit|sailynx|canopard|zephard|monsoonyx|swivlet|huelisk|chromaleon|spectrazor|kaleidrax|clockoo|pendulark|olotl|volcaxol|squirrel-/;

/** Coats on computers: how long hair is (metres), and down compared with it. */
const HAIR = 0.075;
const DOWN = 0.62;
const eyeSpot = new THREE.Vector3();
const coatSpot = new THREE.Vector3();

/** How long the hair is on each square of a model's paint (1 = long, 0 = none); null when it has none at all. */
function hairOf(asset: string): ((cell: string) => number) | null {
  const { fur, down, fluff = 1 } = CREATURE_ANATOMY[asset] ?? {};
  return fur || down ? (cell) => (fur?.includes(cell) ? fluff : down?.includes(cell) ? DOWN * fluff : 0) : null;
}

/**
 * What every detailed creature needs worked out once: where its body shades itself, where its eyes are, its coat. That
 * takes a tenth to a quarter of a second, and used to stop the game when the creature walked in.
 */
function* bodySteps(asset: string, scene: THREE.Object3D): Steps {
  yield* occlusionSteps(scene);
  yield* markSteps(scene, asset);
  const hair = hairOf(asset), layers = getQualitySettings().coatLayers;
  if (!hair || !layers || !hasModelAsset(asset)) return;
  const plain = getModelAsset(asset).scene, skins: THREE.BufferGeometry[] = [];
  yield* markSteps(plain, asset);
  plain.traverse((o) => void ((o as THREE.SkinnedMesh).isSkinnedMesh && skins.push((o as THREE.SkinnedMesh).geometry)));
  for (const skin of skins) yield* coatSteps(skin, layers, hair, CREATURE_ANATOMY[asset]?.eyes);
}
/** The same for a creature that has only its plain model, one after the other. */
const plainOnes = new Set<string>();
let plainQueue = Promise.resolve();
function preparePlain(asset: string): void {
  if (plainOnes.has(asset) || !hasModelAsset(asset)) return;
  plainOnes.add(asset);
  plainQueue = plainQueue.then(() => betweenPictures(bodySteps(asset, getModelAsset(asset).scene)));
}
if (REALISTIC) prepareHighDetail((name, scene) => betweenPictures(bodySteps(name.slice('hd-'.length), scene)));

/** The coat grows on the plain model's skin: the same skeleton, far fewer triangles, and its paint says where hair is. */
function growCoat(asset: string, onto: THREE.SkinnedMesh[], family: LivingFamily, skin: CreatureSkin, layers: number): THREE.SkinnedMesh[] {
  const hair = hairOf(asset);
  if (!layers || !creatureHidesReady() || !hair) return [];
  const plain: THREE.SkinnedMesh[] = [];
  markBody(getModelAsset(asset).scene, asset);
  getModelAsset(asset).scene.traverse((o) => void ((o as THREE.SkinnedMesh).isSkinnedMesh && plain.push(o as THREE.SkinnedMesh)));
  if (plain.length !== onto.length) return [];
  const coats: THREE.SkinnedMesh[] = [];
  plain.forEach((from, i) => {
    const geo = makeCoatGeometry(from.geometry, layers, hair, CREATURE_ANATOMY[asset]?.eyes);
    if (!geo) return;
    const body = onto[i];
    const own = { ...skin, unit: restUnit(body) };
    const coat = new THREE.SkinnedMesh(geo, makeLivingMaterial(from.material as THREE.MeshStandardMaterial, { family, skin: own, coat: HAIR / own.unit }));
    coat.name = `${body.name}-coat`;
    coat.position.copy(body.position);
    coat.quaternion.copy(body.quaternion);
    coat.scale.copy(body.scale);
    coat.frustumCulled = false;
    coat.renderOrder = -1; // before the body, most of which it hides
    coat.castShadow = false;
    coat.receiveShadow = false;
    coat.bind(body.skeleton, body.bindMatrix);
    // farther away fewer layers do, and far off the painted coat is enough
    coat.onBeforeRender = (_r, _s, camera) => {
      const away = coatSpot.setFromMatrixPosition(coat.matrixWorld).distanceTo(eyeSpot.setFromMatrixPosition(camera.matrixWorld));
      if (away > 26) geo.setDrawRange(0, 0);
      else setCoatDetail(geo, away < 9 ? 0 : away < 16 ? 1 : 2);
    };
    body.parent?.add(coat);
    coats.push(coat);
  });
  return coats;
}

/** Metres in one unit of a skinned mesh's rest shape (the skeleton may scale it too). */
function restUnit(mesh: THREE.Mesh): number {
  mesh.getWorldScale(unitScale);
  const { skeleton } = mesh as THREE.SkinnedMesh;
  if (!skeleton) return unitScale.x;
  unitBone.multiplyMatrices(skeleton.bones[0].matrixWorld, skeleton.boneInverses[0]);
  return unitScale.setFromMatrixColumn(unitBone, 0).length();
}
const unitScale = new THREE.Vector3();
const unitBone = new THREE.Matrix4();

const highDetailName = (speciesId: string): string => `hd-${(LOOKS[getSpecies(speciesId).id] ?? LOOKS.emberkit).asset}`;

/** Computers wear the detailed models everywhere, phones only where a battle asks for them. */
let wearsDetail = REALISTIC && !DETAIL_IN_BATTLE;

/** Phones: builds something with the detailed models that have arrived. */
export function inDetail<T>(make: () => T): T {
  const before = wearsDetail;
  wearsDetail = true;
  try {
    return make();
  } finally {
    wearsDetail = before;
  }
}

/** Phones: fetches the two who are about to fight and lets go of everyone else; resolves when they are here, or after `capMs`. */
export function detailForFight(speciesIds: readonly string[], capMs: number): Promise<void> {
  if (!DETAIL_IN_BATTLE) return Promise.resolve();
  const names = speciesIds.map(highDetailName);
  keepOnlyDetail(names);
  return Promise.race([Promise.all(names.map(requestHighDetail)).then(() => {}), new Promise<void>((done) => setTimeout(done, capMs))]);
}

/** Phones: a fighter in its plain model whose detailed one has arrived. */
export function fightDetailReady(handle: CreatureModelHandle): boolean {
  return DETAIL_IN_BATTLE && !phoneLoad.heavy && !handle.group.userData.highDetail && hasModelAsset(highDetailName(handle.speciesId));
}

/** Computers: fetch the high-detail models of these species ahead of need (and of what they evolve into). */
export function warmCreatureDetail(speciesIds: readonly string[], withEvolution = false): void {
  if (!REALISTIC) return;
  for (const id of speciesIds) {
    if (DETAIL_IN_BATTLE) {
      preparePlain(highDetailName(id).slice('hd-'.length));
      continue;
    }
    void requestHighDetail(highDetailName(id));
    if (!hasHighDetail(highDetailName(id))) preparePlain(highDetailName(id).slice('hd-'.length));
    const next = withEvolution ? getSpecies(id).evolvesTo : undefined;
    if (next) void requestHighDetail(highDetailName(next));
  }
}

/** True while this species' high-detail model is on its way (a creature built now would get the plain one). */
export function creatureDetailPending(speciesId: string): boolean {
  return REALISTIC && !DETAIL_IN_BATTLE && highDetailPending(highDetailName(speciesId));
}

/** Resolves when this species' high-detail model has arrived or failed, or after `capMs` at the latest. */
export function whenCreatureDetail(speciesId: string, capMs: number): Promise<void> {
  if (!REALISTIC) return Promise.resolve();
  return Promise.race([requestHighDetail(highDetailName(speciesId)), new Promise<void>((done) => setTimeout(done, capMs))]);
}

/** The creature `creatureSamples` needs in detail. */
export const DETAIL_SAMPLE = 'pebblor';

/**
 * Computers: one thing in every kind of surface that creatures wear. The detailed ones are fetched one by one during
 * play, so their picture programs are made ready with these before the first of them walks in.
 */
export function creatureSamples(): THREE.Object3D[] {
  const shining = (name: string, baked: boolean): THREE.Object3D => {
    const model = instantiateModel(name);
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.material = makeLivingMaterial(mesh.material as THREE.MeshStandardMaterial, { family: 'crystal', skin: { ...creatureSkin(asset, 'water', 1), unit: 1 }, baked });
    });
    return model;
  };
  const asset = LOOKS[DETAIL_SAMPLE].asset;
  const samples = [inDetail(() => createCreatureModel(DETAIL_SAMPLE)).group, shining(asset, false)];
  if (PHONE_HIGH) samples.push(createCreatureModel(DETAIL_SAMPLE).group); // there both kinds are worn
  if (hasModelAsset(`hd-${asset}`)) samples.push(shining(`hd-${asset}`, true));
  return samples;
}

/** True when a creature built with its plain model could now be rebuilt in high detail. */
export function creatureUpgradeReady(handle: CreatureModelHandle): boolean {
  return wearsDetail && !handle.group.userData.highDetail && hasModelAsset(highDetailName(handle.speciesId));
}

if (import.meta.env.DEV) {
  (globalThis as { __pvWarm?: (ids: string[]) => Promise<unknown> }).__pvWarm = (ids) =>
    Promise.all(ids.map((id) => requestHighDetail(highDetailName(id))));
}

export function createCreatureModel(speciesId: string): CreatureModelHandle {
  const species = FOLK[speciesId] ?? getSpecies(speciesId);
  const look = LOOKS[species.id] ?? LOOKS.emberkit;
  const fit = fitAsset(look, species.scale);
  const k = species.scale;

  const group = new THREE.Group();
  group.name = `creature-${species.id}`;
  // Already sized for the field: world and battle code must not rescale by bounding box (wings would shrink it).
  group.userData.fitted = true;

  // rigRoot carries the quick procedural impulses; the skeleton animates inside it.
  const rigRoot = new THREE.Group();
  group.add(rigRoot);
  // computers: the rebuilt high-detail model when there is one (same skeleton, so the same clips play)
  const hdName = `hd-${look.asset}`;
  const hd = wearsDetail && hasModelAsset(hdName);
  const model = instantiateModel(hd ? hdName : look.asset);
  group.userData.highDetail = hd;
  // not here yet: ask for it, so the next time this creature is built it has its detail
  if (REALISTIC && wearsDetail && !hd) void requestHighDetail(hdName);
  model.scale.setScalar(fit.scale);
  model.position.y = fit.lift;
  rigRoot.add(model);

  model.updateMatrixWorld(true);
  // computers: each model learns once where its own body shades itself, and where its eyes are (geometry is shared)
  if (REALISTIC) {
    bakeCreatureOcclusion(model);
    markBody(model, look.asset);
  }
  const family = creatureFamily(look.asset, species.type);
  const skin = REALISTIC ? creatureSkin(look.asset, species.type, SMOOTH.test(look.asset) ? 0.24 : HIDE_FOLD[family]) : null;
  const eyes = skin && createEyeLife(skin);
  const bodies: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (skin) {
      // real surfaces: hide, scales, coat, leaves, rock or crystal, by what the creature is
      mesh.material = makeLivingMaterial(mesh.material as THREE.MeshStandardMaterial, { family, skin: { ...skin, unit: restUnit(mesh) }, baked: hd });
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) bodies.push(mesh as THREE.SkinnedMesh);
    } else {
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
      mat.metalness = 0;
      if (hd) {
        mat.normalScale.setScalar(1.5);
        mat.envMapIntensity = 0.8;
      } else mat.roughness = 0.78;
      applyToonShading(mat, 0.3, !hd);
      mesh.material = mat;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
  });

  if (skin) growCoat(look.asset, bodies, family, skin, getQualitySettings().coatLayers);

  const baseShadow = Math.max(0.3, fit.shadow);
  const shadowDisc = createContactShadow(baseShadow, baseShadow * 0.86);
  group.add(shadowDisc);
  if (REALISTIC) throwsLampShadow(group);

  const glowEntries = collectGlowMaterials(model);
  // Ink outline, added after the glow list so flashes only touch the real materials.
  if (!REALISTIC) addOutline(model, hd ? getModelAsset(look.asset).scene : undefined);

  // ==========================
  // SKELETAL ANIMATION
  // ==========================
  const clips = getModelAsset(look.clips ?? look.asset).clips;
  const names = RIG_CLIPS[look.rig];
  const mixer = new THREE.AnimationMixer(model);
  const action = (...wanted: string[]): THREE.AnimationAction | null => {
    const clip = findClip(clips, ...wanted);
    return clip ? mixer.clipAction(clip) : null;
  };
  const once = (a: THREE.AnimationAction | null): THREE.AnimationAction | null => {
    if (a) {
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
    return a;
  };
  const idle = action(names.idle);
  const walk = action(names.walk) ?? idle;
  const celebrate = action(...names.celebrate) ?? idle;
  const attack = once(action(...(look.weapon ? ['Weapon', ...names.attack] : names.attack)));
  const ranged = once(action(...names.ranged)) ?? attack;
  const boost = once(action(...names.boost)) ?? attack;
  const hit = once(action(names.hit));
  const faint = once(action(names.faint));

  let current: THREE.AnimationAction | null = null;
  const fadeTo = (next: THREE.AnimationAction | null, fade: number, speed = 1, restart = false): void => {
    if (!next) return;
    if (next === current && !restart) {
      next.timeScale = speed;
      return;
    }
    next.enabled = true;
    next.reset();
    next.timeScale = speed;
    next.play();
    if (current && current !== next) next.crossFadeFrom(current, fade, false);
    current = next;
  };
  const fitSpeed = (a: THREE.AnimationAction | null, seconds: number): number => (a ? a.getClip().duration / seconds : 1);

  let animState: CreatureAnimState = 'idle';
  let attackTimer = 0;
  let attackLunge = 1;
  let hitTimer = 0;
  let faintProgress = 0;
  let evolveTime = 0;
  let temper = 0; // computers: how roused the eyes look, up with every blow and slowly down again
  let manualGlowWhite = 0;
  let lastAppliedGlow = 0;
  let disposed = false;
  // Stagger idles so a herd does not breathe in unison.
  const phase = Math.random() * 10;

  // computers: steps that fit the ground covered, weight, attention and everything that hangs loose
  const motion = skin
    ? createCreatureMotion({
        kind: look.rig,
        group,
        rigRoot,
        model,
        body: bodies[0],
        mixer,
        clips: { idle, walk: look.rig === 'flying' ? null : action('Walk') ?? walk, run: look.rig === 'blob' ? null : walk, celebrate },
        size: k,
        sway: skin.sway,
        wind: skin.wind,
        gone: skin.gone,
        tail: skin.tail,
        tailWave: skin.tailWave,
        trailing: TRAILING.test(look.asset),
        hover: look.rig === 'flying' ? BASE_SIZE * k * 0.3 : 0,
      })
    : null;
  if (!motion) {
    fadeTo(idle, 0);
    if (idle) idle.time = (phase % 1) * idle.getClip().duration;
  }

  const triggerAttack = (style: CreatureAttackStyle = 'melee'): void => {
    attackTimer = ATTACK_DURATION;
    temper = 1.6;
    attackLunge = LUNGE[style];
    const clip = style === 'ranged' ? ranged : style === 'boost' ? boost : attack;
    if (motion) motion.strike(clip, ATTACK_DURATION + 0.16, attackLunge, style);
    else fadeTo(clip, 0.06, fitSpeed(clip, ATTACK_DURATION + 0.16), true);
  };

  const triggerHit = (): void => {
    hitTimer = HIT_DURATION;
    temper = 1.6;
    if (motion) motion.flinch(hit, HIT_DURATION + 0.1);
    else if (animState !== 'faint') fadeTo(hit, 0.05, fitSpeed(hit, HIT_DURATION + 0.1), true);
  };

  const setAnim = (state: CreatureAnimState): void => {
    const previous = animState;
    animState = state;
    if (state === 'attack') triggerAttack();
    else if (state === 'hit') triggerHit();
    else if (state === 'faint') {
      if (previous !== 'faint') {
        faintProgress = 0;
        if (motion) motion.fall(faint);
        else fadeTo(faint, 0.08, fitSpeed(faint, FAINT_DURATION * 0.75), true);
      }
    } else {
      faintProgress = 0;
      motion?.rise();
    }
    if (state !== 'evolve') evolveTime = 0;
  };

  const setGlowWhite = (amount: number): void => {
    manualGlowWhite = Math.max(0, Math.min(1, amount));
    if (hitTimer <= 0) {
      applyGlowWhite(glowEntries, manualGlowWhite);
      lastAppliedGlow = manualGlowWhite;
    }
  };

  // Battle body language fed from outside: lean into movement, roll into turns, squash and stretch
  let bodyPitch = 0;
  let bodyRoll = 0;
  let bodySquash = 0;
  const setBody = (pitch: number, roll: number, squash: number): void => {
    bodyPitch = pitch;
    bodyRoll = roll;
    bodySquash = squash;
    motion?.setBody(pitch, roll, squash);
  };

  const update = (dt: number, elapsed: number): void => {
    if (disposed) return;
    const safeDt = Math.min(Math.max(dt, 0), 0.1);

    let attackProgress = 0;
    if (attackTimer > 0) {
      attackTimer = Math.max(0, attackTimer - safeDt);
      attackProgress = 1 - attackTimer / ATTACK_DURATION;
      if (attackTimer === 0 && animState === 'attack') animState = 'idle';
    }

    let hitProgress = 0;
    let hitFlashWhite = 0;
    if (hitTimer > 0) {
      hitTimer = Math.max(0, hitTimer - safeDt);
      hitProgress = 1 - hitTimer / HIT_DURATION;
      // Crisp double-pulse white hit flash
      hitFlashWhite =
        hitProgress < 0.25 ? 0.6 : hitProgress < 0.45 ? 0.18 : hitProgress < 0.68 ? 0.42 : Math.max(0, (1 - hitProgress) * 0.9);
      if (REALISTIC) hitFlashWhite *= 0.05; // a real body does not turn to plaster
      if (hitTimer === 0 && animState === 'hit') animState = 'idle';
    }

    if (eyes) {
      temper = Math.max(0, temper - safeDt * 0.12);
      const shut = animState === 'faint' ? 1 : hitProgress > 0 && hitProgress < 0.7 ? 0.8 : animState === 'celebrate' ? 0.3 : 0;
      eyes.update(safeDt, { temper: Math.min(1, temper), shut, dark: Math.min(1, livingFillUniform.value * 3), gaze: motion?.gaze });
    }

    if (motion) {
      motion.update(safeDt, elapsed, { state: animState, attack: attackProgress, hit: hitProgress });
      const left = 1 - skin!.gone[0];
      const thin = Math.max(0.45, 1 - Math.max(0, motion.rise01) * 0.32) * left;
      shadowDisc.scale.set(baseShadow * thin, baseShadow * 0.86 * thin, 1);
      shadowDisc.position.set(rigRoot.position.x, 0.02, rigRoot.position.z);
      for (const mesh of bodies) mesh.castShadow = left > 0.45 && mesh.userData.farAway !== true; // see setShadowDetail in world/index.ts
    } else {
      // 1. Looping clip for the current state, once any one-shot has played out
      if (animState !== 'faint' && attackTimer <= 0 && hitTimer <= 0) {
        if (animState === 'walk') fadeTo(walk, 0.16, look.rig === 'big' ? 1.15 : 1.3);
        else if (animState === 'celebrate') fadeTo(celebrate, 0.18, 1.25);
        else fadeTo(idle, 0.2);
      }
      mixer.update(safeDt);

      // 2. Quick procedural impulses on the whole body
      let posX = 0;
      let posY = 0;
      let posZ = 0;
      let rotX = 0;
      let rotY = 0;
      let rotZ = 0;
      let scale = 1;
      let stretchY = 1;

      if (animState === 'faint') {
        faintProgress = Math.min(1, faintProgress + safeDt / FAINT_DURATION);
        const sink = Math.max(0, (faintProgress - 0.6) / 0.4);
        const ease = sink * sink;
        scale = Math.max(0.02, 1 - ease * 0.98);
        posY -= ease * 0.25 * k;
      } else if (animState === 'evolve') {
        evolveTime += safeDt;
        const spinSpeed = 2.6 + Math.min(evolveTime * 2.2, 12);
        posY += (0.24 + Math.sin(elapsed * 6.5) * 0.08) * k;
        rotY = (rigRoot.rotation.y + spinSpeed * safeDt) % (Math.PI * 2);
        const pulse = 1 + Math.sin(elapsed * 16) * 0.06;
        scale = pulse;
        stretchY = 1 / (pulse * Math.sqrt(pulse));
      } else if (animState === 'celebrate') {
        const hop = Math.abs(Math.sin((elapsed + phase) * 6.4));
        posY += hop * 0.2 * k;
      } else if (look.rig === 'flying') {
        posY += Math.sin((elapsed + phase) * 2.3) * 0.05 * k;
      }

      if (attackProgress > 0 && animState !== 'faint') {
        const reach = attackLunge;
        if (attackProgress < 0.26) {
          const t = attackProgress / 0.26;
          posZ -= t * 0.2 * k * reach;
          rotX -= t * 0.1 * reach;
        } else if (attackProgress < 0.62) {
          const t = (attackProgress - 0.26) / 0.36;
          const burst = Math.sin(t * Math.PI);
          posZ += (-0.2 * (1 - t) + burst * 0.72) * k * reach;
          posY += burst * 0.14 * k * reach;
          rotX += burst * 0.16 * reach;
        } else {
          const t = (attackProgress - 0.62) / 0.38;
          posZ -= Math.sin(t * Math.PI) * (1 - t) * 0.1 * k * reach;
        }
      }

      if (hitProgress > 0 && animState !== 'faint') {
        const decay = 1 - hitProgress;
        const knock = Math.sin(Math.min(1, hitProgress * 2.2) * Math.PI) * 0.3;
        posZ -= knock * k;
        posX += Math.sin(hitProgress * Math.PI * 10) * 0.1 * decay * k;
        rotX -= knock * 0.5;
        rotZ += Math.sin(hitProgress * Math.PI * 8) * 0.14 * decay;
      }

      let wide = 1;
      if (animState !== 'faint' && animState !== 'evolve') {
        rotX += bodyPitch;
        rotZ += bodyRoll;
        const sq = Math.max(-0.3, Math.min(0.3, bodySquash));
        stretchY *= 1 - sq;
        wide = 1 + sq * 0.5;
      }
      rigRoot.position.set(posX, posY, posZ);
      rigRoot.rotation.set(rotX, rotY, rotZ);
      rigRoot.scale.set(scale * wide, scale * stretchY, scale * wide);

      // 3. Contact shadow follows the body and thins out with height / fainting
      const heightShrink = Math.max(0.45, 1 - Math.max(0, posY) * 0.32);
      shadowDisc.scale.set(baseShadow * heightShrink * scale, baseShadow * 0.86 * heightShrink * scale, 1);
      shadowDisc.position.set(posX, 0.02, posZ);
    }

    // 4. White glow (evolution or hit flash)
    const targetGlow = Math.max(manualGlowWhite, hitFlashWhite);
    if (Math.abs(targetGlow - lastAppliedGlow) > 0.004 || (targetGlow === 0 && lastAppliedGlow !== 0)) {
      applyGlowWhite(glowEntries, targetGlow);
      lastAppliedGlow = targetGlow;
    }
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    throwsNoLampShadow(group);
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    group.removeFromParent();
    // Geometry and textures belong to the shared library; only the private materials go.
    for (const entry of glowEntries) entry.mat.dispose();
    shadowDisc.geometry.dispose();
    (shadowDisc.material as THREE.Material).dispose();
  };

  const setFocus = motion ? (target: THREE.Vector3 | null, alert = false): void => motion.setFocus(target, alert) : undefined;

  return { group, speciesId: species.id, setAnim, triggerAttack, triggerHit, setGlowWhite, setBody, setFocus, update, dispose };
}
