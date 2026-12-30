# Development track

Last updated: 30 December 2026

## Done

- [x] Core physics: egg, damage, nest, hazards, lifts, swings, falling objects, wind, seesaw, springy mushrooms
- [x] Free drawing with ink budget, undo, erase, reset, and glued or loose ink
- [x] Egg character: expressions, blinking, squash and stretch, cracks, 10 outfits
- [x] 30 levels in 3 worlds
- [x] Classic, Challenge, Perfect Save and Daily Puzzle
- [x] Stars, scores, statistics, unlocking, local saves
- [x] All screens: menu, worlds, levels, game, pause, won, lost, settings, wardrobe, daily
- [x] Music and sound effects, muted separately
- [x] Portrait and landscape layouts, mouse, touch and keyboard
- [x] Production build and portal adapter

## How it was checked

- `npm test`: each level is lost if nothing is drawn, is won undamaged by its hint drawing within the Challenge ink
  limit, and still wins at least 12 times in 20 with that drawing shaken by up to 4 px. Also covers tunnelling, damage,
  nest detection, ink, saves and 366 daily puzzles.
- `npm run test:e2e`: headless Chromium plays all 30 levels with real mouse events, then checks touch drawing, rotation,
  tools, pause, modes, menus and saving at iPhone size. Any console error fails it.

## Known issues and limits

- Not yet tried on physical phones, Safari or Firefox. The browser tests use Chromium with software graphics, so
  60 FPS on real devices is unmeasured.
- Sound has not been judged by ear.
- Difficulty has not been tested with players. The Summit (3-10) is the least forgiving level.
- Daily puzzles come from five recipes with varied measurements, mirroring and scenery, so regular players will see
  familiar shapes.
- Matter.js is in the build twice, because Phaser carries its own copy. A custom Phaser build would trim it.
- Saves live in one browser and do not sync.
- The name is close to existing games. See IP.md before publishing.

## Next steps

1. Play-test on real Android and iOS devices; tune difficulty, sound levels and frame rate.
2. Settle the name.
3. Add a portal's SDK through `src/systems/platform.ts`.
4. More daily recipes, and a fourth world.
