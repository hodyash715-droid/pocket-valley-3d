# Pocket Valley 3D

An original real-time creature adventure for the browser.
Explore an open 3D valley, befriend 67 animated creatures in 22 three-stage families, earn three crests and reach the Cloud Summit.
With the Ember Crest, the boardwalk north of Sunlit Forest opens to Mistfen Marsh (levels 24 to 29, home of the storm-cap mushrooms and the mire newts) and Stormspire Hall, where Warden Vesna guards the optional fourth crest, the Storm Crest.
After the ending, the west road opens to Starfall Plateau (wild creatures at levels 26 to 36) and Crown Arena, home of the five-round Champions' Cup.

Eight side quests from people around the valley (green beacon = new quest, gold = reward waiting; quest log on J) pay coins and seeds.

After the story, Continue starts a rematch journey: every trainer and Warden returns with a new team built around your strongest creature, and wild creatures are 10 levels stronger. Beat everyone again and the next Continue starts an even harder journey. On a rematch journey Captain Merrow in Tidewater sails to Frostveil Isle (wild creatures 38 to 48, trainers who always stay a step ahead of you, and Warden Isolde with the fifth crest, the Frost Crest). Growth Drops and Growth Elixirs in the shop add levels outside battle. Dr. Maren's table offers four partners (leaf pangolin, forge ox, river hippo, thunder kangaroo); the three that are not chosen, and the three partners of earlier versions, are the rare families: in the wild they live only in the First Tree, the last region. The four of the table turn up about once in thirty meetings there and hardly ever stay in a Bond Seed. No blow there takes their last life point, so that one can always still offer a Bond Seed. They plus Infernarch, Frostitan, Thundrone and Tempestrel now grow through five stages (fourth stage at level 36, fifth at 44); the other families follow in later updates.

**Play or install:** https://hodyash715-droid.github.io/pocket-valley-3d/ (open it on a phone and choose Install app, or Add to Home Screen on an iPhone).

The page is published from the `gh-pages` branch, which holds the output of `npm run app`.

**Android app:** https://hodyash715-droid.github.io/pocket-valley-3d/PocketValley.apk (a small full-screen shell around the same page, built from `android/`; the signing key is kept outside this repository).

## Languages
Hebrew (right to left) and English. The game starts in Hebrew where the device speaks Hebrew; the switch is on the title screen and in the bar at the top.
The English text in the code is the key: `src/i18n/he/*.json` holds the Hebrew, `{0}` stands for a part that changes. After adding text run `node tools/i18n/dump.mjs`, it prints what has no Hebrew yet (the tests check it too).
What people answer to the player's questions and what trainers call out in battle is in `src/data/talks.ts`. Lines are read aloud with the device's own voices, where it has one for the language.

## Stack
Vite + TypeScript + three.js

## Commands
- `npm install` - install dependencies
- `npm run dev` - run the game locally with live reload
- `npm test` - run the logic tests
- `npm run build` - production build into `dist/`
- `npm run portable` - pack the build into a single `Pocket-Valley-3D.html`
- `npm run app` - build the installable web app into `dist-app/` (manifest, icons and a service worker that keeps the game on the device; host that folder on any HTTPS address and install it from the browser)

## Controls
- Move: WASD / arrows, Shift to sprint, Space to jump
- Interact: E / Enter
- Quest log: J (or the Quests button)
- Battle: move your partner with WASD, Space to dodge, 1-4 for moves, Tab to switch partner
- Phone or tablet (landscape): left thumb stick moves, drag the view to look, **A** talks or jumps, hold **Seed** to aim and let go to throw; in battle the attacks, Dodge and the signature move sit under the right thumb
- The valley has a 10-minute day (clock in the HUD), weather, and creatures that only come out at night or in the rain
