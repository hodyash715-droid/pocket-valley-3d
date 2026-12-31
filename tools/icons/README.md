# The pictures of attacks and skills

Each picture = ground of the element + frame (what the skill does) + the thing it is named after.

- `cores.ts` the drawings of the things, `frames.mjs` the frames, `paint.py` materials, light, grounds and own colours.
- Which card gets which thing: `src/ui/moveCoreNames.ts`. Which frame: `src/ui/moveArt.ts`.

After a new card, drawing or frame (needs Playwright, and Python with numpy, scipy, Pillow):

    node tools/icons/keys.mjs /tmp/keys.json
    node tools/icons/leaves.mjs /tmp/leaves
    rm src/assets/icons/*.webp
    python3 tools/icons/paint.py /tmp/leaves /tmp/keys.json src/assets/icons /tmp/sheet.png

It takes about a minute. `tests/skills.test.mjs` fails when a picture is missing or two in one tree are the same.
