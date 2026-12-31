import * as THREE from 'three';
import type { NpcRole } from '../../types/game';
import { loadHair, loadPart, loadPeopleMotions, loadStrands, peopleAvailable } from './files';
import type { Extra } from './extras';
import { Person, visitor, type PersonPieces } from './person';

/** Who wears what: one outfit, one head and the dyes that make each person their own. */
export interface PersonSheet {
  sex: 'm' | 'f';
  outfit: string;
  head: string;
  /** Hair colour; everything else is cloth. */
  hair: number;
  main?: number;
  second?: number;
  /** Fur on collar or mantle. */
  fur?: number;
  hat?: 'felt' | 'knit' | 'captain' | 'cone';
  hatDye?: number;
  hatBand?: number;
  /** Something small over the clothes: a medal, flowers on the hat. */
  extra?: Extra;
  idle?: 'idle' | 'folded' | 'talking';
  scale?: number;
}

export interface PersonWish {
  isPlayer?: boolean;
  id?: string;
  role?: NpcRole;
  shirtColor: number;
  hatColor?: number;
  hairColor: number;
}

/** The world's doors, fences and creatures are built for people a touch taller than ours. */
const WORLD_SCALE = 1.1;

// the grey only lifts his painted colours a little
const HERO: PersonSheet = { sex: 'm', outfit: 'hero', head: 'hero_head', hair: 0x4a2412, main: 0xdadada };

const m = (outfit: string, head: string, hair: number, main: number, second: number, more: Partial<PersonSheet> = {}): PersonSheet => ({ sex: 'm', outfit, head, hair, main, second, ...more });
const f = (outfit: string, head: string, hair: number, main: number, second: number, more: Partial<PersonSheet> = {}): PersonSheet => ({ sex: 'f', outfit, head, hair, main, second, ...more });

const KAI = m('rival', 'kai', 0x4a2c18, 0x2a3040, 0x24406e, { idle: 'folded' });
const TESSA = f('wild_f', 'dark_f', 0x0e0b0a, 0x5e4a36, 0x4a4038, { fur: 0x4a3828, idle: 'folded', scale: 1.05 });
const NILO = m('robe_m', 'old_m', 0xdedcd6, 0x0c5a88, 0xd8d2c0, { scale: 1.02 });
const SOL = m('lord_m', 'dark_m', 0x0c0a09, 0xa82222, 0x2a2628, { idle: 'folded', scale: 1.05 });
const MERROW = m('coat_m', 'old_m', 0xa8a6a2, 0x1c3454, 0x26282e, { hat: 'captain', hatDye: 0x18283e, hatBand: 0xe8e4da });
const ZURI = f('trek_f', 'dark_f', 0x120d0b, 0xb02a26, 0x6a4a30, { idle: 'folded', scale: 0.98 });
const NIMA = f('tunic_f', 'dark_f', 0x1c1410, 0xb4452e, 0x8c7448, { hat: 'felt', hatDye: 0xc0a878, idle: 'talking' });
const LANI = f('tunic_f', 'dark_f', 0x18110d, 0x1f7f86, 0xb8a47c, { hat: 'felt', hatDye: 0xd2bc88, idle: 'talking' });
const RIO = m('trek_m', 'boy', 0xb88a48, 0x2590a4, 0xd0b48c, { idle: 'folded', scale: 0.98 });
const WREN = f('trek_f', 'girl_f', 0x7a3a1c, 0x4a7038, 0xb09a6c, { hat: 'felt', hatDye: 0xa8804a, idle: 'talking' });
const JUNO = f('tunic_f', 'girl_f', 0x9c3c16, 0xc8922a, 0x3e5c3a, { idle: 'folded', scale: 0.98 });
const DOT = f('coat_f', 'maren', 0x7a3a1e, 0x2a4a3c, 0x9c7430, { hat: 'captain', hatDye: 0x1c3228, hatBand: 0xc49a44, idle: 'talking' });
const FELIX = m('coat_m', 'boy', 0x1c1512, 0x243660, 0xb8862c, { idle: 'folded' });
const BRUNA = f('trek_f', 'maren', 0x2a1812, 0x7a4a2c, 0xc08a34, { hat: 'knit', hatDye: 0xc8882a, idle: 'talking' });
const VIKA = f('trek_f', 'girl_f', 0xb8461c, 0xb02822, 0x2c2628, { idle: 'folded', scale: 0.98 });
const NICO = m('trek_m', 'asia_m', 0x2a1c14, 0x2f8a8a, 0xc08a34, { idle: 'folded', scale: 0.98 });
const TILDA = f('guard_f', 'girl_f', 0xb8562a, 0x5a6c86, 0xc8a03a, { idle: 'folded', scale: 0.97 });
const MAGNUS = m('coat_m', 'kai', 0x2a1a14, 0x4a2468, 0x9a2634, { idle: 'folded', hat: 'cone', hatDye: 0x2c1c48, hatBand: 0xc49a44 });
const PENNY = f('coat_f', 'pale_f', 0x7a2e1a, 0x2f6b6b, 0xc88a3a, { hat: 'knit', hatDye: 0xc88a3a, idle: 'folded', scale: 0.98 });
const HUGO = m('trek_m', 'boy', 0xb98438, 0xb89a68, 0x7a4a26, { hat: 'felt', hatDye: 0x8a5a30, idle: 'folded', scale: 0.98 });
const IDA = f('trek_f', 'asia_f', 0x2a2030, 0xc02a38, 0xe6e0d2, { extra: 'medal', scale: 0.98 });
const MEDIC = 0x86b89a;
const APRON = 0xd8d2c4;

