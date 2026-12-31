/*
 * What people say when the player asks them something, and what trainers call out during a battle.
 * English here; the Hebrew stands in src/i18n/he/talks.json (npm test tells which lines have none yet).
 */

export interface TalkTopic {
  /** What the player says: one of the answers under the dialogue box. */
  ask: string;
  answer: string;
}

/** Topics by NPC id. Healers and shopkeepers have none: their counter opens right away. */
export const TALKS: Record<string, readonly TalkTopic[]> = {
  "prof-cedar": [
    { ask: "What are you studying?", answer: "Why creatures choose us. A Bond Seed never catches anybody, you know. The creature decides. Every single time." },
    { ask: "Did you have a partner too?", answer: "A Curlbud, when I was nine. It ate my homework. Then it ate the teacher's hat. Best friend I ever had." },
    { ask: "Where did you find the three on your table?", answer: "From a very good place. And that is all I am going to say. ...Tea?" },
  ],
  "rival-kai": [
    { ask: "Why do you want to win so much?", answer: "Because you are good! If my rival were bad at this, winning would be boring." },
    { ask: "Are we still friends?", answer: "Of course! Rivals are just friends who run faster." },
  ],
  "villager-pip": [
    { ask: "What did you see in the forest?", answer: "A mushroom that sneezed! Nobody believes me. You believe me, right?" },
    { ask: "How do I find rare creatures?", answer: "Look at night, and look in the rain. The shy ones think nobody is outside then." },
  ],
  "villager-elder": [
    { ask: "Any tips for a battle?", answer: "Dodge first, hit second. A partner that is still standing always gets another turn." },
    { ask: "Were you a trainer once?", answer: "For forty years! I lost more battles than you have ever fought. That is how I got good." },
  ],
  "youngster-leo": [
    { ask: "How long have you trained?", answer: "Since Tuesday! We have practised running, jumping and also falling over." },
  ],
  "lass-maya": [
    { ask: "Will you paint my partner?", answer: "I already started! Tell it to hold still. No, not like a statue. Like a friend." },
  ],
  "bug-catcher-toby": [
    { ask: "How many have you counted?", answer: "Two hundred and six. Or it was one of them, two hundred and six times." },
  ],
  "gym-scout-rex": [
    { ask: "Is Warden Tessa scary?", answer: "She once waited three days for a rock to move. It moved first. So, yes." },
  ],
  "leader-brockton": [
    { ask: "What makes a good trainer?", answer: "Listening. Stones are quiet, creatures nearly so. Those who shout all day never hear them." },
    { ask: "How do I beat rock creatures?", answer: "A brave question to ask me! Water and grass. But you still have to get close enough." },
  ],
  "trail-guard": [
    { ask: "Is it lonely at the gate?", answer: "A Mosspeb keeps me company. It is not much of a talker, but neither am I." },
    { ask: "What is it like by the lake?", answer: "Windy, wet and wonderful. Bring an electric partner and a towel." },
  ],
  "angler-nell": [
    { ask: "What was your biggest catch?", answer: "A boot. Then the other boot. Then a very annoyed Zapnib who lived in them." },
  ],
  "hiker-bram": [
    { ask: "Which trail is the nicest?", answer: "The one home, when there is soup at the end of it." },
  ],
  "painter-iri": [
    { ask: "What colour is the lake today?", answer: "Between blue and thinking. I will need three brushes." },
  ],
  "ferry-ana": [
    { ask: "Do you ever get seasick?", answer: "Only on land. The ground here does not move, and it makes me nervous." },
    { ask: "Who is the best sailor in town?", answer: "Captain Merrow. But do not tell him, or he will tell the storm story again." },
  ],
  "hall-scout-pell": [
    { ask: "Can you swim?", answer: "Can I swim! I learned to swim before I learned to walk. Walking is harder." },
  ],
  "warden-nilo": [
    { ask: "Why do you like water?", answer: "It never fights a stone. It goes round it, and a thousand years later the stone is gone." },
    { ask: "Were you ever afraid of storms?", answer: "Every time. Being brave is taking the fear along in the boat, and giving it an oar." },
  ],
  "pass-guard": [
    { ask: "How hot is it up there?", answer: "I left an egg on a rock once. It came back as breakfast." },
    { ask: "Do fire creatures bite?", answer: "Only if you are rude. Say hello from far away, and keep your sleeves short." },
  ],
  "ranger-kova": [
    { ask: "What do you drink up here?", answer: "Tea. The pass boils the water for me. Very polite, for a volcano." },
  ],
  "climber-jun": [
    { ask: "Are you afraid of heights?", answer: "Terribly! That is why I never look down. Is it far? Do not tell me." },
  ],
  "warden-sol": [
    { ask: "How hard did you train?", answer: "Every day, and I still burn my dinner. Nobody is good at everything." },
    { ask: "What does fire teach you?", answer: "That it needs feeding. So do dreams. Give yours a little every day." },
  ],
  "summit-guard": [
    { ask: "What is on the summit?", answer: "Clouds, a shrine, and a boy with brown hair who keeps asking if you are here yet." },
    { ask: "Have you met the guardian?", answer: "Once. It sang, and I forgot my sandwich. I have never forgotten a sandwich before." },
  ],
  "kai-summit": [
    { ask: "Were you scared to come up here?", answer: "A bit. Then I thought: you will come too. So I ran." },
  ],
  "ranger-sable": [
    { ask: "Where did the star fall?", answer: "Right in the middle. My grandmother made a wish on it. She wished for more stars." },
    { ask: "How do I get ready for the Cup?", answer: "Six partners, all different. And sleep well! Nobody ever says that part." },
  ],
  "stargazer-lune": [
    { ask: "What do the stars say about me?", answer: "That you ask good questions. And that you should tie your shoe." },
  ],
  "mountaineer-edda": [
    { ask: "What is the hardest part of climbing?", answer: "Leaving the warm bed. After that it is only a mountain." },
  ],
  "cup-steward": [
    { ask: "Who won the most Cups?", answer: "Champion Oriel, seven in a row. She polishes them on Sundays. It takes until Monday." },
    { ask: "What happens if I lose?", answer: "You get up, you drink something, and you try again. The Cup is very patient." },
  ],
  "cup-kai": [
    { ask: "Did you train without me?", answer: "Every day! I talked to a rock and pretended it was you. The rock never answered back." },
  ],
  "cup-oriel": [
    { ask: "What is it like to be champion?", answer: "Loud, and then very quiet. I like the battles better than the trophy." },
  ],
  "fan-mira": [
    { ask: "Who is your favourite?", answer: "Whoever is losing! Somebody has to shout for them." },
    { ask: "Will you cheer for me?", answer: "I already painted a sign. Your name is a bit crooked, but it is very big." },
  ],
  "fan-tolly": [
    { ask: "What was the best final ever?", answer: "Season four. Both teams fell asleep at the same time. It was a draw." },
    { ask: "Any advice for the ring?", answer: "Watch the red circle on the ground. When it appears, be somewhere else." },
  ],
  "marsh-guard": [
    { ask: "Is the marsh dangerous?", answer: "Only for socks. And at night, for people who follow the wrong light." },
    { ask: "What lives in there?", answer: "Newts that wave at you, and mushrooms that buzz. You get used to it." },
  ],
  "marsh-guide": [
    { ask: "Why does the marsh glow?", answer: "The mushrooms save up lightning, the way you save up coins. At night they spend it." },
    { ask: "Do you live here alone?", answer: "Alone? With four hundred frogs? My dear, it is never quiet enough to be alone." },
  ],
  "lamplighter-oren": [
    { ask: "Do the lanterns ever go out?", answer: "When a Lumicap sits on one. It means well. It thinks it is helping." },
  ],
  "wader-kesh": [
    { ask: "Where are your boots?", answer: "One is on my foot. The other one belongs to the marsh now. We do not talk about it." },
  ],
  "storm-scout-wynn": [
    { ask: "Why is your hair standing up?", answer: "Is it? Again? I combed it only this morning." },
  ],
  "warden-vesna": [
    { ask: "Are you never afraid of lightning?", answer: "I count the seconds until the thunder. By the time I am done counting, I have forgotten to be afraid." },
    { ask: "How do I stay calm?", answer: "Breathe out. Slowly. The storm is allowed to be wild. You do not have to be." },
  ],
  "frost-captain": [
    { ask: "Tell me about the storm!", answer: "Waves as high as a house! And on top of the biggest one, a Plumpuff, fast asleep." },
  ],
  "frost-captain-isle": [
    { ask: "Is your ship cold?", answer: "The ship is fine. It is the captain who is cold." },
  ],
  "frost-elder": [
    { ask: "Why do you live in the cold?", answer: "Snow remembers every step you take. It is good to live where somebody remembers." },
    { ask: "Are there more islands?", answer: "Many. I heard of some where it is warm. I do not believe it." },
  ],
  "diver-sela": [
    { ask: "What is under the ice?", answer: "Blue. Just blue, and a very surprised Frostlet." },
  ],
  "skier-ylva": [
    { ask: "How do you stop?", answer: "Stop? I usually wait for a tree." },
  ],
  "climber-tor": [
    { ask: "How strong are you?", answer: "I once carried a Glaciape home. It had a cold. It carried me back the next day." },
  ],
  "hall-scout-iver": [
    { ask: "Do you ever get warm?", answer: "In the summer. It was on a Thursday." },
  ],
  "warden-isolde": [
    { ask: "Why did the crest never leave?", answer: "Nobody ever carried it out. I hoped somebody would. Do not tell them I said that." },
    { ask: "Do you ever smile?", answer: "I am smiling now. It is a very small one. It is cold in here." },
  ],
  "caravan-nima": [
    { ask: "What is the desert like?", answer: "Hot, huge and full of stars. And the camels sing. Badly." },
  ],
  "caravan-nima-oasis": [
    { ask: "Do you ever get lost?", answer: "Never. Sometimes the road gets lost, and then I wait for it." },
  ],
  "oasis-elder": [
    { ask: "Tell me an old story!", answer: "The first Dunekit asked the moon for a drink. The moon had no cup, so it cried a pool. You are standing next to it." },
    { ask: "Is Azhar really that wise?", answer: "He is. But he cannot find his glasses. They are on his head." },
  ],
  "well-keeper-noor": [
    { ask: "Can I drink from it?", answer: "Of course. The water belongs to everybody who says thank you." },
    { ask: "Who drinks here at night?", answer: "Hexlets, on tiptoe. They think I am asleep. I let them think so." },
  ],
  "glassblower-lior": [
    { ask: "What are you making?", answer: "A bottle. Or a vase. The glass decides, and I nod as if I knew it all along." },
    { ask: "Do you burn your fingers?", answer: "Only when somebody asks me questions. Ouch. See?" },
  ],
  "mapmaker-ziv": [
    { ask: "Where am I right now?", answer: "Here. I am quite sure of that one. Everything else may have moved." },
    { ask: "Can I have a map?", answer: "Take last year's. It is wrong, but it is very pretty." },
  ],
  "potter-amal": [
    { ask: "What is your best pot?", answer: "The one with the crack. The light comes through it in the evening." },
    { ask: "Is there a Toastail in there?", answer: "Shh. There are three. They think I have not noticed." },
  ],
  "oasis-kid-remi": [
    { ask: "Do you want to be a trainer?", answer: "I am going to be the BEST trainer! But first I have to be home before dinner." },
    { ask: "What did the canyon say?", answer: "I told it a secret and it told EVERYBODY." },
  ],
  "zuri-dunes": [
    { ask: "Have you ever lost?", answer: "Once. To a tortoise. It cheated." },
  ],
  "zuri-canyon": [
    { ask: "Are you talking to yourself?", answer: "To the canyon! It is the only one here who always lets me finish." },
  ],
  "zuri-gate": [
    { ask: "What is your grandfather like?", answer: "He wins at everything and then says it was the wind. Do you know how annoying that is?" },
  ],
  "dune-runner-sami": [
    { ask: "Is the sand not hot?", answer: "That is the trick! If you run fast enough, your feet do not notice." },
  ],
  "falconer-hana": [
    { ask: "What do your birds eat?", answer: "Seeds, dates and my hat. It was a good hat." },
  ],
  "digger-quill": [
    { ask: "What is the oldest thing you found?", answer: "A footprint, two hundred million years old. And right next to it, somebody had slipped." },
  ],
  "climber-reza": [
    { ask: "How do you get down again?", answer: "I am still working on that part." },
  ],
  "dancer-leila": [
    { ask: "How do you do that trick?", answer: "I practise in front of a mirror. The mirror is very tired." },
  ],
  "hall-scout-tarek": [
    { ask: "Why is it always noon in here?", answer: "The Warden likes short shadows. And lunch." },
  ],
  "warden-azhar": [
    { ask: "Did you know I was coming?", answer: "The desert whispered it. Also, Zuri ran in and shouted it." },
    { ask: "What is a mirage?", answer: "A wish, standing far away. Walk towards it. Sometimes it turns out to be water." },
  ],
  "skipper-lani": [
    { ask: "Is the boat safe?", answer: "She has sunk only twice, and both times she came up again. That is a good boat." },
  ],
  "skipper-lani-isles": [
    { ask: "Which island is your favourite?", answer: "The one that swims away at night. I have never told anybody where it goes." },
  ],
  "isles-elder": [
    { ask: "Tell me about your friend!", answer: "Big, green, and slow at cards. He always let me win. I found out forty years later." },
    { ask: "What is the sea saying?", answer: "\"Come in.\" It has been saying that for seventy years. It never gives up." },
  ],
  "net-mender-isa": [
    { ask: "How many knots are in a net?", answer: "I stopped counting when I fell asleep. That happens at about nine hundred." },
    { ask: "Are you angry at the Pipuffs?", answer: "One brought me a button yesterday. It was my own button. But it was a kind thought." },
  ],
  "shell-seller-miko": [
    { ask: "Which shell is the prettiest?", answer: "The one you found yourself. I should not say that, I sell them." },
    { ask: "Does anybody live in them?", answer: "I always knock first. Once somebody said \"come in\"." },
  ],
  "boatwright-hakon": [
    { ask: "How long does a boat take?", answer: "One winter to build it, and one summer to stop being worried about it." },
    { ask: "What is this one called?", answer: "\"Maybe\". Because when they ask if it floats, I can tell the truth." },
  ],
  "lamp-keeper-suri": [
    { ask: "Is it hard to stay up all night?", answer: "Not when the sea keeps you company. It snores a little." },
    { ask: "What do three blinks mean?", answer: "I have a theory. I think it means \"nice hat\"." },
  ],
  "isles-kid-pepe": [
    { ask: "How long can YOU hold your breath?", answer: "Watch! ...... Four! Four whole seconds!" },
    { ask: "What is your cousin Rio like?", answer: "He is the coolest person in the world. He once slept through his own birthday." },
  ],
  "rio-beach": [
    { ask: "Do you ever wake up early?", answer: "I tried it once. It was dark. I do not think it was finished yet." },
  ],
  "rio-grotto": [
    { ask: "What snack did you bring?", answer: "Coconut. Had. I had coconut." },
  ],
  "rio-gate": [
    { ask: "Are you nervous?", answer: "Is that what this is? I thought I was hungry." },
  ],
  "surfer-koa": [
    { ask: "Will you teach me to surf?", answer: "Lesson one: stand up. Lesson two: fall down. Lesson three is the same as lesson one." },
  ],
  "birder-elin": [
    { ask: "Which bird is the rarest?", answer: "The one behind you. Do not turn round. ...It is gone." },
  ],
  "reef-warden-tia": [
    { ask: "Does the coral feel me?", answer: "It feels everything, very slowly. It will notice you in about a week." },
  ],
  "caver-bram": [
    { ask: "Are there bats in here?", answer: "Only friendly ones. They have better manners than I do." },
  ],
  "gem-cutter-yara": [
    { ask: "Which gem is worth the most?", answer: "The one somebody gives you. I have cut thousands, and that is still the answer." },
  ],
  "hall-diver-noa": [
    { ask: "How deep is the pool?", answer: "Yes." },
  ],
  "warden-marisol": [
    { ask: "Is it dark down there?", answer: "At first. Then your eyes learn, and you see that the dark was full of lights all along." },
    { ask: "Was Rio a good pupil?", answer: "He fell asleep under water. Nobody has ever been so calm. I was furious, and very proud." },
  ],
  "pathfinder-wren": [
    { ask: "How do you find the way?", answer: "I ask the moss. It always grows on the side where I forgot to look." },
  ],
  "pathfinder-wren-jungle": [
    { ask: "Does it always rain here?", answer: "No. Sometimes it is only getting ready to." },
  ],
  "jungle-elder": [
    { ask: "Who built the temple?", answer: "Somebody with short legs. Look at the steps. That is all we know." },
    { ask: "How old are you?", answer: "Younger than the bridge, older than the soup." },
  ],
  "drum-maker-tobo": [
    { ask: "Can I try the drum?", answer: "Listen first. Then play. Then listen again. Two thirds of drumming is ears." },
    { ask: "Do the neighbours complain?", answer: "The trees? They asked me to play louder." },
  ],
  "weaver-lio": [
    { ask: "What is the blanket called?", answer: "I call it \"Tuesday\". It felt right." },
    { ask: "Do you ever make a mistake?", answer: "Every day. I weave it in. Later everybody asks how I did that part." },
  ],
  "orchid-keeper-fenna": [
    { ask: "Do you talk to your orchids?", answer: "No, that would be silly. I sing to them." },
    { ask: "Which one is the oldest?", answer: "That one. It has seen three grandmothers and a flood. It prefers the flood." },
  ],
  "bridge-builder-maro": [
    { ask: "Is this bridge safe?", answer: "I sleep on it. My wife says that is not an answer." },
    { ask: "Why do they sway?", answer: "A bridge that bends does not break. Try it yourself. No, not on the bridge!" },
  ],
  "jungle-kid-nim": [
    { ask: "Do you discover things too?", answer: "I discovered a stick! It is a very good stick. Do you want to hold it?" },
    { ask: "Do you miss your sister?", answer: "No! ...A bit. She does the funny voices when she reads to me." },
  ],
  "juno-trail": [
    { ask: "What else did you discover?", answer: "Juno Rock, Juno Puddle and Juno Other Puddle. The second puddle was a surprise." },
  ],
  "juno-court": [
    { ask: "What names did you pick?", answer: "\"Junopolis\" was number one. Nim says it sounds like a sneeze." },
  ],
  "juno-gate": [
    { ask: "Will you draw a new map?", answer: "Yes. With people on it this time. You are in the middle. Do not get a big head!" },
  ],
  "botanist-hale": [
    { ask: "Which plant bit you?", answer: "The one with the innocent face. They all have innocent faces. That is the problem." },
  ],
  "climber-oka": [
    { ask: "How was the view?", answer: "Green, then greener, and one Glidgit laughing at me." },
  ],
  "picture-hunter-mila": [
    { ask: "Can I see your pictures?", answer: "This one is a tree. This is a tree too. And this... no, wait. That tree has eyes!" },
  ],
  "ruin-reader-renn": [
    { ask: "What does this wall say?", answer: "\"Please wipe your feet.\" Nine hundred years old, and still good advice." },
  ],
  "vine-runner-adi": [
    { ask: "Have you ever fallen?", answer: "I prefer to say that the ground came up to meet me." },
  ],
  "hall-keeper-sanna": [
    { ask: "Do you count the leaves?", answer: "Every morning. Four thousand and twelve. Thirteen, now. That one is yours, on your shoe." },
  ],
  "warden-kapok": [
    { ask: "Why do you speak so slowly?", answer: "...... Do I?" },
    { ask: "What do trees think about?", answer: "About water. About light. And now and then, about a bird that did not come back this spring." },
  ],
  "driver-dot": [
    { ask: "How fast does she go?", answer: "As fast as she likes. On Sundays, a little slower. She enjoys the view." },
    { ask: "Why is she called Old Punctual?", answer: "Because she is old. The other half we do not discuss in front of her." },
  ],
  "driver-dot-tickerby": [
    { ask: "Are you never late?", answer: "Never. If we arrive later, they move the clock. There are ten thousand of them, one will always agree with us." },
  ],
  "clockmaker-anselm": [
    { ask: "How do you repair a clock?", answer: "First you listen. Most of them are not broken. They are only tired of being looked at." },
    { ask: "Which clock do you like best?", answer: "The one in the kitchen. It has been wrong for fifty years, and dinner was never late." },
  ],
  "baker-rosa": [
    { ask: "What does the oven sing?", answer: "Old songs, mostly. When the rolls burn, something sad." },
    { ask: "May I taste one?", answer: "Take two. One for you, and one for whoever is looking out of your bag." },
  ],
  "lamplighter-otto": [
    { ask: "Do you ever forget a lamp?", answer: "Once. A cat sat under it all night and waited. I have never forgotten one since." },
    { ask: "Is it a lonely job?", answer: "No. Every window I pass says good evening. Some of them mean it." },
  ],
  "station-master-finn": [
    { ask: "When does the train really leave?", answer: "In four minutes! I have just told you. Do you want to miss it?" },
    { ask: "May I blow the whistle?", answer: "Nobody may blow the whistle. ...One very small toot. Quickly, before Dot looks!" },
  ],
  "window-washer-bo": [
    { ask: "Is it high up there?", answer: "Only when you look down. So I look at my face in the glass. It is always surprised." },
    { ask: "What do you see from the tower?", answer: "The whole valley, and all the places where I should have wiped again." },
  ],
  "vale-kid-tess": [
    { ask: "Why is Felix always in a hurry?", answer: "He says that he is saving time. I asked him where he keeps it. He did not know!" },
    { ask: "What do you want to be?", answer: "Eight! And after that, nine." },
  ],
  "felix-fields": [
    { ask: "Why are you in such a hurry?", answer: "This question alone cost me two seconds. And the answer three more!" },
  ],
  "felix-foundry": [
    { ask: "What do you do with the time you save?", answer: "I... put it aside. For later. You are asking very slow questions today." },
  ],
  "felix-hall": [
    { ask: "Do you miss the stopwatch?", answer: "Less every minute. I think. I have no way to check!" },
  ],
  "cog-polisher-emil": [
    { ask: "Which tooth is it today?", answer: "The forty-first. A very fine tooth. I am looking forward to the forty-second." },
  ],
  "mill-keeper-berta": [
    { ask: "What do you grind?", answer: "Flour in the morning, coffee at noon. In the evening only the wind." },
  ],
  "scrap-collector-juri": [
    { ask: "What is your best find?", answer: "A key. I have no idea what it opens. That is what makes it the best." },
  ],
  "stoker-hanne": [
    { ask: "Who started the fire?", answer: "My great-grandmother. She only wanted to make tea." },
  ],
  "hammer-smith-boris": [
    { ask: "Is it always this loud here?", answer: "A CLOUD? No, no! It is just the hammer!" },
  ],
  "bell-ringer-cleo": [
    { ask: "Is the bell not very loud?", answer: "The bell is not the loud part. The loud part is the silence afterwards." },
  ],
  "warden-horatia": [
    { ask: "What time is it?", answer: "Now. It is always now. That is the first thing that I teach." },
    { ask: "What do you do when a clock stops?", answer: "I thank it. Then I wind it up again. Everybody may rest for a moment." },
  ],
  "tunnel-guide-bruna": [
    { ask: "Who dug this tunnel?", answer: "Nobody. The lava ran through, the outside went hard, the inside ran on. Then it was gone, and the hole stayed. Lava never tidies up." },
    { ask: "Is it dark in there?", answer: "Only until you put the lamp out. Then it is very dark. I do not recommend it." },
  ],
  "tunnel-guide-bruna-scoria": [
    { ask: "Why do you get lost outside?", answer: "Too many directions! In a tunnel there are two. One of them is always right." },
  ],
  "mountain-listener-ambra": [
    { ask: "What is the mountain saying?", answer: "Just now? Something about his back. At four hundred thousand years you may complain about your back." },
    { ask: "Is it dangerous here?", answer: "Oh, he is polite. Before he does anything, he clears his throat for a week or two. We always had time for the washing." },
  ],
  "egg-cook-mette": [
    { ask: "What happened in the orange pool?", answer: "I put an egg in and I took a spoon out. Without the egg. And later without the spoon." },
    { ask: "May I have an egg?", answer: "Of course. Hard, soft or surprised?" },
  ],
  "roof-gardener-lisbet": [
    { ask: "What grows on your roof?", answer: "Grass, daisies, a small birch. And since Tuesday a Basalamb. I do not know how it got up there either." },
    { ask: "Does the rain come in?", answer: "Never. The roof drinks it. On hot days it gets thirsty, then I go up with the can." },
  ],
  "volcano-kid-timo": [
    { ask: "What are you playing?", answer: "Volcano! I am the volcano. You have to run away now. Slowly, please, I only have short legs." },
    { ask: "Are you afraid of the mountain?", answer: "No! He is afraid of my mum. When she calls me for dinner, he goes very quiet." },
  ],
  "bath-keeper-onni": [
    { ask: "Which bath is the best?", answer: "The one that you are sitting in. That is the whole secret, and I charge nothing for it." },
    { ask: "How long may I stay in?", answer: "Until your fingers look older than you. Then out, and a glass of water." },
  ],
  "vika-springs": [
    { ask: "Why are you so angry?", answer: "I am NOT... All right. The soup was too hot. Then it was too cold. And it was the SAME soup!" },
  ],
  "vika-glass": [
    { ask: "Does counting help?", answer: "One. Two. Three. You see? I am at three, and you are still standing. It works brilliantly." },
  ],
  "vika-crater": [
    { ask: "How do you feel now?", answer: "Like a kettle after the tea. Still warm. Only nothing rattles any more." },
  ],
  "ash-sweeper-nils": [
    { ask: "Do you never want to give up?", answer: "Every day at four. But at four there is cake." },
  ],
  "spring-painter-ines": [
    { ask: "Which colour is missing?", answer: "Purple. I have asked the spring for it. It is thinking about it. Springs take their time." },
  ],
  "fire-walker-teo": [
    { ask: "Why do you not wear shoes?", answer: "I had some. They stopped in the middle to think about it." },
  ],
  "lava-fisher-rurik": [
    { ask: "What bait do you use?", answer: "Cheese. If nothing bites, at least there is toasted cheese. I have not gone hungry once in eleven years." },
  ],
  "glass-walker-dunya": [
    { ask: "Can I see my face?", answer: "In every piece. Take the one that you like best. I took the one where I am a little taller." },
  ],
  "crater-keeper-solveig": [
    { ask: "Has the crater ever been gone?", answer: "Once, for one whole morning. It was fog. I have never been so relieved in my life." },
  ],
  "warden-brann": [
    { ask: "Do you never lose your temper?", answer: "I did, once. I broke a cup. It took me one minute to break it and one winter to glue it. Since then I do my sums first." },
    { ask: "What is in the tea?", answer: "Mountain herbs, honey and a little patience. The patience takes longest." },
  ],
  "digger-dibble": [
    { ask: "Did you dig that all by yourself?", answer: "Oh yes. I meant to be home for lunch. That was in spring." },
    { ask: "What is down there?", answer: "Home! Mushrooms as tall as your trees, a lake, and soup. Mostly soup." },
  ],
  "digger-dibble-diggleby": [
    { ask: "Is the lift safe?", answer: "The rope is new, the bucket is old, and I am somewhere in between. Nobody has ever complained on the way down." },
  ],
  "grandpa-loam": [
    { ask: "How old is Diggleby?", answer: "My grandfather dug this square. His grandfather dug the hole that he fell into. So, quite old." },
    { ask: "What do you want to know about the sky?", answer: "Who holds it up? And does he ever get a holiday?" },
  ],
  "soup-cook-bramble": [
    { ask: "What is in the soup today?", answer: "Mushrooms. And a secret. The secret is also a mushroom." },
    { ask: "May I have a bowl?", answer: "You are holding one already. Everybody is always holding one already. That is how I cook." },
  ],
  "lamp-gardener-fern": [
    { ask: "How do you grow a lamp?", answer: "Good soil, a little water, and never tell it that it is only a mushroom." },
    { ask: "Do the lamps sleep?", answer: "At noon, for an hour. Then the whole village walks about with its arms stretched out." },
  ],
  "hollow-kid-pip": [
    { ask: "Are you not afraid of the dark?", answer: "Which dark? Oh, THAT! That is just the inside of the outside." },
    { ask: "What do you want to be one day?", answer: "Tall! Or a hole. I have not decided." },
  ],
  "boatman-hollis": [
    { ask: "Why did you become a boatman?", answer: "It was the only hat that fitted me." },
    { ask: "How deep is the lake?", answer: "I let a string down once, with a stone. I ran out of string. Then I ran out of stone, I do not know how." },
  ],
  "nico-wood": [
    { ask: "Why do you carry so many lamps?", answer: "One for the front, one for the back, one for each side. And one in case the others are frightened." },
  ],
  "nico-lake": [
    { ask: "What did you say to the dark?", answer: "Hello, I am Nico, I am new here. You have to begin somehow." },
  ],
  "nico-ring": [
    { ask: "Are you still afraid?", answer: "Yes. But now I am afraid and curious. Curious walks in front." },
  ],
  "mushroom-picker-wilma": [
    { ask: "Can one eat the big red ones?", answer: "Once." },
  ],
  "root-carver-alder": [
    { ask: "What are you carving now?", answer: "A tree with the roots on top. Everybody down here says it is my best work." },
  ],
  "echo-singer-lina": [
    { ask: "Does the echo ever sing first?", answer: "Once. I turned round and went home, and I did not sing for a week." },
  ],
  "drip-counter-edda": [
    { ask: "Is that not boring?", answer: "Boring? Drop three hundred thousand was a little bit sideways! I hardly slept." },
  ],
  "cave-swimmer-marlo": [
    { ask: "Is the water cold?", answer: "Only until you are blue. After that it is lovely." },
  ],
  "ring-keeper-tansy": [
    { ask: "Who was the fifteenth mushroom?", answer: "He had a hat, a suitcase and very good manners. He sends a card every winter." },
  ],
  "warden-barnaby": [
    { ask: "How can you hear so well?", answer: "I do not talk so much, my dear. You would be surprised how loud everything is behind that." },
    { ask: "Have you ever been up there?", answer: "Once, as a boy. I sat in a meadow at night and heard the grass grow. I still think of it. Such a crowd!" },
  ],
  "herald-pim": [
    { ask: "Where does the stair go?", answer: "Up! Then further up! Then there is a short flat bit, where everybody says: is that all? And then up." },
    { ask: "What do you announce up there?", answer: "Everything. Yesterday I announced that it was yesterday. They were very surprised." },
  ],
  "herald-pim-feathergate": [
    { ask: "How many steps are there?", answer: "Four hundred and twelve. Or four hundred and eleven, and one that I dreamt." },
  ],
  "old-sir-oswin": [
    { ask: "Will the king come back?", answer: "Certainly. He has got the key to the pantry. We go in through the window until then." },
    { ask: "Were you in many battles?", answer: "In one. It was about the last pancake. I still have the scar, and she still has the pancake." },
  ],
  "baker-barley": [
    { ask: "Which bread is the best?", answer: "The one under your arm. You have not got one? Now you have got one." },
    { ask: "Do you eat your own bread?", answer: "Never! ...Mmpf. What makes you ask?" },
  ],
  "castles-kid-nib": [
    { ask: "Are you not afraid up here?", answer: "Of what? Down is only up from the other side." },
    { ask: "What do you want to be one day?", answer: "A knight! Or a weathercock. They stand even higher." },
  ],
  "cloud-shepherd-moss": [
    { ask: "How do you herd clouds?", answer: "You walk very slowly in the direction where they are going anyway. And then you look proud." },
    { ask: "Do they ever run away?", answer: "Every evening. In the morning they are back, and act as if nothing had happened." },
  ],
  "rime-gardener-hazel": [
    { ask: "Why do the roses not wither?", answer: "They have forgotten how. I shall not be the one to remind them." },
    { ask: "Do you have a favourite rose?", answer: "The crooked one at the back. It leans over when I come. Or it is the wind. I have not asked." },
  ],
  "tilda-spans": [
    { ask: "Is your armour not too big?", answer: "I shall grow into it. The book says: with patience. Clonk. That was my elbow." },
  ],
  "tilda-gardens": [
    { ask: "Does the book help you?", answer: "It always knows what I should do. It never knows what I should do NOW." },
  ],
  "tilda-hall": [
    { ask: "What is on your next page?", answer: "A knight takes off the armour when it is too warm. I am looking forward to that page." },
  ],
  "marble-polisher-otis": [
    { ask: "What happens when it rains?", answer: "Up here it rains downwards from us. That is the best thing about this job." },
  ],
  "sir-tumbleton": [
    { ask: "A goat who is afraid of heights?", answer: "Shh! Not so loud! My mother lives on a chimney." },
  ],
  "cloud-fisher-cormac": [
    { ask: "What do you use for bait?", answer: "A little sunshine and a piece of cheese. The cheese is for me." },
  ],
  "ice-sculptor-anouk": [
    { ask: "What if your figures melt?", answer: "Then I have made a puddle. My puddles are very well thought of, too." },
  ],
  "flag-seamstress-philippa": [
    { ask: "What is on the goats' own flag?", answer: "A goat eating a flag. On that flag there is a goat eating a flag. I went half blind." },
  ],
  "chamberlain-fenella": [
    { ask: "Why is there no roof?", answer: "The four winds could not agree by which window to come in. So now there are no windows, and no roof, and no arguing." },
  ],
  "warden-capriola": [
    { ask: "What are you knitting?", answer: "A scarf for the castle, dear. The big tower has a cold. You can hear it whistle at night." },
    { ask: "Would you like the king to come back?", answer: "I have kept his chair warm for three hundred years. He may have it back at once. If he brings the bread." },
  ],
  "usher-smudge": [
    { ask: "Why is the mirror so crooked?", answer: "It has laughed too much. You would look like that as well after sixty summers of funny faces." },
    { ask: "Do you ever go through it yourself?", answer: "Every evening. Out I come tall and thin, and by breakfast it has worn off. The trousers suffer." },
  ],
  "usher-smudge-stubtown": [
    { ask: "What do people usually forget here?", answer: "The time. And umbrellas. We have got ninety-one umbrellas and no time at all." },
  ],
  "old-stub": [
    { ask: "Why did the visitors stop coming?", answer: "It rained one Sunday. The next Sunday they had got used to staying at home. That is how it goes with the important things: nobody ever decides them." },
    { ask: "What would you do if they all came back?", answer: "First I should check their tickets. Then I should cry a little, behind the booth. Then I should check them again." },
  ],
  "popcorn-butters": [
    { ask: "What is in the glass box?", answer: "The first popcorn I ever made. It is forty years old. It looks exactly like today's. Do not think about that for too long." },
    { ask: "Why do you live in a popcorn stand?", answer: "My grandmother moved in under it for the warmth. Then for the smell. Then for the popcorn. We are a family with principles." },
  ],
  "park-kid-fizz": [
    { ask: "Do you not get dizzy?", answer: "I AM dizzy! It is the best thing there is! Everything goes round, and it does not cost a thing!" },
    { ask: "Which horse is the best?", answer: "The one that is just coming. Quick, quick! ...Missed it. But look, there is another one!" },
  ],
  "carousel-keeper-cosmo": [
    { ask: "How old is the carousel?", answer: "Ninety. The left half. The right half I put on later, but do not tell the left half." },
    { ask: "Who plays the music?", answer: "A drum with two thousand little pins. One of them is bent. I could straighten it, but then it would not be our song." },
  ],
  "sweeper-juniper": [
    { ask: "What was the strangest thing you ever found?", answer: "A key, with a little note on it: this one, whatever you do, never lose. I am still looking for the door. In the evenings." },
  ],
  "magnus-midway": [
    { ask: "Can you show me a trick?", answer: "Certainly! Think of a number. Seven! No? Nine! No? Do not help me! ...Is it a number I know?" },
  ],
  "magnus-meadow": [
    { ask: "Why is the hat so big?", answer: "It was my grandfather's. He said: you will grow into it. He did not say whether he meant me or my ears." },
  ],
  "magnus-ring": [
    { ask: "What is the secret of magic?", answer: "You have to be the one who is most surprised. The others then come along all by themselves." },
  ],
  "ring-tosser-greta": [
    { ask: "What does one win here?", answer: "A spoon. With ten spoons you get a big spoon. My aunt has got the ladle. We do not talk to her any more." },
  ],
  "mighty-morris": [
    { ask: "How did you become so strong?", answer: "Every morning I lift something that is one gram heavier than yesterday. Tomorrow it is the turn of a slightly fatter duck." },
  ],
  "floss-spinner-mirek": [
    { ask: "How much sugar is in there?", answer: "Next to nothing! It is nearly all air. Very, very sweet air. My dentist sends me flowers." },
  ],
  "coaster-tester-rudi": [
    { ask: "Are you never afraid?", answer: "Every time! That is the job. The day I am not afraid any more, there is something wrong with the coaster. Or with me." },
  ],
  "stilt-walker-lena": [
    { ask: "What is it like up there?", answer: "Quiet. You see everybody's bald patch and you say nothing. That is what makes a good stilt walker." },
  ],
  "madame-velvet": [
    { ask: "What does my future look like?", answer: "Long. With many corners. At the third corner there will be soup. More I may not say, otherwise the soup gets cold." },
    { ask: "Is that crystal ball real?", answer: "It is a doorknob, darling. But a doorknob has seen so many people come and go. Whom would you rather ask?" },
  ],
  "warden-ottoline": [
    { ask: "Do you miss the crowd?", answer: "I have kept a seat for every single one of them. Three hundred and twelve. I dust them on Mondays. You never know who will have time tomorrow." },
    { ask: "What makes a good show?", answer: "That somebody at the very back forgets to eat their ice cream. Then it melts, and they do not mind." },
  ],
  "lending-owl-tuffet": [
    { ask: "How does one get into a book?", answer: "The way everybody does. You begin at the front, and suddenly it is dark outside and supper is cold." },
    { ask: "How did you get that book here?", answer: "Nine of us carried it. It took four days. Then we saw that it opens to the other side." },
  ],
  "lending-owl-tuffet-hushwick": [
    { ask: "How long may I borrow a book for?", answer: "Fourteen days. Or until you are grown up. We are not quite so strict with that rule as we look." },
  ],
  "old-footnote": [
    { ask: "Who built this library?", answer: "Readers. Very big ones. They took a book, sat down, and grew.(4) ...(4) Or they were like that before. Nobody asked in time." },
    { ask: "Why do you only talk in footnotes?", answer: "At the top of the page everybody shouts. Down at the bottom you can say what you really mean.(5) ...(5) Good to have you here." },
  ],
  "tea-maker-thimble": [
    { ask: "Is it not damp, living in a teapot?", answer: "Only on Thursdays. On Thursdays I forget that I live in it, and put the kettle on." },
    { ask: "What do owls like to drink best?", answer: "Something hot, late at night, with somebody who does not say much. The tea hardly matters." },
  ],
  "little-comma": [
    { ask: "Why do you stop so often?", answer: "Because, a comma, means: breathe! If you, do not breathe, you fall over. I have, tried it!" },
    { ask: "What do you want to be one day?", answer: "An exclamation mark! They are, taller!" },
  ],
  "bookbinder-gluebell": [
    { ask: "Which book was the hardest to mend?", answer: "A small one about friendship. Somebody had torn it in two. I did not glue it. I read it to both of them, and they did it themselves." },
    { ask: "What is stuck to your wing?", answer: "A ruler, two biscuits, and Rustle's hat. He knows. He comes to visit it on Sundays." },
  ],
  "leaf-raker-rustle": [
    { ask: "Do you never finish?", answer: "I nearly did, once. In March. There was one single leaf left. I could not do it. I put it back on the tree." },
  ],
  "penny-row": [
    { ask: "Why do you read the ending first?", answer: "Because otherwise something might happen! Do you know how many books have something happening in them? Almost all of them!" },
  ],
  "penny-glade": [
    { ask: "What was the cat called?", answer: "Button. She had one white paw. I still remember everything about her. Only not how it went on." },
  ],
  "penny-page": [
    { ask: "What is it like, not knowing?", answer: "Like jumping off the wall when somebody down there is holding out their arms. You are quite sure that they are there. You just have not looked." },
  ],
  "day-watchman-nod": [
    { ask: "Do you ever see any thieves?", answer: "Every day! In my dreams. I have arrested hundreds. One of them was a very large cheese." },
  ],
  "bookworm-bette": [
    { ask: "Don't you bump into things?", answer: "All the time! I have apologised to every single tree here. With one of them I have been friends ever since." },
  ],
  "overdue-oscar": [
    { ask: "Is the book good, at least?", answer: "I have read it two hundred and six times. The dragon gets me every time. ...What? No, I am not crying. That is the dust behind this shelf." },
  ],
  "leaf-presser-linnea": [
    { ask: "What do you do with all the leaves?", answer: "I write the day on them. This one: a Tuesday, sun, met somebody on the path. In winter I take out the Tuesday and hold it up to the lamp." },
  ],
  "crossword-casimir": [
    { ask: "What is the hardest word you know?", answer: "\"Set\". Three letters, four hundred meanings. There are nights when I lie awake because of it." },
  ],
  "scribe-blot": [
    { ask: "Whom do you write all those letters to?", answer: "Everybody. Last year I wrote to the moon. No answer so far. But it has been looking much friendlier since." },
  ],
  "warden-prudence": [
    { ask: "Who were the big readers?", answer: "I only know what they left behind: a cup of tea, a blanket, and the lamp switched on. Nobody leaves the lamp on who is not going to come back." },
    { ask: "Is it always this quiet here?", answer: "Listen again. The leaves, the pages, somebody turning over in their sleep. That is not quiet. That is a very long sentence, spoken very softly." },
  ],
  "bone-finder-scoop": [
    { ask: "How did you find that shell?", answer: "I was looking for a potato. That there is not a potato. I noticed it quite early on, after about eleven years of digging." },
    { ask: "Why does the way go round and round?", answer: "A shell like that grows by one little room a year. You walk past every single year. In the middle it is still quite early. Mind your head, and mind the Tuesday." },
  ],
  "bone-finder-scoop-stillhere": [
    { ask: "What do you do with everything you find?", answer: "I dust it off, look at it for a while, and put it back. It was lying so nicely. The spade I take home with me." },
  ],
  "granny-yesterday": [
    { ask: "How old are you?", answer: "Old enough to stop counting, and young enough to be asked. When I was small, this valley was still flat." },
    { ask: "Why did you never leave the valley?", answer: "We cannot fly, we do not run, and there are three steps up to the shell. We talked it over. We are still talking it over." },
    { ask: "Is something going to hatch out of the Big Egg?", answer: "Of course. Today! I have been saying so every morning, and one of these mornings I shall be right. All the others were a rehearsal." },
  ],
  "porridge-cook-stodge": [
    { ask: "What goes into your porridge?", answer: "Oats, water, and a stone. The stone comes out again afterwards. It has been in the family for a very long time." },
    { ask: "Does nobody get tired of porridge?", answer: "On Wednesdays I leave the stone out. You should see the faces! Half the village stays at home." },
  ],
  "little-peck": [
    { ask: "How high did you fly today?", answer: "Up to the bench! From the bench I then flew down again. That bit goes much faster!" },
    { ask: "Do dodos fly at all?", answer: "Granny says no. But Granny also says that we died out. So!" },
  ],
  "knitter-purl": [
    { ask: "What will you do when it is finished?", answer: "By then it will have grown, and I shall start again at the bottom. One does not knit so as to be finished, dear. One knits so that somebody is warm." },
    { ask: "Who taught you to knit?", answer: "My mother. She started this one. The red stripe is hers. I always go round it very carefully." },
  ],
  "postbird-dawdle": [
    { ask: "Have you ever been in time?", answer: "Once. It was dreadful! Nobody was at home yet, and then I did not know where to go with my feet." },
    { ask: "What do people write to you?", answer: "To me? Nobody. I only bring them. ...Well, that is odd. In three hundred years nobody has asked me that. I think I am going to sit down for a moment." },
  ],
  "hugo-deep": [
    { ask: "How do you know which bone goes where?", answer: "By feeling! And by trying it out. And by feeling where it hurts when it falls on my foot. I have a system." },
  ],
  "hugo-skeleton": [
    { ask: "Why don't you ask somebody?", answer: "Because then they would know that I don't know! ...That was said very loudly just now, wasn't it? The skull has got such an echo." },
  ],
  "hugo-step": [
    { ask: "Is asking still hard?", answer: "Every time! My ears go red, and then somebody says \"but of course\". Nobody told me that part. It is nearly always \"but of course\"!" },
  ],
  "egg-sitter-plume": [
    { ask: "Don't you get bored?", answer: "Bored? I have eleven of them to talk to! The striped one is a good listener. The ball always wants to go last." },
  ],
  "fern-counter-ilse": [
    { ask: "How many ferns are there?", answer: "More than yesterday. That is the trouble: while I am counting at the back, they grow at the front. I think they are doing it on purpose. I think they like being counted." },
  ],
  "monster-painter-paolo": [
    { ask: "Would you paint me?", answer: "Let me see... The chin, terrifying! The eyebrows, a thunderstorm! ...No. It is no use. You look friendly as well. It is this valley, there is something in the light." },
  ],
  "bone-polisher-bruno": [
    { ask: "Who asked you to polish it?", answer: "Nobody. It was lying there, so big and so dusty, and I thought: you have come such a long way. Somebody ought to do something nice for you." },
  ],
  "tar-wader-tuula": [
    { ask: "How do you get out again?", answer: "Slowly. Whoever pulls, stays. Whoever stands still and tells it something gets let go at some point. I believe it is just lonely." },
  ],
  "weather-watcher-drizzle": [
    { ask: "What is the weather going to be like?", answer: "Dry, with a slight chance of the end of the world. Around five it clears up. Take a jacket." },
  ],
  "warden-dodora": [
    { ask: "What were the big ones like?", answer: "They always walked round us. Every single time. Can you imagine it, as big as a hill, and looking where they put their feet? That is how you tell that somebody is big." },
    { ask: "What will you do now?", answer: "Today I looked down for the first time. There are flowers in the footprint! They must have been there for years. I am going to be very busy." },
  ],
  "doorkeeper-burr": [
    { ask: "Why does nobody see the door?", answer: "Everybody is looking for something big. This is something small, with a handle. I wave at people. They wave back. Very nice people, all of them." },
    { ask: "Did you find the key?", answer: "Of course. It was in the lock. I had put it there so that I would not lose it. And then I lost the lock for a while." },
  ],
  "doorkeeper-burr-acornwick": [
    { ask: "Do you never go to Willowbrook yourself?", answer: "Once. Somebody gave me a peanut there. I was so pleased that I buried it at once. I have been looking for it ever since. That is why I know the way so well." },
  ],
  "great-aunt-filberta": [
    { ask: "What if nobody had forgotten that acorn?", answer: "Then it would have been eaten in January. One squirrel, one breakfast, and that would have been that. The world owes a great deal to people with a bad memory, child." },
    { ask: "How old is the tree?", answer: "We counted the rings once. We took turns. In the fourth year somebody sneezed. Since then we say: quite old." },
    { ask: "Why do the little ones leave home?", answer: "Because they are curious. Every spring, one from each part of the tree comes to the door, with a bundle on a stick. I put a nut in it. And then the nice doctor writes to me whom it went with. The letter about yours begins with: \"You can stop worrying.\"" },
  ],
  "nut-roaster-praline": [
    { ask: "What is your secret?", answer: "Butter, sugar, and never, ever turning round while you stir. I have been married for twenty years, and I know my husband mostly by his voice." },
    { ask: "What if somebody does bury a bag?", answer: "Then next year a tree will grow there with roasted nuts on it. Half the village believes that. Me too, a little. I have left a place free." },
  ],
  "little-kernel": [
    { ask: "What does the place look like?", answer: "Like a hill! A very small one. And next to it there is a stone. And then another stone. And... oh. There are an awful lot of stones here." },
    { ask: "How do you remember your secrets?", answer: "I say them to myself before I go to sleep: behind the root, behind the root, behind the root! In the morning I still know all of it. Only not which root." },
  ],
  "treasure-mapper-cashew": [
    { ask: "Why were nine of them in the kitchen?", answer: "Somebody had put them where they belong. That is the last place in which a squirrel would look." },
    { ask: "What do you do when you find a nut?", answer: "First we cheer. Then somebody makes a speech. And then we bury it again, in a safe place. ...Now that I say it out loud, I do see the problem." },
  ],
  "stair-keeper-twig": [
    { ask: "Why do you not move the bench?", answer: "We have tried. It is very heavy. After three steps one has to sit down for a moment. And what does one sit down on? You see." },
    { ask: "How often do you go up?", answer: "Once up, once down, every day. In between I drink a cup of tea. The cup is downstairs. The tea is upstairs. That was the other mistake in the planning." },
  ],
  "stair-keeper-twig-crown": [
    { ask: "Have you really counted all the steps?", answer: "Every single one. Two thousand nine hundred and ninety-nine. There is one that I always leave out. It creaks, and I think that it does not like being stepped on." },
  ],
  "ida-foot": [
    { ask: "Why do you have to be the first?", answer: "Because the first one is the one they remember! Who was the second on Cloud Summit, for example? You see? Nobody knows! ...Now I would like to know, though. I hope they are all right." },
  ],
  "ida-crown": [
    { ask: "Shall we go up together?", answer: "Together? But who would be the first then? ...Side by side? At the same moment? With the same foot? Hm. Nobody has ever tried that. We would be THE FIRST!" },
  ],
  "ida-nest": [
    { ask: "So what is the view like?", answer: "Do you see the green dot down there? That is Willowbrook. I ran past all of it. Next time I shall walk. ...No, not to win. Just walk. With somebody, perhaps." },
  ],
  "ripple-reader-selma": [
    { ask: "What does the water say about me?", answer: "One moment... \"Blub\". Oh! That is good. That is very good, even. Most people only get a \"glug\"." },
  ],
  "pebble-skipper-jonne": [
    { ask: "Do the sharks have names too?", answer: "Of course! Olav, Olav and Olav. I am not good at names. But when I call, everybody comes." },
  ],
  "hat-maker-rosalba": [
    { ask: "Would you make me a hat?", answer: "For that head? Turn round... A splendid head! Room for a brim, three flowers, and a small bird that never pays its rent. Come back in the spring. One must not rush a hat." },
  ],
  "sunbather-ingo": [
    { ask: "Do you never get hungry?", answer: "The cacti bring me berries. I never asked them to. They put them down on the edge of the towel and go away on tiptoe. I think they think that I am ill." },
  ],
  "nap-guard-dormer": [
    { ask: "Who guards the cubs when you are asleep?", answer: "I do not sleep! But if I did, which I do not, then the cubs would guard me. And put a blanket over me. A blue one. With stars. ...So I have heard." },
  ],
  "leaf-catcher-samara": [
    { ask: "And what if you miss one?", answer: "Then it lies down with the others, and that is nice as well. A wish that nobody has wished yet is not lost. It is only still free." },
  ],
  "wing-tester-amadou": [
    { ask: "What exactly are you afraid of?", answer: "Not of the flying. I have worked out the flying. Not of the landing either. Only of the one step in between, where I have to let go of the branch. It is a very good branch." },
  ],
  "warden-maple": [
    { ask: "Do the three kings never quarrel?", answer: "Once, about who has the best bed. One likes it wet, one likes it dry, and one likes it high up. Then they noticed that there was nothing to quarrel about, and were a little disappointed." },
    { ask: "Did she ever find her acorn?", answer: "She came back every autumn to look for it. And while she was thinking, she leaned against the tree. In the end she said: never mind, it is a good place for looking." },
  ],
};

