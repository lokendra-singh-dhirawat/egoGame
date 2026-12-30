# Development track

Last updated: 30 December 2026

**Status:** the redesign is built and passes its automatic tests. It has not been played by people or on real phones, and
the name is not cleared. See "Limits" before publishing.

## Level redesign

The game still has the same 40 levels: same ids, order, unlocking and saved stars. Every old map was thrown away. All of the old
ones were a single 900×800 screen where the player drew first and then watched. All of the new ones are scrolling maps
with an egg the player rolls, three gems, coins, flags to restart from, and places where only a drawn line gets him through.

A tick means that the level is built and that, on its final version, all of these hold:

1. It is won from start to nest with only the player's buttons and pencil, with all three gems, inside the ink and time limits.
2. The same is done in a real browser with key presses and mouse strokes, on landscape and upright phone screens.
3. A search for a way through without drawing finds none.
4. It can still be won when the lines are drawn with a 6 px wobble.
5. The start and every flag are safe to wait at.

"Run" is the time the recorded winning run takes.

| Done | Id | Old level | New level | Look | Map | Dangers and machinery | Lines | Flags | Run |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [x] | `farm-1` | First Tumble | **First Roll** | farm, noon | 4600×1300 | chomper, spring, water, spikes | 2 | 2 | 15 s |
| [x] | `farm-2` | Mind the Gap | **Bee Meadow** | garden, dawn | 4800×1300 | spring, water, bee | 1 | 3 | 13 s |
| [x] | `farm-3` | Step Up | **Snapdragon Lane** | garden, noon | 4700×1400 | chomper, spring, geyser, spikes | 1 | 4 | 13 s |
| [x] | `farm-4` | Whoa There! | **Windmill Falls** | falls, noon | 3900×1800 | frog, beetle, waterfall, water, spikes | 1 | 1 | 23 s |
| [x] | `farm-5` | Rocky Road | **Pumpkin Patch** | farm, dusk | 4200×1500 | nut, beetle, spring, gate, crumbling floor, crate | 2 | 2 | 18 s |
| [x] | `farm-6` | Down the Chimney | **Beeline** | garden, dusk | 5000×1400 | wasp, beetle, swarm, moving platform, water | 2 | 2 | 24 s |
| [x] | `farm-7` | Going Up | **Mushroom Steps** | farm, dawn | 1900×2900 | bee, chomper, wasp, nut, moving platform, spring | 3 | 3 | 34 s |
| [x] | `farm-8` | Special Delivery | **Log Jam** | forest, dawn | 5200×2100 | log, bat, snake | 2 | 2 | 23 s |
| [x] | `farm-9` | Duck and Swoop | **River Rapids** | falls, dawn | 5400×1700 | seed, frog, chomper, snake, waterfall, moving platform, water, spikes | 2 | 2 | 20 s |
| [x] | `farm-10` | Harvest Day | **Harvest Night** | farm, night | 6000×1800 | chomper, wasp, pendulum, log, bee, spring, gate, crumbling floor, crate, spikes | 4 | 3 | 27 s |
| [x] | `volcano-1` | Turn the Tap | **Dune Roller** | desert, noon | 4800×1500 | snake, rock, sand, spring, crumbling floor, spikes | 1 | 2 | 18 s |
| [x] | `volcano-2` | Old Faithful | **Arrow Canyon** | desert, dusk | 5200×1600 | arrow | 4 | 3 | 16 s |
| [x] | `volcano-3` | Egg Rocket | **Geyser Fields** | volcano, dawn | 4800×1700 | lava, rock, jets and pop-ups, geyser, moving platform | 3 | 2 | 15 s |
| [x] | `volcano-4` | Knock Knock | **Ember Road** | volcano, night | 5400×1500 | jets and pop-ups, lava, rock, grumblin (walking creature), crumbling floor | 4 | 3 | 15 s |
| [x] | `volcano-5` | White Water | **Crystal Cavern** | cave, noon | 2600×2900 | bat, icicle, beetle, chomper, fly, spring, crumbling floor, water | 3 | 4 | 32 s |
| [x] | `volcano-6` | Mount Grumble | **Tomb of the Sun** | desert, night | 5000×1700 | arrow, jets and pop-ups, beetle, crusher, gate, crumbling floor, water | 2 | 3 | 22 s |
| [x] | `volcano-7` | Quick Quiz | **Gear Works** | factory, noon | 5400×1600 | saw, crusher, moving platform, crate | 2 | 3 | 20 s |
| [x] | `volcano-8` | Under Pressure | **Pressure Point** | factory, dusk | 4800×1900 | laser, crusher, saw, moving platform, spring, gate, crate | 2 | 3 | 26 s |
| [x] | `volcano-9` | Hot Feet | **Magma Climb** | volcano, dusk | 2000×3200 | jets and pop-ups, rock, bat, chomper, geyser, moving platform, crumbling floor, lava | 3 | 4 | 31 s |
| [x] | `volcano-10` | The Big Bang Quiz | **Heart of the Volcano** | volcano, night | 6200×2100 | rock, jets and pop-ups, lava, arrow, crusher, wasp, snake, chomper, saw, geyser, moving platform, crumbling floor | 2 | 4 | 19 s |
| [x] | `forest-1` | Timber! | **Into the Green** | forest, noon | 5000×1600 | pendulum, jets and pop-ups, nut, chomper, bee, spring | 2 | 2 | 17 s |
| [x] | `forest-2` | Slippery Banks | **Bat Hollow** | cave, night | 5000×1900 | bat, icicle, grumblin (walking creature), fly, crumbling floor, water | 4 | 3 | 24 s |
| [x] | `forest-3` | Stomp Stomp | **Snake Pass** | forest, dusk | 5200×1800 | snake, seed, jets and pop-ups, moving platform | 3 | 3 | 22 s |
| [x] | `forest-4` | Zig Zag Zonk | **Haunted Orchard** | haunted, night | 5400×1700 | ghost, nut, chomper, poison | 3 | 3 | 14 s |
| [x] | `forest-5` | Up Up and Away | **Canopy Run** | forest, dawn | 5600×1700 | bee, jets and pop-ups, pendulum, hawk, wind, geyser, moving platform | 4 | 3 | 19 s |
| [x] | `forest-6` | Wobbly Bridge | **Rootway** | forest, night | 4400×2300 | beetle, jets and pop-ups, nut, snake, grumblin (walking creature), fly, crumbling floor, water | 3 | 3 | 27 s |
| [x] | `forest-7` | The Burrow | **Poison Marsh** | haunted, dusk | 5600×1500 | frog, chomper, seed, ghost, poison, spring, water | 2 | 3 | 19 s |
| [x] | `forest-8` | Branch Line | **Weeping Falls** | falls, night | 3000×2700 | frog, snake, seed, jets and pop-ups, chomper, waterfall, geyser, water | 4 | 4 | 28 s |
| [x] | `forest-9` | Boing! | **Thornwood** | haunted, noon | 5400×1800 | jets and pop-ups, grumblin (walking creature), pendulum, chomper, ghost, snake, crumbling floor, spikes | 4 | 3 | 20 s |
| [x] | `forest-10` | Heart of the Forest | **The Old Oak** | forest, night | 2600×3600 | chomper, pendulum, fly, jets and pop-ups, hawk, geyser, moving platform, spring | 6 | 5 | 35 s |
| [x] | `snow-1` | Curtain Call | **First Frost** | snow, noon | 4800×1500 | icicle, moving platform, spikes | 2 | 2 | 17 s |
| [x] | `snow-2` | Quarter Pipe | **Avalanche Alley** | snow, dawn | 5400×2300 | snow, icicle, hawk | 3 | 3 | 19 s |
| [x] | `snow-3` | Rock the Cradle | **Cloud Hop** | sky, noon | 5200×2000 | hawk, bee, wind, moving platform, spring, crumbling floor | 2 | 3 | 23 s |
| [x] | `snow-4` | Tipping Point | **Frozen Factory** | factory, night | 5400×1700 | laser, crusher, saw, moving platform, crate | 3 | 3 | 25 s |
| [x] | `snow-5` | Last Stop | **Glacier Cave** | cave, dawn | 3000×2900 | icicle, bat, crusher, grumblin (walking creature), laser, snake, crumbling floor, water | 3 | 4 | 26 s |
| [x] | `snow-6` | Ski Jump | **Storm Front** | sky, night | 5400×1700 | laser, hawk, wind, moving platform, spring, crumbling floor | 3 | 4 | 20 s |
| [x] | `snow-7` | The Long Drop | **Blizzard Pass** | snow, dusk | 5400×1700 | icicle, crusher, grumblin (walking creature), arrow, wind, moving platform, spikes | 2 | 3 | 18 s |
| [x] | `snow-8` | Snowball Effect | **Laser Vault** | factory, dawn | 5200×1900 | laser, crusher, moving platform, spring, gate | 3 | 4 | 21 s |
| [x] | `snow-9` | Uphill Gale | **Sky Gauntlet** | sky, dusk | 6000×1900 | saw, arrow, pendulum, chomper, laser, hawk, crusher, wasp, wind, moving platform, spring, crumbling floor | 4 | 6 | 28 s |
| [x] | `snow-10` | The Summit | **The Summit** | snow, night | 3400×3600 | icicle, crusher, snake, chomper, laser, saw, grumblin (walking creature), snow, geyser, wind, moving platform, spring | 3 | 7 | 38 s |

