import type { ElementType, GameState, ItemId } from '../types/game';
import { CREATURES, getEvolutionStage, getSpecies } from './creatures';

/*
 * Side quests: errands that people around the valley hand out. Progress is read straight from the
 * save (creatures bonded with, trainers beaten), so a quest never misses something that happened
 * before it was taken: talking to the giver again is enough to collect the reward.
 */

export type QuestGoal =
  /** Bond with this many different species. */
  | { kind: 'caught'; count: number }
  /** Bond with this many different species of one element. */
  | { kind: 'caught-type'; type: ElementType; count: number }
  /** Bond with each of these species. */
  | { kind: 'caught-species'; speciesIds: string[] }
  /** Bond with this many different species of an evolution stage (2 = middle, 3 = final form). */
  | { kind: 'caught-stage'; stage: number; count: number }
  /** Beat every one of these trainers. */
  | { kind: 'defeated'; trainerIds: string[] };

export interface QuestDefinition {
  id: string;
  title: string;
  /** NPC id of the person who hands the quest out and pays the reward. */
  giverId: string;
  /** Where the giver stands, for the quest log. */
  place: string;
  /** One line for the quest log. */
  summary: string;
  /** Unlocks once the player holds this crest, has finished the story, or has finished another quest. */
  requires?: { crest?: string; story?: boolean; quest?: string };
  goal: QuestGoal;
  intro: string[];
  reminder: string;
  done: string[];
  reward: { coins: number; items?: Partial<Record<ItemId, number>> };
}