/** Moments in a battle at which a trainer says something. */
export type BattleMoment = 'start' | 'hurt' | 'down' | 'last' | 'proud' | 'dodge';

/** Lines for the battle, by the last word of the trainer's name; `anyone` serves everybody else. */
export const BATTLE_LINES: Record<string, Partial<Record<BattleMoment, readonly string[]>>> = {
  anyone: {
    start: ["Here we go!", "Show me what you can do!", "This will be fun!"],
    hurt: ["Ouch! That was a good one.", "Hey, not bad at all!", "Hold on, we are not done yet!"],
    down: ["You did great. Rest now.", "That is all right, I have more!", "Wow, how did you do that?"],
    last: ["My last partner. Now it gets serious!", "Everything depends on you, friend!"],
    proud: ["Yes! Did you see that?", "That is what we practised!", "Keep going, you are doing well!"],
    dodge: ["Too quick for me!", "Whoa, nice dodge!"],
  },
  kai: {
    start: ["Do not go easy on me!"],
    hurt: ["Argh! You practised that one!"],
    last: ["This is it. For the win!"],
    proud: ["Ha! Still think you are faster?"],
  },
  tessa: {
    start: ["Stand firm, my stones."],
    hurt: ["A crack. Only a small one."],
    last: ["The last stone holds the whole wall."],
  },
  nilo: {
    start: ["Let the water rise."],
    hurt: ["A fine wave! Now comes mine."],
    last: ["The tide always comes back."],
  },
  sol: {
    start: ["Light the forge!"],
    hurt: ["Good! Now you are burning too!"],
    last: ["One spark is enough!"],
  },
  oriel: {
    start: ["Let them hear us in the back row!"],
    hurt: ["Oh, I have missed this!"],
    last: ["Seven seasons, one last dance."],
  },
  vesna: {
    start: ["Count the seconds."],
    hurt: ["Lightning strikes twice, you know."],
    last: ["Now the real storm begins."],
  },
  isolde: {
    start: ["Do not slip."],
    hurt: ["Hm. You are warmer than you look."],
    last: ["The coldest hour comes last."],
  },
  azhar: {
    start: ["Look closely, traveller."],
    hurt: ["You hit the right one. Interesting."],
    last: ["At sunset the shadows grow long."],
  },
  marisol: {
    start: ["Take a deep breath."],
    hurt: ["Good. Go deeper!"],
    last: ["Here, at the bottom, it is decided."],
  },
  kapok: {
    start: ["Slowly, now. We have time."],
    hurt: ["A leaf fell. The tree still stands."],
    last: ["The roots, now."],
  },
  horatia: {
    start: ["The hour has struck."],
    hurt: ["A good stroke. Right on the beat."],
    last: ["One minute to twelve."],
  },
  ottoline: {
    start: ["Ladies and gentlemen! Lights! And: bow!"],
    hurt: ["Ooh! And without a net!"],
    last: ["And now, the number that you have never seen before!"],
  },
  magnus: {
    start: ["Watch closely! I have to as well!"],
    hurt: ["That was part of it! ...Was that part of it?"],
    last: ["My last card. It is a boot."],
    proud: ["It worked! Did you see that? IT WORKED!"],
  },
  dodora: {
    start: ["Now let us hear those footsteps."],
    hurt: ["The ground is shaking! How lovely!"],
    last: ["This is the biggest one. Mind your toes."],
  },
  maple: {
    start: ["The whole tree is watching. Stand up nice and straight."],
    hurt: ["Oh! They felt that one down in the roots."],
    last: ["The king of the crown. Close your eyes a little, he is bright."],
  },
  ida: {
    start: ["First! I said it first!"],
    hurt: ["That does not count! I was not first yet!"],
    last: ["The last one is the first one too. If you count from the back!"],
    proud: ["First hit! Did somebody write that down?"],
  },
  hugo: {
    start: ["I need no help. You just stand over there!"],
    hurt: ["That was planned!"],
    last: ["This bone holds everything together!"],
    proud: ["It fits! IT FITS!"],
  },
  prudence: {
    start: ["Quietly, now. We begin."],
    hurt: ["A most unexpected turn!"],
    last: ["The last page. Read it slowly."],
  },
  penny: {
    start: ["I know exactly how this ends!"],
    hurt: ["That was not in it!"],
    last: ["This part I have not read!"],
    proud: ["Oh! I like this chapter!"],
  },
  capriola: {
    start: ["Posture, my dears. Heads up, horns level."],
    hurt: ["Oh, now I have dropped a stitch."],
    last: ["All four winds. Come in, and do not wipe your feet."],
  },
  tilda: {
    start: ["Page two! Forward! Clonk."],
    hurt: ["Ouch! That is not allowed! ...It is? Where does it say that?"],
    last: ["Forget the book. We do it our own way!"],
    proud: ["Yes! I must write that down!"],
  },
  barnaby: {
    start: ["Quietly, my dears. Listen first."],
    hurt: ["Oh, well struck. I heard that coming, and still."],
    last: ["Now all of the roots at once."],
  },
  nico: {
    start: ["Lamps on! All of them!"],
    hurt: ["Eek! ...That was not me. That was the echo."],
    last: ["Lights out. We can do this in the dark!"],
    proud: ["Did you see that? I kept my eyes OPEN!"],
  },
  brann: {
    start: ["Gently, my friends. Let it get warm."],
    hurt: ["Good. Let it out, all of it."],
    last: ["Now he is awake."],
  },
  vika: {
    start: ["I am NOT angry! I am READY!"],
    hurt: ["Ow! One, two, three... AAARGH!"],
    last: ["Deep breath. Hmpf. And now BOOM!"],
    proud: ["HA! Did you see that? Did EVERYBODY see that?"],
  },
  felix: {
    start: ["Quick, quick, quick!"],
    hurt: ["That was not on the timetable!"],
    last: ["My last one, and no time to lose!"],
    proud: ["Two seconds faster than planned!"],
  },
  zuri: {
    start: ["Try to keep up!"],
    hurt: ["That did not count!"],
    last: ["I have never needed more than one!"],
    proud: ["And the winner is... me!"],
  },
  rio: {
    start: ["All right. I am awake."],
    hurt: ["Okay, now I am really awake."],
    last: ["No nap after this one."],
    proud: ["Huh. That was easy. Was it?"],
  },
  juno: {
    start: ["Discovered: one opponent!"],
    hurt: ["I have to write that down!"],
    last: ["Last page of the map!"],
    proud: ["That one is called the Juno Strike!"],
  },
};

/** What this trainer says at this moment, or nothing. */
export function battleLine(trainerName: string, moment: BattleMoment, roll = Math.random()): string | null {
  // "Warden Prudence" goes by the last word, "Penny Epilogue" by the first
  const key = trainerName.toLowerCase().split(' ').find((word) => word in BATTLE_LINES) ?? '';
  const pool = BATTLE_LINES[key]?.[moment] ?? BATTLE_LINES.anyone[moment] ?? [];
  return pool.length ? pool[Math.min(pool.length - 1, Math.floor(roll * pool.length))] : null;
}
