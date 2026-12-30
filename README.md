# Save the Egg!

A physics puzzle game for the browser. Draw a path and get Wobbin the egg safely into the nest.
40 levels in four worlds, plus Challenge, Perfect Save and a new Daily Puzzle every day.

## Run it

```sh
npm install
npm run dev        # play at http://localhost:5173 (add ?all to open every level)
npm run build      # production files in dist/
npm test           # rules, physics, every level, a year of daily puzzles
npx playwright install chromium-headless-shell   # once, before the next command
npm run test:e2e   # plays all 40 levels in a real browser, plus touch and menus
```

`dist/` is self-contained and uses relative paths, so it can be zipped and uploaded to a games portal.

## How to play

He sets off as soon as you lift your finger (levels that need several lines wait for the last one). You can keep
drawing while he moves: time slows down, and the line holds him as it grows. Undo, erase and reset work before the start.

Ink sticks to grass, wood, stone and snow (violet). Ink that touches nothing sticky is loose (orange) and falls
once he sets off. Nothing sticks to ice or moss, or where something moves. Less ink earns more stars.

On Volcano Island, eggs float and lava burns. Keys raise the water or light TNT, quiz levels have one right key, and
the nest stays locked until the right keys are found. A line that holds shields the egg from blasts and lava bombs.

Keys: Space plays or stops, Z undoes, R clears, Esc pauses.

## Where things are

| Folder | Contents |
| --- | --- |
| `src/physics` | The simulation (Matter.js, fixed 120 Hz steps). No rendering, so tests run exactly what players play |
| `src/levels` | Level data, the builders it is written with, and the daily puzzle generator |
| `src/systems` | Drawing rules, scoring, saves, outfits, unlocking, portal adapter |
| `src/render` | Code that paints scenery, props and the egg |
| `src/entities` | On-screen objects: egg, ink, backdrop |
| `src/scenes`, `src/ui` | Phaser screens, buttons, dialogs, ink meter |
| `src/audio` | Synthesised music and sound effects |

## Adding a level

Add an entry to a file in `src/levels`, with a `solution`: the control points of a drawing that wins. Hints, star
limits and tests all come from it. For a line to be drawn mid-run, give its second in `solutionAt`. `npx tsx scripts/probe.ts farm-3 --trace` shows how a level plays out, and
`--fix --seconds=30` searches for a sturdier solution.

## Publishing on a portal

Implement the `Platform` interface in `src/systems/platform.ts` with the portal's SDK and pass it to `usePlatform`
before the game starts. It covers storage, loading, gameplay start and stop, and the break between levels.
No SDKs or ads are included.

See [TRACK.md](TRACK.md) for status and [IP.md](IP.md) for ownership and licences.