## Done

- [x] Rolling the egg with hold buttons (left, right, hop) or keys, by real forces; several fingers at once; nothing sticks
- [x] Drawing in world coordinates while the view scrolls and zooms; time slows; the view slides on at the screen's edge
- [x] Ink tank that trickles back; undo; eraser, which also works on ink that has fallen
- [x] Ten kinds of trap, set up as data, with warnings: launchers, lasers, pendulums, saws, crushers, falling things, boulders, pop-ups, biting plants, creatures
- [x] Water, lava, wind, geysers, poison, springs, moving platforms, gates, keys, plates, crumbling floors, crates
- [x] Camera with look-ahead, speed zoom, three manual zooms, and an opening view of the nest
- [x] Egg moods: happy, scared, surprised, hurt, lost, joyful; squash and stretch; cracks
- [x] Twelve themes in several times of day, with layered scenery, weather and particles
- [x] Stars for reaching home, finding all gems and beating the clock; coins; score; hint after two losses; retry from a flag
- [x] Classic, Challenge, Perfect Save and Daily Road
- [x] Tune for each theme; sounds for each trap, rolling, drawing, pickups and buttons; music and sound volumes, both saved
- [x] Menu, worlds, levels, daily, outfits, settings, about, pause, win and loss screens, landscape and portrait
- [x] Old saves carry over: stars, scores and unlocked levels are kept; old times and ink are replaced, as the maps differ
- [x] Adapters for CrazyGames, Poki, GameDistribution and YouTube Playables, kept apart from the game