export const QUESTS: readonly QuestDefinition[] = [
  {
    id: 'pip-field-notes',
    title: 'Field Notes',
    giverId: 'villager-pip',
    place: 'Crossroads Town',
    summary: 'Bond with 5 different creatures.',
    goal: { kind: 'caught', count: 5 },
    intro: [
      "I'm filling a notebook with every creature in the valley, but they keep running away from me!",
      'Could you bond with five different kinds? Then come and tell me all about them.',
    ],
    reminder: 'How is the notebook coming along? Five different kinds, remember!',
    done: ['Five kinds! Look at all these notes... You are a natural.', 'Here, take these seeds. They will help you bond with even more.'],
    reward: { coins: 500, items: { 'capture-orb': 5 } },
  },
  {
    id: 'arthur-trail-trials',
    title: 'Trail Trials',
    giverId: 'villager-elder',
    place: 'Crossroads Town',
    summary: 'Beat Hiker Leo, Painter Maya and Naturalist Toby.',
    goal: { kind: 'defeated', trainerIds: ['youngster-leo', 'lass-maya', 'bug-catcher-toby'] },
    intro: [
      'Every Warden started out on these trails. Before you climb to Stonecrest Hall, test yourself on the locals.',
      'Beat Hiker Leo and Painter Maya on the Meadow Trail, and Naturalist Toby in Sunlit Forest.',
    ],
    reminder: 'Leo and Maya wait on the Meadow Trail, Toby in Sunlit Forest. Beat all three.',
    done: ['All three! The trails have taught you well.', 'Take these tonics for the road ahead.'],
    reward: { coins: 700, items: { potion: 3 } },
  },
  {
    id: 'osk-growing-up',
    title: 'Growing Up',
    giverId: 'trail-guard',
    place: 'Crossroads Town',
    summary: 'Raise a partner until it evolves.',
    requires: { crest: 'Stone Crest' },
    goal: { kind: 'caught-stage', stage: 2, count: 1 },
    intro: [
      'A creature that trusts you grows with you. Keep the same partners in your team and they will evolve.',
      'Show me a partner that has grown into its second form, and I will make it worth your while.',
    ],
    reminder: 'Still waiting on that evolution. Keep your favourite in the lead and keep battling!',
    done: ['Look how much it has grown! You two make a fine team.', 'These Star Seeds bond with stronger creatures. Use them well.'],
    reward: { coins: 800, items: { 'super-orb': 2 } },
  },
  {
    id: 'ana-water-folk',
    title: 'Something in the Water',
    giverId: 'ferry-ana',
    place: 'Tidewater Town',
    summary: 'Bond with 4 different water creatures.',
    requires: { crest: 'Stone Crest' },
    goal: { kind: 'caught-type', type: 'water', count: 4 },
    intro: [
      'My ferry passengers keep asking which creatures live in the lake. I never know what to tell them!',
      'Bond with four different water creatures. Rainy days are the best time to look.',
    ],
    reminder: 'Four different water creatures, please. They love the rain.',
    done: ['Now I have real answers for my passengers. Thank you!', 'A ferry ticket is not much use to you, so take these instead.'],
    reward: { coins: 1200, items: { 'super-orb': 3 } },
  },
  {
    id: 'tamsin-fire-watch',
    title: 'Fire Watch',
    giverId: 'pass-guard',
    place: 'Tidewater Town',
    summary: 'Bond with 3 different fire creatures.',
    requires: { crest: 'Tide Crest' },
    goal: { kind: 'caught-type', type: 'fire', count: 3 },
    intro: [
      'Ember Pass is open to you now. Fire creatures roam it, and some are wandering a little too close to town.',
      'Bond with three different fire creatures so I know who is out there. Night is when most of them come out.',
    ],
    reminder: 'Three different fire creatures. Check Ember Pass, especially after dark.',
    done: ['That puts my mind at ease. The pass is in good hands.', 'Here, Grand Tonics for the climb to Ember Hall.'],
    reward: { coins: 1500, items: { 'super-potion': 3 } },
  },
  {
    id: 'willa-marsh-lights',
    title: 'Marsh Lights',
    giverId: 'marsh-guide',
    place: 'Mistfen Marsh',
    summary: 'Bond with a Sparkspore and a Mirelet.',
    requires: { crest: 'Ember Crest' },
    goal: { kind: 'caught-species', speciesIds: ['sparkspore', 'mirelet'] },
    intro: [
      'The little glowing mushrooms and the pink newts are the heart of this marsh.',
      'Bond with one of each, a Sparkspore and a Mirelet, and you will understand why I never leave.',
    ],
    reminder: 'A Sparkspore and a Mirelet. Both hide in the tall grass by the pools.',
    done: ['They suit you! The marsh has accepted you.', 'Take these. Vesna will not go easy on you.'],
    reward: { coins: 1800, items: { 'super-orb': 3, 'super-potion': 2 } },
  },
  {
    id: 'sable-final-forms',
    title: 'Final Forms',
    giverId: 'ranger-sable',
    place: 'Starfall Plateau',
    summary: 'Bond with 3 different creatures in their final form.',
    requires: { story: true },
    goal: { kind: 'caught-stage', stage: 3, count: 3 },
    intro: [
      'Only the strongest bonds reach a final form. Raise them yourself, or find them in the far corner of this plateau.',
      'Show me three different final forms, champion.',
    ],
    reminder: 'Three different final forms. Raise them or find them, either way works.',
    done: ['Three final forms. The valley has not seen a trainer like you in a long time.', 'You have earned the plateau rangers\' best supplies.'],
    reward: { coins: 3000, items: { 'super-orb': 5, 'super-potion': 5 } },
  },
  {
    id: 'pip-full-notebook',
    title: 'A Fuller Notebook',
    giverId: 'villager-pip',
    place: 'Crossroads Town',
    summary: 'Bond with 30 different creatures.',
    requires: { quest: 'pip-field-notes' },
    goal: { kind: 'caught', count: 30 },
    intro: [
      'My notebook is getting thick, but there are so many pages left.',
      'Thirty different kinds. That is my dream. Do you think you can do it?',
    ],
    reminder: 'Thirty different kinds for the notebook! Check the Field Guide to see where the others live.',
    done: ['Thirty! My notebook is the best in the valley, thanks to you.', 'Take my savings. You earned every coin.'],
    reward: { coins: 2500, items: { 'super-orb': 5 } },
  },
  {
    id: 'noor-oasis-friends',
    title: 'Oasis Friends',
    giverId: 'well-keeper-noor',
    place: 'Sunwell Oasis',
    summary: 'Bond with a Dunekit and a Scutlet.',
    requires: { crest: 'Ember Crest' },
    goal: { kind: 'caught-species', speciesIds: ['dunekit', 'scutlet'] },
    intro: [
      'Two little ones used to drink here every evening, a Dunekit and a Scutlet. Lately they stay out in the sand.',
      'Bond with one of each and bring them by, so I know they are well.',
    ],
    reminder: 'A Dunekit and a Scutlet. Look in the dry grass of the Amber Dunes.',
    done: ['Look at them drink! They missed the water as much as I missed them.', 'Take these, traveller. The desert pays its debts.'],
    reward: { coins: 1800, items: { 'super-orb': 3, 'super-potion': 2 } },
  },
  {
    id: 'ziv-canyon-map',
    title: 'The Twelfth Map',
    giverId: 'mapmaker-ziv',
    place: 'Sunwell Oasis',
    summary: 'Beat Canyon Climber Reza and Fossil Digger Quill.',
    requires: { crest: 'Ember Crest' },
    goal: { kind: 'defeated', trainerIds: ['climber-reza', 'digger-quill'] },
    intro: [
      'My twelfth map is missing Echo Canyon. Reza and Quill know every stone in there, and they only talk to people who beat them.',
      'Beat them both and I can finally finish it.',
    ],
    reminder: 'Reza and Quill, both in Echo Canyon, east of the dunes.',
    done: ['So that is where the stone arch goes! The map is finished. Until the wind changes, anyway.', 'Here is your share.'],
    reward: { coins: 2000, items: { 'super-potion': 4 } },
  },
  {
    id: 'lior-lightning-glass',
    title: 'Lightning Glass',
    giverId: 'glassblower-lior',
    place: 'Sunwell Oasis',
    summary: 'Bond with a Hexlet and a Toastail.',
    requires: { crest: 'Ember Crest' },
    goal: { kind: 'caught-species', speciesIds: ['hexlet', 'toastail'] },
    intro: [
      'Fire melts the sand and lightning gives it its shape. With a Toastail and a Hexlet I could make a lamp nobody has seen before.',
      'Bond with one of each. Hexlets only come out after dark.',
    ],
    reminder: 'A Toastail for the fire and a Hexlet for the lightning. Look for the Hexlet at night.',
    done: ['Easy now, little one, just a small spark... There! Is it not beautiful?', 'The first lamp stays here, but these are for you.'],
    reward: { coins: 2200, items: { 'super-orb': 4 } },
  },
  {
    id: 'tamar-grown-ones',
    title: 'The Grown Ones',
    giverId: 'oasis-elder',
    place: 'Sunwell Oasis',
    summary: 'Bond with a Miravix, a Canyodon and a Scorchimp.',
    requires: { quest: 'noor-oasis-friends' },
    goal: { kind: 'caught-species', speciesIds: ['miravix', 'canyodon', 'scorchimp'] },
    intro: [
      'You brought Noor her little ones. When I was young, their elders walked right up to this pool.',
      'A Miravix, a Canyodon and a Scorchimp. Raise them or find them, and let me see them once more.',
    ],
    reminder: 'A Miravix, a Canyodon and a Scorchimp. They grow up from Duneflit, Gritjaw and Blazoon.',
    done: ['There they are. Just as I remember them.', 'Thank you, child. This has been in my family for a long time. Now it is yours.'],
    reward: { coins: 3500, items: { 'super-orb': 6, 'super-potion': 4 } },
  },
  {
    id: 'isa-shiny-threads',
    title: 'Shiny Threads',
    giverId: 'net-mender-isa',
    place: 'Coralhaven',
    summary: 'Bond with a Pipuff and an Atollet.',
    requires: { crest: 'Sun Crest' },
    goal: { kind: 'caught-species', speciesIds: ['pipuff', 'atollet'] },
    intro: [
      'A Pipuff has stolen my silver thread, and an Atollet is wearing the rest of it as a hat. I would like to have a word with them.',
      'Bond with one of each and bring them here. I am not even angry. I just want to see the hat.',
    ],
    reminder: 'A Pipuff and an Atollet. Both live in the tall beach grass of Palm Shallows.',
    done: ['Oh, look at that. It suits it better than it suited my nets.', 'Keep the thread, little one. And you, keep these.'],
    reward: { coins: 2600, items: { 'super-orb': 4, 'super-potion': 2 } },
  },
  {
    id: 'suri-harbour-lights',
    title: 'Harbour Lights',
    giverId: 'lamp-keeper-suri',
    place: 'Coralhaven',
    summary: 'Bond with a Blinkjel and a Lampelle.',
    requires: { crest: 'Sun Crest' },
    goal: { kind: 'caught-species', speciesIds: ['blinkjel', 'lampelle'] },
    intro: [
      'My grandmother wrote down the blinks of the reef jellies. One is yes, two is no, and then there is a page missing.',
      'Bond with a Blinkjel and a Lampelle, and maybe they will tell us the rest. They come up after dark.',
    ],
    reminder: 'A Blinkjel from the reef and a Lampelle from the Grotto. Try it at night.',
    done: ['Three blinks... three blinks means "again"! All these years they only wanted us to keep playing.', 'Here, for the best page in the whole book.'],
    reward: { coins: 2800, items: { 'super-orb': 5 } },
  },
  {
    id: 'hakon-crystal-keel',
    title: 'The Crystal Keel',
    giverId: 'boatwright-hakon',
    place: 'Coralhaven',
    summary: 'Beat Cave Explorer Bram and Gem Cutter Yara.',
    requires: { crest: 'Sun Crest' },
    goal: { kind: 'defeated', trainerIds: ['caver-bram', 'gem-cutter-yara'] },
    intro: [
      'I am building a boat with a crystal in its keel, so that it always finds the way home. Bram knows where the right one grows, and Yara knows how to cut it.',
      'They only help people who beat them. I build boats. You see my problem.',
    ],
    reminder: 'Bram and Yara, both in Whisper Grotto, under the rock north of Palm Shallows.',
    done: ['That is the one. Hold it up to the light... there, it is pointing at the village already!', 'The boat will carry your name. Somewhere small, near the bottom.'],
    reward: { coins: 3000, items: { 'super-potion': 5 } },
  },
  {
    id: 'tomas-old-friends',
    title: 'A Friend With a Shell',
    giverId: 'isles-elder',
    place: 'Coralhaven',
    summary: 'Bond with a Reefgard, a Geodermit and a Medusine.',
    requires: { quest: 'isa-shiny-threads' },
    goal: { kind: 'caught-species', speciesIds: ['reefgard', 'geodermit', 'medusine'] },
    intro: [
      'When I was a boy my boat turned over, far out, at night. A Medusine showed the way, a Reefgard carried me, and a Geodermit gave me its cave to sleep in.',
      'I never thanked them. Bring me their grandchildren, and I will do it properly.',
    ],
    reminder: 'A Reefgard, a Geodermit and a Medusine. They grow up from Shoalback, Quartzclaw and Lampelle.',
    done: ['Thank you. All three of you. It took me sixty years, but there it is.', 'I found this pearl that same night. It has waited long enough for the right pocket.'],
    reward: { coins: 4500, items: { 'super-orb': 8, 'super-potion': 5 } },
  },
  {
    id: 'tobo-lost-beat',
    title: 'The Lost Beat',
    giverId: 'drum-maker-tobo',
    place: 'Lianaford',
    summary: 'Bond with a Nibseed and a Podrum.',
    requires: { crest: 'Pearl Crest' },
    goal: { kind: 'caught-species', speciesIds: ['nibseed', 'podrum'] },
    intro: [
      'My father knew a beat that made the whole village dance. He took it with him. Only the forest still remembers it.',
      'Bond with a Nibseed and a Podrum and bring them here. If they play it for me, I will write it down this time.',
    ],
    reminder: 'A Nibseed and a Podrum. Follow the drumming in the Emerald Tangle.',
    done: ['Boom, ba-da-boom, ba-DA... that is it. That is it! Excuse me, I have something in my eye.', 'Take this. And stay for the dance!'],
    reward: { coins: 3000, items: { 'super-orb': 4, 'super-potion': 3 } },
  },
  {
    id: 'fenna-rainbow-orchid',
    title: 'The Rainbow Orchid',
    giverId: 'orchid-keeper-fenna',
    place: 'Lianaford',
    summary: 'Bond with a Swivlet and a Huelisk.',
    requires: { crest: 'Pearl Crest' },
    goal: { kind: 'caught-species', speciesIds: ['swivlet', 'huelisk'] },
    intro: [
      'I have one orchid that refuses to bloom. I think it is shy. It has never seen a colour that it liked.',
      'Bond with a Swivlet and a Huelisk and show it to them. I mean, show them to it.',
    ],
    reminder: 'A Swivlet and a Huelisk. Look twice at anything that is too colourful.',
    done: ['It opened! Look, it is copying the stripes. Now they are both showing off.', 'You may smell it. Once. And these are for you.'],
    reward: { coins: 3200, items: { 'super-orb': 5 } },
  },
  {
    id: 'maro-bridge-ropes',
    title: 'Stronger Ropes',
    giverId: 'bridge-builder-maro',
    place: 'Lianaford',
    summary: 'Beat Tree Climber Oka and Picture Hunter Mila.',
    requires: { crest: 'Pearl Crest' },
    goal: { kind: 'defeated', trainerIds: ['climber-oka', 'picture-hunter-mila'] },
    intro: [
      'The long bridge needs new ropes. The best vines hang behind the falls, and only Oka can climb there. And Mila sits on my good ladder.',
      'They only listen to people who beat them. I build bridges. I do not burn them.',
    ],
    reminder: 'Oka is by the falls, west of the Tangle. Mila is in Orchid Hollow, on the east side.',
    done: ['Vines as thick as my arm, and my ladder! Now three elephants can cross. Well, two and a half.', 'For you. Anybody who mends a bridge walks on it for free. Everybody else does too, but still.'],
    reward: { coins: 3400, items: { 'super-potion': 6 } },
  },
  {
    id: 'iva-three-guardians',
    title: 'Three Who Guard',
    giverId: 'jungle-elder',
    place: 'Lianaford',
    summary: 'Bond with a Cacaboom, a Mossodon and a Canopard.',
    requires: { quest: 'tobo-lost-beat' },
    goal: { kind: 'caught-species', speciesIds: ['cacaboom', 'mossodon', 'canopard'] },
    intro: [
      'On the oldest wall of the temple there are three beasts. One drums, one carries, one flies without wings. Under them it says: friends.',
      'I am too old for the long bridge now. Bring them to me, so that I can see them once with my own eyes.',
    ],
    reminder: 'A Cacaboom, a Mossodon and a Canopard. They grow up from Podrum, Elefern and Sailynx.',
    done: ['There they are. Exactly as on the wall. Whoever carved that knew them, and loved them.', 'My grandmother left me this, for the day it would make sense. It makes sense now.'],
    reward: { coins: 5000, items: { 'super-orb': 9, 'super-potion': 6 } },
  },
  {
    id: 'rosa-singing-oven',
    title: 'The Oven That Sings',
    giverId: 'baker-rosa',
    place: 'Tickerby',
    summary: 'Bond with a Tincub and a Keybruin.',
    requires: { crest: 'Jade Crest' },
    goal: { kind: 'caught-species', speciesIds: ['tincub', 'keybruin'] },
    intro: [
      'My oven is driven by a spring, and the spring has gone soft. No strength left. Like me at four in the morning.',
      'Bond with a Tincub and a Keybruin and let them have a turn at the key. Bears are good at keys.',
    ],
    reminder: 'A Tincub and a Keybruin. You will hear them ticking in Cogwheel Fields.',
    done: ['It sings! Higher than before, I think. Hear that? That is the buns, joining in.', 'Take these, they are still warm. And this, which is not, but it is useful.'],
    reward: { coins: 3200, items: { 'super-orb': 4, 'super-potion': 3 } },
  },
  {
    id: 'otto-street-lamps',
    title: 'Two Hundred and Twelve Lamps',
    giverId: 'lamplighter-otto',
    place: 'Tickerby',
    summary: 'Bond with an Ohmlet and a Coilusk.',
    requires: { crest: 'Jade Crest' },
    goal: { kind: 'caught-species', speciesIds: ['ohmlet', 'coilusk'] },
    intro: [
      'If the lamps would light themselves for once, I could sit on the bridge and watch the sun go down. My wife says it is orange.',
      'An Ohmlet and a Coilusk could do it. They only have to walk past. Slowly. That suits everybody.',
    ],
    reminder: 'An Ohmlet and a Coilusk. Look for something round and copper in the grass.',
    done: ['All of them! All two hundred and twelve, and I was sitting down!', 'It is orange. She was right. She is always right. Here, for you, from both of us.'],
    reward: { coins: 3400, items: { 'super-orb': 5 } },
  },
  {
    id: 'finn-four-minutes',
    title: 'Leaving in Four Minutes',
    giverId: 'station-master-finn',
    place: 'Tickerby',
    summary: 'Beat Mill Keeper Berta and Scrap Collector Juri.',
    requires: { crest: 'Jade Crest' },
    goal: { kind: 'defeated', trainerIds: ['mill-keeper-berta', 'scrap-collector-juri'] },
    intro: [
      'I have found out why the clock on my platform is stuck! Two of its wheels are missing. Berta has one in her mill, and Juri has the other on his good shelf.',
      'They will only part with them for somebody who beats them. I tried. I was back within four minutes.',
    ],
    reminder: 'Berta is by the windmill, in the west of Cogwheel Fields. Juri is in the Wheel Meadow, in the east.',
    done: ['Tick. Tock. Tick... it is going! The next train leaves in three minutes! THREE!', 'My grandfather would have cried. I am not crying. It is the oil. Take this, please.'],
    reward: { coins: 3600, items: { 'super-potion': 6 } },
  },
  {
    id: 'anselm-great-clock',
    title: 'Hands for the Great Clock',
    giverId: 'clockmaker-anselm',
    place: 'Tickerby',
    summary: 'Bond with a Grizzlock, a Solenail and a Pendulark.',
    requires: { quest: 'rosa-singing-oven' },
    goal: { kind: 'caught-species', speciesIds: ['grizzlock', 'solenail', 'pendulark'] },
    intro: [
      'My teacher drew a clock that needs no winding. A bear for its spring, a snail for its patience, a bird for its beat. Everybody laughed.',
      'I am eighty-one. I would like to see it run once. Not for long. A minute would do.',
    ],
    reminder: 'A Grizzlock, a Solenail and a Pendulark. They grow up from Keybruin, Coilusk and Clockoo.',
    done: ['Look at that. Look at that. One whole minute, and it did not lose a second.', 'I kept this for the person who would make me young for a minute. That was you.'],
    reward: { coins: 5400, items: { 'super-orb': 10, 'super-potion': 6 } },
  },
  {
    id: 'mette-six-minute-eggs',
    title: 'The Six-Minute Egg',
    giverId: 'egg-cook-mette',
    place: 'Scoria',
    summary: 'Bond with a Capybub and a Simmerbara.',
    requires: { crest: 'Brass Crest' },
    goal: { kind: 'caught-species', speciesIds: ['capybub', 'simmerbara'] },
    intro: [
      'My pool has moods. Yesterday the eggs came out raw, and today they bounce. How is anybody supposed to have breakfast like that?',
      'Bond with a Capybub and a Simmerbara. Where they sit, the water is always just right. They do not even know it.',
    ],
    reminder: 'A Capybub and a Simmerbara. Look in the grass by the Painted Springs, and listen for somebody sighing happily.',
    done: ['Six minutes. Not a second more. Look at that yolk! I could cry, but then it would be too salty.', 'This is for you. No, not the egg. The egg is mine. All the rest.'],
    reward: { coins: 3400, items: { 'super-orb': 4, 'super-potion': 3 } },
  },
  {
    id: 'lisbet-mow-the-roof',
    title: 'The Roof Needs Mowing',
    giverId: 'roof-gardener-lisbet',
    place: 'Scoria',
    summary: 'Bond with a Pebblamb and a Basalamb.',
    requires: { crest: 'Brass Crest' },
    goal: { kind: 'caught-species', speciesIds: ['pebblamb', 'basalamb'] },
    intro: [
      'Nine roofs, one pair of scissors, and it never stops growing. Last week I found a bird on my chimney that had already unpacked.',
      'A Pebblamb and a Basalamb would have it short by lunch. They love roofs. It is the getting down that they leave to others.',
    ],
    reminder: 'A Pebblamb and a Basalamb. They graze in the red moss, east of the springs.',
    done: ['Short, neat, and with a little pattern along the edge! I did not even ask for the pattern.', 'Here, take this. And if you ever need a roof mown, you know who to ask. Them.'],
    reward: { coins: 3600, items: { 'super-orb': 5 } },
  },
  {
    id: 'onni-lost-plugs',
    title: 'Somebody Pulled the Plug',
    giverId: 'bath-keeper-onni',
    place: 'Painted Springs',
    summary: 'Beat Ash Sweeper Nils and Fire Walker Teo.',
    requires: { crest: 'Brass Crest' },
    goal: { kind: 'defeated', trainerIds: ['ash-sweeper-nils', 'fire-walker-teo'] },
    intro: [
      'The bath is running out! It has two plugs, and both of them are gone. Nils has one, he thinks it is a dustpan. And Teo cools his feet on the other.',
      'They will give them back to anybody who beats them. Hurry. The Capybub is already sitting on dry stone, and it is looking at me.',
    ],
    reminder: 'Nils sweeps the path by the springs. Teo is in the red moss, in the east.',
    done: ['Plop. And plop. It is filling up! Look at that face. That is the face of somebody whose bath is filling up.', 'You may bathe here for free, for the rest of your life. Three rules, though. You know them.'],
    reward: { coins: 3800, items: { 'super-potion': 6 } },
  },
  {
    id: 'ambra-mountain-words',
    title: 'What the Mountain Mumbles',
    giverId: 'mountain-listener-ambra',
    place: 'Scoria',
    summary: 'Bond with a Blazolotl, a Hogsidian and a Ramparock.',
    requires: { quest: 'mette-six-minute-eggs' },
    goal: { kind: 'caught-species', speciesIds: ['blazolotl', 'hogsidian', 'ramparock'] },
    intro: [
      'For fifty years I have been writing down what he says. It is always the same three words. I know the sounds, but not what they mean.',
      'One comes from the lava, one from the black glass and one from the slope. Bring me three who live there, and they shall tell me.',
    ],
    reminder: 'A Blazolotl, a Hogsidian and a Ramparock. They grow up from Kindlotl, Scorihog and Basalamb.',
    done: ['Sit, all three of you. Now, what is he saying? ...Oh. Oh, you old mountain. "Is somebody there?" For fifty years, only that.', 'I am here! WE ARE ALL HERE! ...There. Now he has stopped. Take this, child. I have to stay a little, we have a lot to talk about.'],
    reward: { coins: 5800, items: { 'super-orb': 10, 'super-potion': 6 } },
  },
  {
    id: 'bramble-something-new',
    title: 'Not Mushroom Soup',
    giverId: 'soup-cook-bramble',
    place: 'Diggleby',
    summary: 'Bond with a Pincap and a Sporquill.',
    requires: { crest: 'Crater Crest' },
    goal: { kind: 'caught-species', speciesIds: ['pincap', 'sporquill'] },
    intro: [
      'Three hundred years of mushroom soup, and yesterday Little Pip asked whether there is another kind. I had to sit down.',
      'A Pincap and a Sporquill carry mushrooms that nobody has ever tasted. I only want to ask them for one of each. With a please.',
    ],
    reminder: 'A Pincap and a Sporquill. They rustle about in Toadstool Wood.',
    done: ['One slice of the red, two of the crooked one... Taste it! ...It tastes of mushroom. But of a NEW mushroom! Pip had three bowls.', 'This is for you. And a bowl to take with you. There is always a bowl to take with you.'],
    reward: { coins: 3800, items: { 'super-orb': 4, 'super-potion': 4 } },
  },
  {
    id: 'fern-thirsty-lamps',
    title: 'The Lamp That Sulks',
    giverId: 'lamp-gardener-fern',
    place: 'Diggleby',
    summary: 'Bond with a Lampin and a Glimlop.',
    requires: { crest: 'Crater Crest' },
    goal: { kind: 'caught-species', speciesIds: ['lampin', 'glimlop'] },
    intro: [
      'The lamp by the healer has gone out. I have watered it, I have sung to it, I have said sorry for something I did not do.',
      'It is lonely, that is what it is. If a Lampin and a Glimlop came by and shone a little, it would remember how that goes.',
    ],
    reminder: 'A Lampin and a Glimlop. They hop about between the puffballs, in the east of Toadstool Wood.',
    done: ['First the Lampin. Then the Glimlop. And there, look, look! It is blinking! It is on! Oh, now it does not want to stop at all.', 'Take this. I shall have to hang a cloth over it at bedtime.'],
    reward: { coins: 4000, items: { 'super-orb': 5 } },
  },
  {
    id: 'hollis-first-voyage',
    title: 'The First Voyage',
    giverId: 'boatman-hollis',
    place: 'Stillmere',
    summary: 'Beat Drip Counter Edda and Cave Swimmer Marlo.',
    requires: { crest: 'Crater Crest' },
    goal: { kind: 'defeated', trainerIds: ['drip-counter-edda', 'cave-swimmer-marlo'] },
    intro: [
      'Today I shall do it. Today the boat goes out! There are only two things missing. The oars.',
      'Edda uses one of them to point at her stone. Marlo keeps the other as a towel rail. They will give them back to anybody who beats them.',
    ],
    reminder: 'Edda stands on the shore, near the walk of planks. Marlo dries on the islet in the middle.',
    done: ['Two oars! Then there is no way out of it any more. In I climb. One stroke... Two strokes... I am on the lake! I am ON THE LAKE!', 'And now back, quickly. That was quite enough sea for one life. This is for you, Captain.'],
    reward: { coins: 4200, items: { 'super-potion': 7 } },
  },
  {
    id: 'loam-the-sky',
    title: 'What the Sky Looks Like',
    giverId: 'grandpa-loam',
    place: 'Diggleby',
    summary: 'Bond with a Toadbristle, a Lodestripe and a Plashypus.',
    requires: { quest: 'bramble-something-new' },
    goal: { kind: 'caught-species', speciesIds: ['toadbristle', 'lodestripe', 'plashypus'] },
    intro: [
      'I am a hundred and four, and I have never been Up There. Everybody tells me something different about the sky. Blue, says one. Black, with holes, says the other.',
      'Three have seen it. A Toadbristle that slept in a meadow. A Lodestripe that dug too far. A Plashypus that swam out with the brook. Bring them, and let them tell me.',
    ],
    reminder: 'A Toadbristle, a Lodestripe and a Plashypus. They grow up from Sporquill, Stripick and Paddlepus.',
    done: ['So it is blue AND black. And red in between, twice a day, and nobody has to pay for it. ...And every one of those holes is a light? All of them?', 'Tomorrow Dibble takes me up in the bucket. At my age! Take this, child. I must look for my good glasses.'],
    reward: { coins: 6200, items: { 'super-orb': 10, 'super-potion': 6 } },
  },
  {
    id: 'barley-light-bread',
    title: 'Bread as Light as a Cloud',
    giverId: 'baker-barley',
    place: 'Feathergate',
    summary: 'Bond with a Whispup and a Cumulump.',
    requires: { crest: 'Truffle Crest' },
    goal: { kind: 'caught-species', speciesIds: ['whispup', 'cumulump'] },
    intro: [
      'The king wanted a loaf as light as a cloud. That is why he left! Ours were like bricks. We have built half the wall with them.',
      'In three hundred years I have never got it right. But a Whispup and a Cumulump carry real cloud about with them. If they could breathe into my dough, just once...',
    ],
    reminder: 'A Whispup and a Cumulump. They roll about on the Cloud Pasture, in the east of the Marble Spans.',
    done: ['A little breath from the small one, a big one from the big one, and now into the oven... Hold on to it! Hold on to the loaf! It is going out of the window!', 'That was the lightest bread of all time, and it is on its way to the valley. Perhaps the king will find it. Here, this is for you.'],
    reward: { coins: 4000, items: { 'super-orb': 4, 'super-potion': 4 } },
  },
  {
    id: 'hazel-frozen-song',
    title: 'The Fountain Holds Its Breath',
    giverId: 'rime-gardener-hazel',
    place: 'Rime Gardens',
    summary: 'Bond with a Rimelet and a Sleetail.',
    requires: { crest: 'Truffle Crest' },
    goal: { kind: 'caught-species', speciesIds: ['rimelet', 'sleetail'] },
    intro: [
      'My fountain froze in the middle of a splash, on a Thursday, at ten past four. It has been holding its breath ever since. It must be terribly uncomfortable.',
      'I do not want to thaw it, it looks so nice. I only want to know whether it is all right in there. A Rimelet and a Sleetail speak Ice. Would you ask them to ask?',
    ],
    reminder: 'A Rimelet and a Sleetail. They live in the silver grass on the west side of Rime Gardens.',
    done: ['What does it say? ...It says it is not holding its breath at all. It is POSING? For me? Since Thursday?', 'Oh, you dear old fountain. Take this, and thank those two from me. I must go and tell it how lovely it looks.'],
    reward: { coins: 4200, items: { 'super-orb': 5 } },
  },
  {
    id: 'nib-first-tournament',
    title: 'Nib\'s First Tournament',
    giverId: 'castles-kid-nib',
    place: 'Feathergate',
    summary: 'Beat Sir Tumbleton and Flag Seamstress Philippa.',
    requires: { crest: 'Truffle Crest' },
    goal: { kind: 'defeated', trainerIds: ['sir-tumbleton', 'flag-seamstress-philippa'] },
    intro: [
      'I am going to be a knight! For that you need a tournament, a flag and a real knight who falls over. I have got a pot for my head already.',
      'Sir Tumbleton can do the falling over, he is the best at it. Philippa has the flags. But they only listen to somebody who beats them, and I am still in training. So: you!',
    ],
    reminder: 'Sir Tumbleton guards the bridge from the Kite Rock. Philippa sews in Rime Gardens.',
    done: ['He fell over? With a clonk? And I may keep the flag? Then I was at a tournament! Well, nearly! I was at it from here!', 'Kneel down. No, lower, I can not reach. ...So. Now you are Sir You. This is your knight money.'],
    reward: { coins: 4400, items: { 'super-potion': 7 } },
  },
  {
    id: 'oswin-empty-shield',
    title: 'The Empty Shield',
    giverId: 'old-sir-oswin',
    place: 'Feathergate',
    summary: 'Bond with a Gryphant, a Stoatguard and a Nimbusk.',
    requires: { quest: 'barley-light-bread' },
    goal: { kind: 'caught-species', speciesIds: ['gryphant', 'stoatguard', 'nimbusk'] },
    intro: [
      'Every knight here has a coat of arms. Mine is empty. When I was young, they asked me what should go on it, and I said that I would think about it. That was seventy years ago.',
      'I know it now. Something brave, something loyal, and something that has time. A Gryphant, a Stoatguard and a Nimbusk. I should like to have a look at them before I paint.',
    ],
    reminder: 'A Gryphant, a Stoatguard and a Nimbusk. They grow up from Gryflet, Squirmine and Cumulump.',
    done: ['Hold still, all three of you... The brave one is looking the wrong way. The loyal one is holding my brush. And the third has fallen asleep on my foot. It is perfect.', 'There is a corner left over. I have painted you in it. Very small, but with the cap. Take this, my friend, and close the door, there is a draught.'],
    reward: { coins: 6600, items: { 'super-orb': 10, 'super-potion': 6 } },
  },
  {
    id: 'butters-golden-kernel',
    title: 'The Golden Kernel',
    giverId: 'popcorn-butters',
    place: 'Stubtown',
    summary: 'Bond with a Boinglet and a Springjack.',
    requires: { crest: 'Feather Crest' },
    goal: { kind: 'caught-species', speciesIds: ['boinglet', 'springjack'] },
    intro: [
      'In every sack there is one kernel that does not pop. The Golden Kernel, my grandmother called it. Whoever makes it pop has made the best popcorn in the world, and may stop.',
      'I have boiled it, shouted at it and sat on it. What it needs is a fright! A Boinglet that goes BOING, and a Springjack that does not stop. Would you find me those two?',
    ],
    reminder: 'A Boinglet and a Springjack. They giggle in the tall grass on the west side of the Midway.',
    done: ['Ready? Lid on. The little one behind the pot, the big one behind me. Wait... wait... BOING! POP! Did you hear that? That was the kernel! Or my ear!', 'It is as big as a pillow. We are all going to eat it together, on Sunday. I am not stopping, though. There is another sack. Here, for you!'],
    reward: { coins: 4200, items: { 'super-orb': 4, 'super-potion': 4 } },
  },
  {
    id: 'cosmo-missing-tock',
    title: 'Tick, Tick, Tock',
    giverId: 'carousel-keeper-cosmo',
    place: 'Stubtown',
    summary: 'Bond with a Whinnikin and a Rockolt.',
    requires: { crest: 'Feather Crest' },
    goal: { kind: 'caught-species', speciesIds: ['whinnikin', 'rockolt'] },
    intro: [
      'Tick, tick, tock. Eleven years. I have taken the whole carousel apart and put it together again. There was one screw left over, but it was not the screw.',
      'Now I think it is homesick. Two horses ran away in the year of the big storm, a small one and a bigger one. If a Whinnikin and a Rockolt would just come by and say good evening...',
    ],
    reminder: 'A Whinnikin and a Rockolt. They live in the grass south of the big wheel, on the east side of the Midway.',
    done: ['Shh. Listen. Tick, tick... tick! There is no tock! It was not broken at all. It was COUNTING. Two were missing, and it said so every time round!', 'Eleven years I have been looking for the mistake, and it was only being polite. Take this. And come and ride whenever you like, you know the owner.'],
    reward: { coins: 4400, items: { 'super-orb': 5 } },
  },
  {
    id: 'fizz-tall-enough',
    title: 'Tall Enough',
    giverId: 'park-kid-fizz',
    place: 'Stubtown',
    summary: 'Beat Coaster Tester Rudi and Stilt Walker Lena.',
    requires: { crest: 'Feather Crest' },
    goal: { kind: 'defeated', trainerIds: ['coaster-tester-rudi', 'stilt-walker-lena'] },
    intro: [
      'You have to be THIS tall for the coaster. I am only this tall. I have been this tall for a WHOLE YEAR.',
      'Lena knows all about being tall, and Rudi knows all about the coaster. They say they have no time for small people. They do have time for battles! Beat them, and then ask for me!',
    ],
    reminder: 'Rudi tests the coaster in the west of Loop Meadow. Lena walks about in the east, without her stilts.',
    done: ['She lends me her stilts? The SMALL ones? And he lets me sit at the front? With the bar down? Twice?', 'I am going to be sick! It is the best day of my life! Here, these are my savings. I shall not need them any more, I am going to be a coaster tester!'],
    reward: { coins: 4600, items: { 'super-potion': 7 } },
  },
  {
    id: 'stub-full-house',
    title: 'Full House',
    giverId: 'old-stub',
    place: 'Stubtown',
    summary: 'Bond with a Quilthound, a Gallopole and a Prestiguin.',
    requires: { quest: 'cosmo-missing-tock' },
    goal: { kind: 'caught-species', speciesIds: ['quilthound', 'gallopole', 'prestiguin'] },
    intro: [
      'I have one roll of tickets left. Row one, seats one to three, evening show. Forty years I have been saving them for somebody. Now I am eighty-one, and I ask myself what for.',
      'I should like to see that row full once more. Something soft, something golden, and something in evening dress. A Quilthound, a Gallopole and a Prestiguin. And you tear the tickets, my paws are shaking.',
    ],
    reminder: 'A Quilthound, a Gallopole and a Prestiguin. They grow up from Patchund, Rockolt and Wandwaddle.',
    done: ['Rrrip. Rrrip. Rrrip. Oh, that sound. ...Look at them sitting there. The soft one takes up two seats, the golden one cannot sit down at all, and the third has just bowed to me.', 'There was a fourth ticket on the roll. I did not know that. Seat four. It is yours, my friend. No, do not tear it. Keep it. Then I know that you will come again next week.'],
    reward: { coins: 7000, items: { 'super-orb': 10, 'super-potion': 6 } },
  },
  {
    id: 'thimble-nut-of-nuts',
    title: 'The Nut of Nuts',
    giverId: 'tea-maker-thimble',
    place: 'Hushwick',
    summary: 'Bond with a Conkit and a Chestnip.',
    requires: { crest: 'Carousel Crest' },
    goal: { kind: 'caught-species', speciesIds: ['conkit', 'chestnip'] },
    intro: [
      'Somewhere in this forest lies a nut that tastes of the whole autumn. Of rain, of bonfires, and of new shoes. One single slice of it, and I could make the tea that I have been trying to make for thirty years.',
      'The squirrels buried it. The squirrels have forgotten where. But if a Conkit points one way and a Chestnip points another, then the two ways have to cross somewhere. That is geometry!',
    ],
    reminder: 'A Conkit and a Chestnip. They rummage in the tall grass at the beginning of Redleaf Row.',
    done: ['One says left. The other says right. And both of them are pointing at... MY TEAPOT! Under the floor! I have been SLEEPING on it! For thirty years!', 'There. Try it. ...You have gone very quiet. Yes. That is what it is supposed to do. The first cup is yours, and so is this.'],
    reward: { coins: 4300, items: { 'super-orb': 4, 'super-potion': 4 } },
  },
  {
    id: 'gluebell-loose-pages',
    title: 'Gone for a Walk',
    giverId: 'bookbinder-gluebell',
    place: 'Hushwick',
    summary: 'Bond with a Creaslet and a Foldrake.',
    requires: { crest: 'Carousel Crest' },
    goal: { kind: 'caught-species', speciesIds: ['creaslet', 'foldrake'] },
    intro: [
      'Two pages are missing from the big book of fairy tales. They have folded themselves up and run away. A small one, and one that already has wings.',
      'I am not going to glue them back in, on my honour. I only want to read what is on them. The tale stops in the middle: "And then the dragon..." And then the dragon WHAT? Would you find me a Creaslet and a Foldrake?',
    ],
    reminder: 'A Creaslet and a Foldrake. They rustle in the tall grass at the far end of Redleaf Row, on the east side.',
    done: ['Hold still, little one. "And then the dragon..." Now turn round, please. "...turned out to be ticklish." THAT is how it goes on? Three hundred years of children have lain awake because of that!', 'Of course they may stay outside. I shall glue a note into the gap: gone for a walk. Here, take this. And wash your hands, or it will stay with you as well.'],
    reward: { coins: 4500, items: { 'super-orb': 5 } },
  },
  {
    id: 'comma-dragon-book',
    title: 'The One with the Dragon',
    giverId: 'little-comma',
    place: 'Hushwick',
    summary: 'Beat Day Watchman Nod and Overdue Oscar.',
    requires: { crest: 'Carousel Crest' },
    goal: { kind: 'defeated', trainerIds: ['day-watchman-nod', 'overdue-oscar'] },
    intro: [
      'I want, to read, the one, with the dragon. But it is, not there! Oscar, has got it. Since before, I was hatched!',
      'And Nod, should have, stopped him. But Nod, was asleep! You have to, wake Nod. And find, Oscar. And win! Please, please, comma, please!',
    ],
    reminder: 'Nod is, asleep, by the shelves, on the west side of the Row. And Oscar, hides behind them, in the east.',
    done: ['It smells, of biscuits! And there is, a drawing in it! Of a boy, with a book. "This is me. I am seven. I shall bring it back tomorrow."', 'He can, have it again, after me. I shall, tell him, how it goes. Do you know, what comes, after a comma? MORE!'],
    reward: { coins: 4700, items: { 'super-potion': 7 } },
  },
  {
    id: 'footnote-last-entries',
    title: 'The Last Three Entries',
    giverId: 'old-footnote',
    place: 'Hushwick',
    summary: 'Bond with a Branchorn, a Pleatwing and a Paperbat.',
    requires: { quest: 'gluebell-loose-pages' },
    goal: { kind: 'caught-species', speciesIds: ['branchorn', 'pleatwing', 'paperbat'] },
    intro: [
      'I have written a book about everybody who lives in this forest.(1) ...(1) It has taken me sixty years, and my back.',
      'Three entries are still empty: one with branches, one with folds, and one with a cover. A Branchorn, a Pleatwing and a Paperbat. I can no longer run after them.(2) ...(2) I never could.',
    ],
    reminder: 'A Branchorn, a Pleatwing and a Paperbat. They grow up from Brackbuck, Foldrake and Folibat.',
    done: ['Stand still, all three of you. Branches: eleven. Cover: red. Folds: it will not keep still, I shall write "plenty". And... full stop. Sixty years. Full stop.', 'There is a little room left, right at the bottom of the last page. I have put you there.(3) ...(3) Without whom this book would never have been finished. You see, the most important people are always down there.'],
    reward: { coins: 7200, items: { 'super-orb': 10, 'super-potion': 6 } },
  },
  {
    id: 'stodge-cold-stove',
    title: 'The Cold Stove',
    giverId: 'porridge-cook-stodge',
    place: 'Stillhere',
    summary: 'Bond with a Resnip and an Ambite.',
    requires: { crest: 'Quill Crest' },
    goal: { kind: 'caught-species', speciesIds: ['resnip', 'ambite'] },
    intro: [
      'The stove has gone out. Yesterday. And the last person who knew how to light it is on holiday. She has been on holiday for three hundred years.',
      'But I have heard that there are little ones in Fern Deep that give off sparks when you rub them. I would need two. One to strike the spark, and one to look on in amazement, or it does not work. A Resnip and an Ambite!',
    ],
    reminder: 'A Resnip and an Ambite. They live in the tall grass at the beginning of Fern Deep, on the west side.',
    done: ['Now rub them, gently, with the oven glove... Eek! My feathers! ...It is BURNING! Look at that! Warm porridge! I had completely forgotten that it is supposed to be warm!', 'The little one has fallen asleep in the wood basket. It may stay. It may stay until yesterday. Here, this is for you, and a second helping.'],
    reward: { coins: 4400, items: { 'super-orb': 4, 'super-potion': 4 } },
  },
  {
    id: 'purl-long-enough',
    title: 'Long Enough',
    giverId: 'knitter-purl',
    place: 'Stillhere',
    summary: 'Bond with a Necklet and a Mufflong.',
    requires: { crest: 'Quill Crest' },
    goal: { kind: 'caught-species', speciesIds: ['necklet', 'mufflong'] },
    intro: [
      'The cosy for the Big Egg is nearly finished. Only the scarf is missing, for when it has hatched. But how long does a scarf have to be for somebody whom nobody has met yet?',
      'I need two necks to try it on! A short one, and one that is already on its way. A Necklet and a Mufflong. And if you should come across my second needle: I had it only yesterday.',
    ],
    reminder: 'A Necklet and a Mufflong. They graze in the tall grass in the eastern hollow of Fern Deep.',
    done: ['Hold still, little one. Once round, and it is already too short. And you, big one: once round... twice... and it is still too short. Now I know how long it has to be. LONGER.', 'Do you know what is nice about that? I shall never be finished. Here, I have knitted you something too. It is a pocket for Orbs. It has one hole. That is where the hand goes in.'],
    reward: { coins: 4600, items: { 'super-orb': 5 } },
  },
  {
    id: 'peck-ball-and-boot',
    title: 'A Ball and a Boot',
    giverId: 'little-peck',
    place: 'Stillhere',
    summary: 'Beat Egg Sitter Plume and Tar Wader Tuula.',
    requires: { crest: 'Quill Crest' },
    goal: { kind: 'defeated', trainerIds: ['egg-sitter-plume', 'tar-wader-tuula'] },
    intro: [
      'Plume is sitting on my BALL! She thinks it is an egg! I told her that it bounces. She said: "It will grow out of that."',
      'And Tuula has my left boot. I need it for flying! You cannot take off on one leg, everybody knows that. Would you win against both of them? Please? I am still too small, I get dizzy when I turn round.',
    ],
    reminder: 'Plume sits on her nest in the western hollow of Fern Deep. And Tuula is standing by the tar, near the Long Skeleton.',
    done: ['My ball! It is quite warm! And my boot! It is quite black! Now I have everything. Now I am going to fly. Watch closely! ...', 'Did you SEE that? I was up! For one whole moment! Granny says that that was a hop. But she only saw it from the side.'],
    reward: { coins: 4800, items: { 'super-potion': 7 } },
  },
  {
    id: 'granny-see-them-again',
    title: 'To See Them Again',
    giverId: 'granny-yesterday',
    place: 'Stillhere',
    summary: 'Bond with a Gnashock, a Tripetal and a Stegosaucer.',
    requires: { quest: 'purl-long-enough' },
    goal: { kind: 'caught-species', speciesIds: ['gnashock', 'tripetal', 'stegosaucer'] },
    intro: [
      'I was only a chick when the big ones went. I still remember three of them. One with teeth, who was afraid of the dark. One with horns, who smelled of flowers. And one with plates, who always laid the table for one too many. In case somebody should come.',
      'My eyes are not what they used to be. But if they were to stand here before me once more, quite close by: a Gnashock, a Tripetal and a Stegosaucer. Then I should know whether I only dreamt it.',
    ],
    reminder: 'A Gnashock, a Tripetal and a Stegosaucer. They grow up from Ambite, Frillip and Cuppasaur.',
    done: ['Come here. Closer. ...Yes. Those are the teeth. And you smell just the same as you did yesterday. And you... you have laid one too many. For me?', 'They were so big. Or I was so small. Now we are the same size, more or less. Do you know what, child? That was not yesterday at all. That is today. I had quite forgotten that there is such a thing. Thank you.'],
    reward: { coins: 7400, items: { 'super-orb': 10, 'super-potion': 6 } },
  },
  {
    id: 'kernel-very-good-secret',
    title: 'A Very Good Secret',
    giverId: 'little-kernel',
    place: 'Acornwick',
    summary: 'Beat Nap Guard Dormer and Sunbather Ingo.',
    requires: { crest: 'Fossil Crest' },
    goal: { kind: 'defeated', trainerIds: ['nap-guard-dormer', 'sunbather-ingo'] },
    intro: [
      'I have remembered it! I know where my secret is! In the sand, in the Warm Hollow! Either in the one place or in the other.',
      'But Dormer is standing on the one place, and he says: nobody digs during nap time. And on the other place there is a towel, and on the towel there is a man. Would you win against both of them? Then they have to get up, and I can dig!',
    ],
    reminder: 'In the Warm Hollow! Dormer stands under the bark, right at the back, and Ingo lies further to the west. You cannot miss him, he shines.',
    done: ['I have got it! I have GOT it! It is a parcel! There is something written on it! "For my best friend." ...Oh. Now I remember. In the autumn I did not have one yet. So I buried it, so that it would keep until I did.', 'Here. This is for you. It is half a biscuit. The other half was very good.'],
    reward: { coins: 4800, items: { 'super-orb': 5, 'super-potion': 4 } },
  },
  {
    id: 'praline-turn-round',
    title: 'Do Not Turn Round',
    giverId: 'nut-roaster-praline',
    place: 'Acornwick',
    summary: 'Bond with a Canopard and a Nimbusk.',
    requires: { crest: 'Fossil Crest' },
    goal: { kind: 'caught-species', speciesIds: ['canopard', 'nimbusk'] },
    intro: [
      'For twenty years I have lived under the biggest tree in the world, and I have never been up there. One has to stir, you know. Whoever stops stirring gets charcoal.',
      'But if I cannot go up, then perhaps a little bit of up could come to me? Somebody with spots and somebody with tusks. A Canopard and a Nimbusk. They only need to stand behind me for a moment. Then I shall smell what it is like up there.',
    ],
    reminder: 'A Canopard and a Nimbusk. They like the tall grass on the western bough, up in the Golden Crown.',
    done: ['Mmm. Wind. Sun. Rain from the day after tomorrow. And now one of them is breathing down my neck, that tickles, stop it, I must not turn r... Oh. Now I have turned round.', 'The nuts are black. And behind me stands my husband. He has got a MOUSTACHE! Since when? For eleven years, he says! It suits him so well! Here, take this. And take the black ones too. It is the best batch I have ever burnt.'],
    reward: { coins: 5000, items: { 'super-orb': 6, 'super-potion': 4 } },
  },
  {
    id: 'cashew-flag-number-twelve',
    title: 'Flag Number Twelve',
    giverId: 'treasure-mapper-cashew',
    place: 'Acornwick',
    summary: 'Beat Ripple Reader Selma, Pebble Skipper Jonne and Hat Maker Rosalba.',
    requires: { crest: 'Fossil Crest' },
    goal: { kind: 'defeated', trainerIds: ['ripple-reader-selma', 'pebble-skipper-jonne', 'hat-maker-rosalba'] },
    intro: [
      'I have worked it out. Four thousand flags, and three of them are dead certain! There is only one small difficulty. On every one of the three, somebody is standing.',
      'Selma is reading, Jonne is throwing, Rosalba is crying into her felt. I have asked politely. They say "in a minute". But whoever battles takes a step to the side! Would you be so kind? Three times one step?',
    ],
    reminder: 'Selma stands by the first boardwalk on Rootwater, Jonne near the waterfalls, and Rosalba at the front of the Warm Hollow. One step to the side is quite enough.',
    done: ['Under Selma: nothing. Under Jonne: a pebble. It says that its name is Olav. And under Rosalba... look. A little tree. THIS high. With two leaves.', 'So that is where they all are. We do not lose them at all. We plant them! Four thousand flags, and we were never bad at finding, we were good at gardening! ...I am going to write a new flag. "Do not dig. Wait."'],
    reward: { coins: 5200, items: { 'super-potion': 8 } },
  },
  {
    id: 'filberta-three-on-one-blanket',
    title: 'Three on One Blanket',
    giverId: 'great-aunt-filberta',
    place: 'Acornwick',
    summary: 'Bond with a Finlet, a Prickpod and a Cindrake.',
    requires: { quest: 'cashew-flag-number-twelve' },
    goal: { kind: 'caught-species', speciesIds: ['aquashell', 'sproutling', 'emberkit'] },
    intro: [
      "Every spring, one little shark, one little cactus and one little dragon go out through the door. The shark comes in the morning, the cactus at noon, when it is nice and warm, and the dragon always oversleeps. They only meet on the table of the doctor. And then each of them goes off with somebody else.",
      'In all my years I have never seen the three of them together. I would so like to spread out a blanket. A Finlet, a Prickpod and a Cindrake, at home, for one afternoon. One of them you have known from the very beginning. It counts, even if it no longer fits on the blanket.',
    ],
    reminder: 'The Finlet from Rootwater, the Prickpod from the Warm Hollow and the Cindrake from the Golden Crown. They are shy. But there is tall grass, and there is cake.',
    done: ['Just look at them. The shark is laughing. The cactus has lent it its hat. And the dragon has fallen over its own wings, right into the cake. A thousand years, and it took somebody who walks all the way round the world to fit them on one blanket.', 'Do you know what I am going to do with this day? I shall bury it. Very deep, somewhere. And forget where. And in a thousand years, child, somebody will stand in front of it and look up.'],
    reward: { coins: 8000, items: { 'super-orb': 12, 'super-potion': 8 } },
  },
];

