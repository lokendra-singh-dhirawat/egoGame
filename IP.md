# Intellectual property record

This is a development record, not legal advice. Have a lawyer review it before commercial release.

## Concept and history

"Wobbin's Eggventure" is a browser adventure in which the player rolls Wobbin, an egg with a curly sprout and a teal scarf,
through large maps and draws lines that help him reach his nest. The concept brief was written by the project owner (GitHub: lokendra-singh-dhirawat).
Development began on 30 December 2026; the Git history is the dated record of the work.

| Date | Event |
| --- | --- |
| 30 December 2026 | First version: 40 single-screen puzzles |
| 30 December 2026 | Redesign to the owner's second brief: 40 new scrolling maps, direct control of the egg, traps, new art and sound |

For the redesign the owner supplied four screenshots of other games as examples of scale and mood. None of their
artwork, characters, layouts or names was copied or traced, and the pictures are not in the project.

Drawing lines to guide an object, rolling and hopping, traps, checkpoints, stars and collectibles are common to many
games, and no ownership of them is claimed. What this project can claim is its own expression: code, character, artwork, levels, text and music.

## Source code

Written for this project. No code was copied from other games. It was produced with Claude, an AI assistant by
Anthropic, under the owner's direction, and commits made that way carry a `Co-Authored-By` line.

**To resolve:** the protection given to AI-assisted work differs between countries, and some require human authorship.
Ask a lawyer how this applies, and keep records of human creative decisions such as briefs, edits and level changes.

## Artwork, character, levels and text

All artwork is drawn by code in `src/render` and `src/ui/icons.ts`. No image files, stock art or traced references
were used. The levels in `src/levels` were laid out for this game and tuned with its own tools.

## Music and sound

All tunes and effects are defined as notes and synthesis settings in `src/audio/AudioEngine.ts`; see
[AUDIO_LICENSES.md](AUDIO_LICENSES.md). No recordings or
samples were used. The melodies have not been compared against a music database.

## Third-party components

| Component | Use | Licence |
| --- | --- | --- |
| Phaser 3.90.0 | Rendering, input, scenes | MIT |
| Matter.js 0.20.0 | Physics | MIT |
| Baloo 2, via Fontsource | Lettering | SIL Open Font License 1.1 |

These ship with the game, and their notices are in `public/licenses.txt`, which is copied into every build. Portal
builds also load that portal's own script, under its terms. Vite, TypeScript, Vitest, tsx and Playwright are used only for development.

## Contributors

| Contributor | Role | Agreement |
| --- | --- | --- |
| lokendra-singh-dhirawat | Owner, concept, direction | Owner |
| Claude (Anthropic) | AI assistance with code, art, levels, audio and documents | Subject to the owner's terms with Anthropic |

Anyone who joins should sign a written assignment or licence before their work is merged.

## Name and trademark

**Not cleared. Do not describe the name as available.** The game was first called "Save the Egg!" and was renamed
"Wobbin's Eggventure" on 30 December 2026, for these reasons:

- Many games are called "Save the Egg" or nearly so. [One on the App Store](https://apps.apple.com/us/app/id6469986860) and
  [one on itch.io](https://sameernasir.itch.io/save-the-eggs) are also line-drawing puzzles about eggs.
- "Save Eggo" was considered and rejected. Eggo is a well-known waffle brand whose owner has
  [applied to register it for video games](https://www.docketalarm.com/trademarks/98012346/EGGO) and
  [sues over similar names](https://news.bloomberglaw.com/ip-law/kellogg-sues-ohio-eggroll-truck-for-play-on-eggo-waffle-brand).
- "Eggventure" alone is taken by several games, among them [one on the App Store](https://apps.apple.com/bn/app/eggventure/id6563149279)
  and [one on itch.io](https://tinching1213.itch.io/eggventure-alpha) about an egg getting back to its nest. The full name shares that word,
  so some risk of confusion remains; always show it whole.
- A web search found no game called "Wobbin's Eggventure" or "Wobbin". It was not a search of the registers.

Before release, search [USPTO](https://tmsearch.uspto.gov), [EUIPO](https://euipo.europa.eu/eSearch/),
[IP India](https://tmrsearch.ipindia.gov.in) and [WIPO](https://branddb.wipo.int) in classes 9, 28 and 41, along with
the app stores and portals. The name is set in `src/config.ts`; `index.html`, `package.json` and the documents also mention it.

To keep clear of the games above, this project avoids their themes of crows and of smashing eggs.