/** Everyone with a name in the world. */
export const PEOPLE: Record<string, PersonSheet> = {
  'prof-cedar': f('coat_f', 'maren', 0x86868c, 0xd4d2ca, 0x4c6474, { idle: 'talking' }),
  'rival-kai': KAI,
  'kai-summit': KAI,
  'cup-kai': KAI,
  'nurse-joya': f('dress_f', 'asia_f', 0x241a18, 0xb87886, APRON),
  'clerk-sam': m('tunic_m', 'asia_m', 0x1c1614, 0x2c5a9c, 0x4a4438, { idle: 'talking' }),
  'villager-pip': m('tunic_m', 'boy', 0x703518, 0x4a8a54, 0x5a4c3a, { scale: 0.96 }),
  'villager-elder': m('robe_m', 'old_m', 0xd2d0ca, 0x6e563c, 0x8a7c62),
  'youngster-leo': m('trek_m', 'boy', 0x3e2818, 0xb0762e, 0x8e3a38, { hat: 'knit', hatDye: 0xb03a3c, scale: 0.97 }),
  'lass-maya': f('dress_f', 'girl_f', 0x301c12, 0x6a5288, 0xb4aa96, { idle: 'talking' }),
  'bug-catcher-toby': m('trek_m', 'beard_m', 0x4a3020, 0x58783e, 0xb8a47c, { hat: 'felt', hatDye: 0x9c7a42 }),
  'gym-scout-rex': m('guard_m', 'plain_m', 0x2a2018, 0x6e5440, 0x3c3028, { idle: 'folded' }),
  'leader-brockton': TESSA,
  'cup-tessa': TESSA,
  'trail-guard': m('guard_m', 'plain_m', 0x2c201a, 0x587846, 0xb8ac88),
  'angler-nell': f('trek_f', 'girl_f', 0x5e3820, 0x3a6a90, 0xa89c84, { hat: 'felt', hatDye: 0x9c8a62 }),
  'hiker-bram': m('trek_m', 'beard_m', 0x241a14, 0x8e5422, 0x5c6a58, { hat: 'felt', hatDye: 0x5c4426 }),
  'painter-iri': f('dress_f', 'asia_f', 0x18161e, 0x8a62a8, 0xb8b0a4),
  'caretaker-ivo': m('tunic_m', 'asia_m', 0x2c201a, MEDIC, 0xb8b2a4),
  'clerk-dov': m('coat_m', 'plain_m', 0x2c201a, 0x2c5a9c, 0x38342e, { idle: 'talking' }),
  'ferry-ana': f('tunic_f', 'blond_f', 0x54341c, 0x2a8278, 0x5c5244),
  'hall-scout-pell': f('guard_f', 'asia_f', 0x18161a, 0x3a92ae, 0x1c3252, { idle: 'folded' }),
  'warden-nilo': NILO,
  'cup-nilo': NILO,
  'pass-guard': m('guard_m', 'beard_m', 0x6c2c14, 0x587846, 0x8c5c34),
  'ranger-kova': f('trek_f', 'dark_f', 0x120e0c, 0x7c5638, 0x4e5a48, { idle: 'folded' }),
  'climber-jun': m('fur_m', 'asia_m', 0x141210, 0xa8543c, 0x54483c, { fur: 0x6a5844 }),
  'medic-rue': f('dress_f', 'girl_f', 0x462c1e, MEDIC, APRON),
  'trader-pim': m('tunic_m', 'boy', 0x221a14, 0x2c5a9c, 0x5a4c3a, { idle: 'talking' }),
  'warden-sol': SOL,
  'cup-sol': SOL,
  'summit-guard': m('guard_m', 'plain_m', 0x8890a0, 0xa8b0bc, 0x42526e, { idle: 'folded' }),
  'ranger-sable': f('tunic_f', 'dark_f', 0x14100e, 0x4c7454, 0x5a5040),
  'stargazer-lune': f('robe_f', 'pale_f', 0xd0cad8, 0x3a3e84, 0x8c86ac, { hat: 'cone', hatDye: 0x2e3270, hatBand: 0xb89c50 }),
  'mountaineer-edda': f('trek_f', 'blond_f', 0x2e221c, 0x8e5422, 0x6c3c30, { hat: 'knit', hatDye: 0x7c4c2c }),
  'cup-steward': m('coat_m', 'old_m', 0xcac8c2, 0x5e2a6c, 0x2c2430, { idle: 'talking' }),
  'arena-medic': f('dress_f', 'blond_f', 0x54341c, MEDIC, APRON),
  'arena-trader': f('coat_f', 'girl_f', 0x6c381e, 0x2c7062, 0xb09448, { idle: 'talking' }),
  'cup-oriel': f('robe_f', 'blond_f', 0xc89848, 0xd0c8b0, 0xb08434, { idle: 'folded', scale: 1.04 }),
  'fan-mira': f('dress_f', 'dark_f', 0x1c1410, 0xb8583c, 0xc0b8a4, { idle: 'talking' }),
  'fan-tolly': m('tunic_m', 'asia_m', 0x141210, 0x2a8278, 0x6c5c40, { hat: 'felt', hatDye: 0xb0944c }),
  'marsh-guard': m('tunic_m', 'beard_m', 0x2c1e14, 0x44683c, 0x54483a, { idle: 'folded' }),
  'marsh-guide': f('dress_f', 'old_f', 0xb4aea2, 0x5a7670, 0xb0a894),
  'lamplighter-oren': m('robe_m', 'old_m', 0xbca878, 0x2a3066, 0xa88c48, { hat: 'cone', hatDye: 0x222858, hatBand: 0xb89c50 }),
  'wader-kesh': m('trek_m', 'asia_m', 0x442a16, 0xa85068, 0x4c6070),
  'storm-medic': f('dress_f', 'asia_f', 0x1c1816, MEDIC, APRON),
  'storm-trader': f('coat_f', 'girl_f', 0x6c381e, 0x34427a, 0xb8902c, { hat: 'captain', hatDye: 0x2a3460, hatBand: 0xb8902c, idle: 'talking' }),
  'storm-scout-wynn': f('guard_f', 'blond_f', 0xb8a070, 0x2b3c72, 0xb09c44, { idle: 'folded' }),
  'warden-vesna': f('robe_f', 'pale_f', 0xd0ccd8, 0x262c60, 0x4c4284, { scale: 1.04 }),
  'frost-captain': MERROW,
  'frost-captain-isle': MERROW,
  'frost-medic': f('fur_f', 'blond_f', 0xb08c50, MEDIC, 0x8c8474, { fur: 0xd8d2c6 }),
  'frost-trader': m('fur_m', 'beard_m', 0x2e2016, 0x74382c, 0x4c4840, { fur: 0x584838, hat: 'knit', hatDye: 0x34343a, idle: 'talking' }),
  'frost-elder': f('robe_f', 'old_f', 0xd8d6d2, 0x5a4e7c, 0xa8a4b0),
  'diver-sela': f('tunic_f', 'asia_f', 0x1c1816, 0x1c6078, 0x2c3a44),
  'skier-ylva': f('trek_f', 'blond_f', 0xc0a878, 0xb03c3c, 0xc4bcaa, { hat: 'knit', hatDye: 0xb03c3c }),
  'climber-tor': m('fur_m', 'beard_m', 0x6c3418, 0x5c4028, 0x7c5a3c, { fur: 0x5c4630, scale: 1.05 }),
  'hall-scout-iver': m('guard_m', 'plain_m', 0x1e1a1a, 0x4088a4, 0x1c3252, { idle: 'folded' }),
  // ---- the desert
  'caravan-nima': NIMA,
  'caravan-nima-oasis': NIMA,
  'oasis-medic': f('dress_f', 'girl_f', 0x18110f, MEDIC, APRON),
  'oasis-trader': m('robe_m', 'dark_m', 0x14100e, 0x24707a, 0xc0a468, { idle: 'talking' }),
  'oasis-elder': f('robe_f', 'old_f', 0xd8d6d2, 0x7a4270, 0xb8a070),
  'well-keeper-noor': f('dress_f', 'asia_f', 0x20140f, 0x2c6c98, 0xc8b890),
  'glassblower-lior': m('tunic_m', 'beard_m', 0x5a3018, 0xb87c28, 0x4a3828),
  'mapmaker-ziv': m('trek_m', 'plain_m', 0x3a2a1c, 0x4c6c40, 0xb0a078, { hat: 'felt', hatDye: 0xa08450 }),
  'potter-amal': f('tunic_f', 'maren', 0x20140f, 0x9c4426, 0x6c4c34),
  'oasis-kid-remi': m('tunic_m', 'boy', 0x2a1c14, 0xc0922c, 0x6a4c34, { scale: 0.82 }),
  'zuri-dunes': ZURI,
  'zuri-canyon': ZURI,
  'zuri-gate': ZURI,
  'dune-runner-sami': m('trek_m', 'boy', 0x14100e, 0xc0701f, 0xc8b48c),
  'falconer-hana': f('guard_f', 'blond_f', 0x18121a, 0x44607e, 0x8c6c40, { idle: 'folded' }),
  'digger-quill': m('trek_m', 'old_m', 0x8a8a86, 0x7a5c38, 0x9c8c68, { hat: 'felt', hatDye: 0xa08450 }),
  'climber-reza': m('tunic_m', 'asia_m', 0x120d0b, 0x6c3422, 0x4c4038, { idle: 'folded' }),
  'dancer-leila': f('dress_f', 'girl_f', 0x16100e, 0x6c3480, 0xc8983c, { idle: 'talking' }),
  'hall-scout-tarek': m('guard_m', 'dark_m', 0x120e0c, 0xb88424, 0x7c2c20, { idle: 'folded' }),
  'warden-azhar': m('robe_m', 'old_m', 0xe8e4da, 0xc89c38, 0xe0d4b4, { scale: 1.05 }),
  // ---- the Coral Isles
  'skipper-lani': LANI,
  'skipper-lani-isles': LANI,
  'isles-medic': f('dress_f', 'dark_f', 0x2a1a12, MEDIC, APRON),
  'isles-trader': m('tunic_m', 'dark_m', 0x14100e, 0x1f7f86, 0xb8a47c, { hat: 'felt', hatDye: 0xd2bc88, idle: 'talking' }),
  'isles-elder': m('coat_m', 'old_m', 0xd8d6d2, 0x3c5c78, 0x8c8470, { hat: 'knit', hatDye: 0x9c4a34 }),
  'net-mender-isa': f('dress_f', 'maren', 0x2a1c14, 0xb85a3c, 0xc8b890),
  'shell-seller-miko': f('tunic_f', 'asia_f', 0x18110d, 0xc49a34, 0x6c8c8c, { idle: 'talking' }),
  'boatwright-hakon': m('tunic_m', 'beard_m', 0x7a4a22, 0x5e4a3a, 0x8c6c48, { scale: 1.05 }),
  'lamp-keeper-suri': f('robe_f', 'girl_f', 0x18110d, 0x34406e, 0xc49a48),
  'isles-kid-pepe': m('tunic_m', 'boy', 0x18110d, 0xd06a3a, 0x3a6c78, { scale: 0.82 }),
  'rio-beach': RIO,
  'rio-grotto': RIO,
  'rio-gate': RIO,
  'surfer-koa': m('trek_m', 'dark_m', 0x14100e, 0xd0823a, 0x2c7c88),
  'birder-elin': f('trek_f', 'blond_f', 0xb08440, 0x5c7c50, 0xc8b88c, { hat: 'felt', hatDye: 0xa89060 }),
  'reef-warden-tia': f('guard_f', 'dark_f', 0x18110d, 0x1f7080, 0xc46a48, { idle: 'folded' }),
  'caver-bram': m('trek_m', 'plain_m', 0x4a2c18, 0x6c4a34, 0x4c5460, { hat: 'knit', hatDye: 0xc49a34 }),
  'gem-cutter-yara': f('coat_f', 'asia_f', 0x18121a, 0x5c3a7c, 0xb098c0, { idle: 'folded' }),
  'hall-diver-noa': m('guard_m', 'asia_m', 0x120d0b, 0x1c5068, 0x2c3440, { idle: 'folded' }),
  'warden-marisol': f('robe_f', 'maren', 0x181620, 0x126a78, 0xd8d0c0, { idle: 'folded', scale: 1.05 }),
  // ---- the Emerald Deep
  'pathfinder-wren': WREN,
  'pathfinder-wren-jungle': WREN,
  'jungle-medic': f('dress_f', 'dark_f', 0x18100c, MEDIC, APRON),
  'jungle-trader': m('tunic_m', 'beard_m', 0x33200f, 0xb86c28, 0x4a5a38, { hat: 'felt', hatDye: 0x54381f, idle: 'talking' }),
  'jungle-elder': f('robe_f', 'old_f', 0xe0deda, 0x5c4278, 0x6c8a5a),
  'drum-maker-tobo': m('tunic_m', 'dark_m', 0x120d0b, 0xa2462a, 0x5c452c, { idle: 'talking', scale: 1.03 }),
  'weaver-lio': m('robe_m', 'asia_m', 0x231812, 0x36767a, 0xc09a50),
  'orchid-keeper-fenna': f('dress_f', 'blond_f', 0xb88a4c, 0x9c4076, 0xb8c49a, { idle: 'talking' }),
  'bridge-builder-maro': m('trek_m', 'dark_m', 0x18110d, 0x6c5030, 0xa88c5c, { hat: 'knit', hatDye: 0xb8924e }),
  'jungle-kid-nim': m('tunic_m', 'boy', 0x8a3a18, 0xc89c34, 0x3e6448, { scale: 0.82 }),
  'juno-trail': JUNO,
  'juno-court': JUNO,
  'juno-gate': JUNO,
  'botanist-hale': m('coat_m', 'plain_m', 0x74492a, 0x54783f, 0xb8a878, { hat: 'felt', hatDye: 0xc0b080 }),
  'climber-oka': f('guard_f', 'asia_f', 0x120d0b, 0xb0502a, 0x4a4030, { idle: 'folded' }),
  'picture-hunter-mila': f('trek_f', 'maren', 0x231812, 0x44617e, 0x8c7c5c, { hat: 'felt', hatDye: 0x7a6c50, idle: 'talking' }),
  'ruin-reader-renn': m('coat_m', 'old_m', 0x92908a, 0x84745a, 0x4c4438, { hat: 'felt', hatDye: 0x5e4830 }),
  'vine-runner-adi': m('trek_m', 'boy', 0x1a120d, 0x34704e, 0xc08a34),
  'hall-keeper-sanna': f('guard_f', 'dark_f', 0x18110d, 0x2c6246, 0xb8923a, { idle: 'folded' }),
  'warden-kapok': m('robe_m', 'old_m', 0xb4b0a4, 0x3a6c38, 0xb8923a, { idle: 'folded', scale: 1.06 }),
  // ---- the Winding Vale
  'driver-dot': DOT,
  'driver-dot-tickerby': DOT,
  'vale-medic': m('coat_m', 'plain_m', 0x5c3a20, MEDIC, 0xb8b2a4),
  'vale-trader': f('coat_f', 'old_f', 0xb8b4ae, 0x7c3a2a, 0xb09448, { idle: 'talking' }),
  'clockmaker-anselm': m('robe_m', 'old_m', 0xe2e0da, 0x34466c, 0xa88a48, { hat: 'knit', hatDye: 0x6c2a28 }),
  'baker-rosa': f('dress_f', 'dark_f', 0x18110d, 0xb0503a, 0xd8ccb0, { idle: 'talking', scale: 1.02 }),
  'lamplighter-otto': m('trek_m', 'beard_m', 0x7a7672, 0x30343e, 0xb88c3a, { hat: 'felt', hatDye: 0x2a2c34 }),
  'station-master-finn': m('coat_m', 'asia_m', 0x1a1512, 0x24344e, 0x26282e, { hat: 'captain', hatDye: 0x7c2420, hatBand: 0xc49a44, idle: 'folded' }),
  'window-washer-bo': m('tunic_m', 'plain_m', 0x8a5a2c, 0x4a7f9c, 0x5c4c38, { hat: 'knit', hatDye: 0xc09a3c }),
  'vale-kid-tess': f('tunic_f', 'girl_f', 0x9c4a1c, 0xc0862c, 0x4a5c70, { scale: 0.82 }),
  'felix-fields': FELIX,
  'felix-foundry': FELIX,
  'felix-hall': FELIX,
  'cog-polisher-emil': m('tunic_m', 'boy', 0xb08440, 0x8c5a2c, 0x3c4450, { hat: 'knit', hatDye: 0x3c4450 }),
  'mill-keeper-berta': f('dress_f', 'blond_f', 0xb89048, 0x4c6c8c, 0xe0d8c4, { hat: 'felt', hatDye: 0xc8b078, scale: 1.02 }),
  'scrap-collector-juri': m('trek_m', 'dark_m', 0x14100e, 0x6c4a30, 0x7c5a34, { hat: 'felt', hatDye: 0x4a3a2c }),
  'stoker-hanne': f('guard_f', 'maren', 0x3a1c12, 0x7c3422, 0x2a2a30, { idle: 'folded' }),
  'hammer-smith-boris': m('guard_m', 'beard_m', 0x231812, 0x4a4038, 0x8c4428, { idle: 'folded', scale: 1.08 }),
  'bell-ringer-cleo': f('tunic_f', 'asia_f', 0x18121a, 0x5c4480, 0xb8923a),
  'warden-horatia': f('robe_f', 'old_f', 0xe6e4de, 0x1e2c58, 0xb8902c, { idle: 'folded', scale: 1.05 }),
  // ---- Mount Mumble
  'tunnel-guide-bruna': BRUNA,
  'tunnel-guide-bruna-scoria': BRUNA,
  'volcano-medic': m('coat_m', 'plain_m', 0xb8904c, MEDIC, APRON),
  'volcano-trader': f('dress_f', 'old_f', 0xb4b2ac, 0xa84a2a, 0xd0c4b0, { idle: 'talking' }),
  'mountain-listener-ambra': f('robe_f', 'old_f', 0xe4e2de, 0x6a3a5a, 0xa08a60),
  'egg-cook-mette': f('dress_f', 'blond_f', 0xc89a44, 0xd0b888, 0xa84a2c, { idle: 'talking', scale: 1.02 }),
  'roof-gardener-lisbet': f('trek_f', 'blond_f', 0xa04818, 0x4a7a3c, 0xb8a478, { hat: 'felt', hatDye: 0xc0a870 }),
  'volcano-kid-timo': m('tunic_m', 'boy', 0x3a2418, 0xc04028, 0x3a4a5a, { scale: 0.82 }),
  'bath-keeper-onni': m('robe_m', 'old_m', 0xb4b0a8, 0x2f8296, 0xe0d8c8, { idle: 'talking' }),
  'vika-springs': VIKA,
  'vika-glass': VIKA,
  'vika-crater': VIKA,
  'ash-sweeper-nils': m('tunic_m', 'plain_m', 0x6a4a2c, 0x6e6e74, 0x3a3a40, { hat: 'knit', hatDye: 0x3a3a3e }),
  'spring-painter-ines': f('tunic_f', 'dark_f', 0x20140f, 0x2f8c9c, 0xc8602c, { hat: 'felt', hatDye: 0xb84a28 }),
  'fire-walker-teo': m('trek_m', 'dark_m', 0x14100e, 0xc88430, 0x6c3422, { idle: 'folded' }),
  'lava-fisher-rurik': m('trek_m', 'beard_m', 0xa8a094, 0x46566a, 0x7c6238, { hat: 'felt', hatDye: 0x6c5430 }),
  'glass-walker-dunya': f('guard_f', 'asia_f', 0x14100e, 0x2c2c40, 0x5c4088, { idle: 'folded' }),
  'crater-keeper-solveig': f('guard_f', 'blond_f', 0xc8b078, 0x7c3024, 0xb8863a, { idle: 'folded' }),
  'warden-brann': m('fur_m', 'beard_m', 0x8a3f18, 0x7c281c, 0x3a2c26, { fur: 0x4a423c, idle: 'folded', scale: 1.07 }),
  // ---- Umber Hollow (the moles of the village are in data/folk.ts)
  'nico-wood': NICO,
  'nico-lake': NICO,
  'nico-ring': NICO,
  'mushroom-picker-wilma': f('dress_f', 'old_f', 0xd8d4cc, 0x7c4e6e, 0xb8a890, { hat: 'felt', hatDye: 0xb43a2c }),
  'echo-singer-lina': f('tunic_f', 'girl_f', 0x8a3a1c, 0xb85a78, 0xd8c8a8, { idle: 'talking' }),
  'drip-counter-edda': f('coat_f', 'maren', 0x7a7470, 0x4a6a7a, 0xc8bca4, { hat: 'felt', hatDye: 0xc8bca4, idle: 'folded' }),
  'cave-swimmer-marlo': m('tunic_m', 'dark_m', 0x1c1410, 0x2f72a8, 0xc8b48c, { idle: 'folded' }),
  'warden-isolde': f('fur_f', 'pale_f', 0xdcdee2, 0x7ea8c4, 0xb8c4d0, { fur: 0xe4e6ea, idle: 'folded', scale: 1.05 }),
  // ---- Loftwhistle (the goats of the castle are in data/folk.ts)
  'tilda-spans': TILDA,
  'tilda-gardens': TILDA,
  'tilda-hall': TILDA,
  'marble-polisher-otis': m('tunic_m', 'dark_m', 0x2a1c14, 0xb8a684, 0x5c4028, { idle: 'folded' }),
  'cloud-fisher-cormac': m('coat_m', 'beard_m', 0xa85a2a, 0x2f6288, 0x8a7038, { hat: 'knit', hatDye: 0xc8a03a }),
  'ice-sculptor-anouk': f('fur_f', 'asia_f', 0x1e1a20, 0x4a7aa4, 0x8a94a4, { fur: 0xe8e4dc, idle: 'folded' }),
  'flag-seamstress-philippa': f('dress_f', 'maren', 0x5a3a2a, 0xa83a4a, 0x2f56a8, { idle: 'talking' }),
  // ---- Merrymoor (the raccoons of the park are in data/folk.ts)
  'magnus-midway': MAGNUS,
  'magnus-meadow': MAGNUS,
  'magnus-ring': MAGNUS,
  'ring-tosser-greta': f('dress_f', 'pale_f', 0xc08a4a, 0xb83228, 0xd8c08a, { hat: 'felt', hatDye: 0xd8b872, idle: 'talking' }),
  'floss-spinner-mirek': m('tunic_m', 'beard_m', 0x6a4028, 0xc06a8c, 0xe0d8cc, { idle: 'talking', scale: 1.03 }),
  'coaster-tester-rudi': m('trek_m', 'plain_m', 0x9a5426, 0x3468a0, 0xc0902c, { idle: 'folded' }),
  'stilt-walker-lena': f('tunic_f', 'dark_f', 0x18110d, 0x2f8a78, 0xb84a30, { idle: 'folded', scale: 1.1 }),
  // ---- Pagewood (the owls of Hushwick are in data/folk.ts)
  'penny-row': PENNY,
  'penny-glade': PENNY,
  'penny-page': PENNY,
  'bookworm-bette': f('tunic_f', 'asia_f', 0x241a18, 0x6a4a7a, 0xc8b48c, { idle: 'talking' }),
  'overdue-oscar': m('trek_m', 'asia_m', 0x3a2618, 0x5a6a4a, 0x8a6a42, { hat: 'knit', hatDye: 0x7a2c34 }),
  'leaf-presser-linnea': f('dress_f', 'blond_f', 0xd0a858, 0x8a3420, 0xc8a05a, { hat: 'felt', hatDye: 0xb8863a, idle: 'talking' }),
  'crossword-casimir': m('coat_m', 'old_m', 0xc8c6c2, 0x34383f, 0xd8d4ca, { idle: 'folded' }),
  // ---- Yesterdale (the dodos of Stillhere are in data/folk.ts)
  'hugo-deep': HUGO,
  'hugo-skeleton': HUGO,
  'hugo-step': HUGO,
  'fern-counter-ilse': f('dress_f', 'maren', 0x6a4a2a, 0x4a7a3e, 0xd8c08a, { hat: 'felt', hatDye: 0xd8c088, idle: 'talking' }),
  'monster-painter-paolo': m('tunic_m', 'dark_m', 0x1c1614, 0x2f5f92, 0xb83434, { hat: 'knit', hatDye: 0xb83434, idle: 'talking' }),
  'bone-polisher-bruno': m('tunic_m', 'beard_m', 0x5a5a60, 0x75588a, 0xe4dccb, { idle: 'folded', scale: 1.05 }),
  'tar-wader-tuula': f('trek_f', 'blond_f', 0xdcc890, 0xc08a2c, 0x2f6b6b, { hat: 'knit', hatDye: 0x2f6b6b, idle: 'talking' }),
  // ---- the First Tree (the squirrels of Acornwick are in data/folk.ts)
  'ida-foot': IDA,
  'ida-crown': IDA,
  'ida-nest': IDA,
  'ripple-reader-selma': f('tunic_f', 'dark_f', 0x2a1c18, 0x2f6f80, 0xd8c8a0, { hat: 'felt', hatDye: 0xe0d0a8, hatBand: 0x2f6f80 }),
  'pebble-skipper-jonne': m('trek_m', 'boy', 0xd8b878, 0xa85a36, 0x3a4a6a, { hat: 'knit', hatDye: 0x3a4a6a, idle: 'talking' }),
  'hat-maker-rosalba': f('dress_f', 'pale_f', 0x7a4020, 0xb8406c, 0xe0b060, { hat: 'felt', hatDye: 0xe0a038, hatBand: 0xb8406c, extra: 'flowers', idle: 'talking' }),
  'sunbather-ingo': m('tunic_m', 'plain_m', 0xb87a3a, 0xd86a40, 0xe0d098, { hat: 'felt', hatDye: 0xe8d898, hatBand: 0xd86a40, idle: 'folded' }),
  'wing-tester-amadou': m('trek_m', 'dark_m', 0x1c1614, 0x447ea2, 0xd8ccb0, { idle: 'folded' }),
};