export type QuestStatus = 'locked' | 'available' | 'active' | 'ready' | 'done';

type QuestState = Pick<GameState, 'badges' | 'caughtSpecies' | 'defeatedTrainers' | 'storyComplete' | 'starterChosen' | 'questsTaken' | 'questsDone'> &
  Partial<Pick<GameState, 'pastDefeated'>>;

export function getQuest(id: string): QuestDefinition | undefined {
  return QUESTS.find((q) => q.id === id);
}

/** How far along a quest's goal is, counted from the save. */
export function questProgress(q: QuestDefinition, st: QuestState): { have: number; need: number } {
  const caught = st.caughtSpecies.filter((id) => CREATURES[id]);
  const g = q.goal;
  switch (g.kind) {
    case 'caught':
      return { have: Math.min(g.count, caught.length), need: g.count };
    case 'caught-type':
      return { have: Math.min(g.count, caught.filter((id) => getSpecies(id).type === g.type).length), need: g.count };
    case 'caught-species':
      return { have: g.speciesIds.filter((id) => caught.includes(id)).length, need: g.speciesIds.length };
    case 'caught-stage':
      return { have: Math.min(g.count, caught.filter((id) => getEvolutionStage(id) === g.stage).length), need: g.count };
    case 'defeated':
      // trainers beaten in an earlier journey still count
      return { have: g.trainerIds.filter((id) => st.defeatedTrainers.includes(id) || st.pastDefeated?.includes(id)).length, need: g.trainerIds.length };
  }
}