## Test results, 30 December 2026

| Check | Result |
| --- | --- |
| `npm run typecheck` | clean |
| `npm test` | 436 of 436 passed |
| `npm run probe -- --bare --shaky` | 40 of 40 won with all gems; none won without drawing; 40 of 40 won with shaky lines |
| `npm run test:e2e` | passed: 40 levels in landscape; touch, turning the phone, pause, loss, flags, hint, win, menus, modes, saving |
| `npm run test:e2e:portrait` | passed: 40 levels on an upright phone screen |
| `node scripts/youtube-test.mjs` | passed: start order, saving, mute, pause, screen shapes, security policy, against a stand-in |
| `node scripts/crazygames-test.mjs` | passed: first visit, saving, mute, adverts, text size, against a stand-in and their real SDK in local mode |
| `npm run build` and the four portal builds | all build; 1.5 MB of script, 438 kB compressed |
| Work per frame, six large levels | 0.1 ms typical, 1.4 ms at worst, on the development machine, without drawing to the screen |
| Picture memory over all 40 levels | 51 to 68 MB |

The browser tests stop the game's clock and wind it by hand while they play levels. After checking that each mouse-drawn line
is within 8 px of the intended one, they swap in the exact line, because recorded key presses cannot react to small differences.

### Bugs found by these tests and fixed