export function sheetFor(w: PersonWish): PersonSheet | null {
  if (w.isPlayer) return HERO;
  const known = w.id ? PEOPLE[w.id] : undefined;
  if (known) return known;
  // someone new without a costume of their own yet: plain clothes in their colours
  return m('tunic_m', 'plain_m', w.hairColor, w.shirtColor, 0x5a4c3a);
}

const failed = new Set<string>();
let ready: Map<string, PersonPieces> | null = null;

export async function gatherPerson(w: PersonWish, sheet: PersonSheet): Promise<PersonPieces> {
  const [outfit, head, hair, fur, hat, strands, motions] = await Promise.all([
    loadPart(sheet.outfit),
    loadPart(sheet.head),
    loadHair(`${sheet.head}-hair`),
    sheet.fur === undefined ? null : loadHair(`${sheet.outfit}-fur`),
    sheet.hat ? loadPart(`hat_${sheet.hat}`) : null,
    loadStrands(),
    loadPeopleMotions(),
  ]);
  const colour = (hex: number | undefined): THREE.Color | undefined => (hex === undefined ? undefined : new THREE.Color(hex));
  return {
    sex: sheet.sex,
    outfit,
    head,
    hair,
    fur,
    furColour: colour(sheet.fur),
    hat,
    hatDyes: { main: colour(sheet.hatDye), second: colour(sheet.hatBand) },
    hatTilt: sheet.hat === 'cone' ? 0.16 : 0.1,
    extra: sheet.extra,
    strands,
    motions,
    dyes: { main: colour(sheet.main), second: colour(sheet.second), hair: colour(sheet.hair) },
    scale: WORLD_SCALE * (sheet.scale ?? 1),
    idle: sheet.idle ?? 'idle',
    offset: w.isPlayer ? 0 : ((w.id ?? '').length * 0.137) % 1,
    isPlayer: w.isPlayer === true,
    stance: /^(robe|dress)/.test(sheet.outfit) ? 0.7 : /^(coat|fur_f)/.test(sheet.outfit) ? 0.6 : 0.58,
  };
}

