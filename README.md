# Wobbin's Eggventure

A physics adventure for the browser. Roll Wobbin the egg through 40 large maps, draw bridges, ramps and shields as you go,
and bring him safely home to the nest. There is also Challenge, Perfect Save and a new Daily Road every day.

## Run it

```sh
npm install
npm run dev        # play at http://localhost:5173 (add ?all to open every level)
npm run build      # production files in dist/
npm test           # rules, physics, traps, and a winning run of every level
npx playwright install chromium-headless-shell   # once, before the next commands
npm run test:e2e            # plays all 40 levels in a real browser, plus touch, menus and saving
npm run test:e2e:portrait   # the levels again on an upright phone screen
```

`dist/` is self-contained and uses relative paths, so it can be zipped and uploaded.

## How to play

| | Touch | Keys |
| --- | --- | --- |
| Roll | Hold the left or right arrow | A and D, or the arrow keys |
| Hop | Up button | Space, W or Up |
| Draw | Drag anywhere on the world | Drag with the mouse |
| Undo, eraser, zoom | Buttons | Z, E, C (or the wheel) |
| Pause, restart | Buttons | Esc or P, R |

Time slows while you draw. Violet ink is stuck to something and holds. Orange ink touches nothing it can stick to, so it falls;
nothing sticks to ice or moss. Ink trickles back, and flags and bottles refill it. Lines also stop arrows and lasers.

Each level has three stars: reach the nest, find all three gems, and beat the clock. They need not come in one run.

## Where things are

| Folder | Contents |
| --- | --- |
| `src/physics` | The simulation (Matter.js, fixed 120 Hz steps). No rendering, so tests run exactly what players play |
| `src/traps` | Traps: settings in, behaviour out |
| `src/levels` | The maps, the builder they are written with, and the daily roads |
| `src/systems` | Camera, controls, drawing rules, scoring, saves, and the solver that proves levels can be won |
| `src/render`, `src/entities` | Code that paints everything, and the objects on screen |
| `src/scenes`, `src/ui` | Screens, buttons, dialogs |
| `src/audio` | Synthesised music and sound effects |
| `src/platforms` | Adapters for game portals |

## Changing a level

Maps are chains of builder calls in `src/levels`; `build.ts` lists them all. `via` and `gem` mark the route in order, and
`bridge` and `line` are drawings the level expects at that point of the route. After any change, record a new winning run:

```sh
npm run probe -- farm-3 --save --bare --shaky
```

It reports whether the level can be won, whether it can be won without drawing (it should not be), and whether shaky lines
still work. `npm test` fails if a level no longer matches its recorded run.

## Publishing on a portal

```sh
npm run build:youtube              # makes wobbins-eggventure-youtube.zip; see YOUTUBE.md
npm run build:crazygames           # makes wobbins-eggventure-crazygames.zip; see CRAZYGAMES.md
VITE_PORTAL=poki npm run build     # or gamedistribution
```

GameDistribution also needs `VITE_PORTAL_GAME_ID`. Without `VITE_PORTAL` there are no outside scripts and no ads. None of
the adapters has been tried on its live portal, so check each one's current documents and sandbox first.

See [CRAZYGAMES.md](CRAZYGAMES.md) and [YOUTUBE.md](YOUTUBE.md) for submitting, [TRACK.md](TRACK.md) for status, [IP.md](IP.md) for ownership, and [AUDIO_LICENSES.md](AUDIO_LICENSES.md) for sound.