- Turning the phone left the picture squashed, with taps landing in the wrong place, on screens with a pixel ratio of 1.
- Fallen ink could only be erased where it had been drawn.
- About 25 lines, one of them in the first level, could not be drawn on an upright phone.
- Scenery was never freed, and reached about 800 MB after all 40 levels.
- In Harvest Night, the gate's plate was on the high road only, so the low road could be a dead end.
- The YouTube build broke several of YouTube's rules; it now has its own module, tests and packaging. See [YOUTUBE.md](YOUTUBE.md).
- Simulated clumsy players lost about 18 eggs each on level 2 and 11 on level 3, mostly to moving platforms. Both were rebuilt; now it is about one or fewer.
- Hints for straight bridges showed a single dot instead of the whole line.
- Raised mushrooms could be raced over at full speed; the two in the first level are now level with the ground.
- Leaving the menu while it faded in left the loading picture up for good.
- Moving platforms carried the egg at half speed; boulders barely hurt; some flags were in reach of creatures.

## Limits

- **Not tried by players.** The recorded runs prove that every level can be won, not that it is fun or fair in difficulty.
- **Not tried on physical phones, Safari or Firefox.** Tests use Chromium with software graphics, so real frame rates are unknown.
- **Sound has not been judged by ear.**
- No portal adapter has been tried on its live service. CrazyGames' has run with their real SDK in local mode; the others only against stand-ins.
- On an upright phone, many lines need the wide view (the magnifier button) or drawing on past the edge.
- A level could still hold a spot where a player gets stuck but not lost. Restart and "back to flag" always work.
- Daily roads are chains of ready-made stretches. Every stretch is tested, and 21 whole days were solved, but not every day.
- Matter.js is in the build twice, because Phaser carries its own copy.
- Saves live in one browser and do not sync, except through YouTube's or CrazyGames' own storage.
- The name has had a web search only, not a trademark search. See [IP.md](IP.md).

## Next

1. Play-test on real Android and iOS devices. Watch where people get stuck, then tune difficulty, sound and frame rate.
2. Search the trademark registers for the name.
3. Ask YouTube for Playables access, then follow [YOUTUBE.md](YOUTUBE.md).
4. Submit to CrazyGames, following [CRAZYGAMES.md](CRAZYGAMES.md).
5. Open other portal accounts, check each SDK's current documents, and test the adapters in their sandboxes.

## Main files changed

| Where | What |
| --- | --- |
| `src/levels` | All 40 maps, the map builder, daily roads; `generated.ts` (times and coin trails) is written by the probe |
| `src/physics`, `src/traps` | Rolling, hopping, moving parts, water, wind; the traps |
| `src/systems` | Camera, controls, drawing, progress, scoring, saves, and the solver and replays behind the tests |
| `src/render`, `src/entities` | Tiled ground, layered scenery, traps, creatures, effects |
| `src/scenes`, `src/ui` | Game, settings and about screens; buttons, sliders, dialogs |
| `src/audio`, `src/platforms` | Tunes and sounds; portal adapters |
| `scripts`, `tests` | Probe, browser tests, screenshots; `tapes.json` holds a winning run for each level |