/** The hero must be there from the first picture; everyone else may arrive later. */
export async function loadHero(): Promise<void> {
  if (!peopleAvailable()) return;
  try {
    ready = new Map([['player', await gatherPerson({ isPlayer: true, shirtColor: 0, hairColor: 0 }, HERO)]]);
  } catch (err) {
    failed.add('player');
    console.warn('The realistic hero could not load; keeping the simple figure.', err);
  }
}

/** Files are fetched for people within this many metres of the player. */
const NEAR = 95;
const spot = new THREE.Vector3();

/** With a slow connection the simple figure stands in after this many milliseconds. */
const PATIENCE = 8000;

/**
 * Hands over the realistic body once its files are here. `standIn` is called when they are missing or slow.
 * Returns what to call now and then until that happens, or null when there is nothing to wait for.
 */
export function whenPersonReady(w: PersonWish, place: THREE.Object3D, use: (person: Person) => void, standIn: () => void): (() => void) | null {
  if (!peopleAvailable() || w.role === 'legend') return null;
  if (w.isPlayer) {
    const have = ready?.get('player');
    if (have) use(new Person(have));
    return null;
  }
  const sheet = sheetFor(w);
  if (!sheet) return null;
  let asked = false;
  return () => {
    if (asked) return;
    place.getWorldPosition(spot);
    if (spot.distanceToSquared(visitor) > NEAR * NEAR) return;
    asked = true;
    const slow = setTimeout(standIn, PATIENCE);
    gatherPerson(w, sheet)
      .then((pieces) => {
        clearTimeout(slow);
        use(new Person(pieces));
      })
      .catch((err) => {
        clearTimeout(slow);
        standIn();
        const name = `${sheet.outfit}/${sheet.head}`;
        if (!failed.has(name)) console.warn(`A realistic person (${name}) could not load; keeping the simple figure.`, err);
        failed.add(name);
      });
  };
}