export function questStatus(q: QuestDefinition, st: QuestState): QuestStatus {
  const done = st.questsDone ?? [];
  if (done.includes(q.id)) return 'done';
  if ((st.questsTaken ?? []).includes(q.id)) {
    const p = questProgress(q, st);
    return p.have >= p.need ? 'ready' : 'active';
  }
  const r = q.requires;
  if (!st.starterChosen) return 'locked';
  if (r?.crest && !st.badges.includes(r.crest)) return 'locked';
  if (r?.story && !st.storyComplete) return 'locked';
  if (r?.quest && !done.includes(r.quest)) return 'locked';
  return 'available';
}

/** The quest a person has for the player right now: one to hand in, one in progress, or a new one. */
export function questForNpc(npcId: string, st: QuestState): QuestDefinition | undefined {
  const mine = QUESTS.filter((q) => q.giverId === npcId);
  return mine.find((q) => questStatus(q, st) === 'ready') ?? mine.find((q) => questStatus(q, st) === 'active') ?? mine.find((q) => questStatus(q, st) === 'available');
}

export function isQuestGiver(npcId: string): boolean {
  return QUESTS.some((q) => q.giverId === npcId);
}

/** A beacon floats over a person who has a new quest or a reward waiting. */
export function questBeacon(npcId: string, st: QuestState): 'new' | 'ready' | null {
  const q = questForNpc(npcId, st);
  if (!q) return null;
  const s = questStatus(q, st);
  return s === 'ready' ? 'ready' : s === 'available' ? 'new' : null;
}

export function rewardText(q: QuestDefinition, itemName: (id: ItemId) => string): string {
  const parts = [`${q.reward.coins} G`];
  for (const [id, n] of Object.entries(q.reward.items ?? {}) as [ItemId, number][]) parts.push(`${n} ${itemName(id)}${n > 1 ? 's' : ''}`);
  return parts.join(', ');
}
