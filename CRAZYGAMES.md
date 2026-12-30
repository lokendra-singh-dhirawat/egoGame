# Publishing on CrazyGames

Checked against [CrazyGames' documents](https://docs.crazygames.com) on 30 December 2026. They change, so read them again
before submitting. No invitation is needed: anyone can submit, and their team reviews every game by hand.

## Steps

1. **Settle the name first.** Many games are called "Save the Egg" or nearly so ([IP.md](IP.md)), and CrazyGames refuses names
   that are easily confused with others. After a change in `src/config.ts`, make the covers, videos and package again.
2. **Make the package:** `npm run build:crazygames` checks the build and writes `save-the-egg-crazygames.zip`.
3. **Open an account** in the [Developer Portal](https://developer.crazygames.com) and start a new submission.
4. **Upload** the contents of the ZIP. `index.html` must be at the top level.
5. **Fill in the form** from the listing below. For **Progress Save**, choose the SDK's data module. Without it, progress stays
   in one browser.
6. **Try it in the portal's preview:** sound, mute, saving after a reload, a phone upright and on its side, and the adverts.
7. **Submit.** If accepted, the game gets a Basic Launch of 7 to 21 days, without adverts and so without income. If it does well, CrazyGames
   offers a Full Launch, with adverts. The build already contains the SDK that needs.

## Listing

| Field | Suggestion |
| --- | --- |
| Title | Save the Egg! (once the name is settled) |
| Category | Puzzle or adventure, whichever the form offers |
| Devices | Desktop, phone and tablet; landscape and portrait |
| Language | English |
| Players | One; no chat, accounts or purchases |
| Age | 13 and over. Mild cartoon peril: eggs crack; no blood or gambling |
| Progress Save | Yes, SDK data module |
| Covers | `store/crazygames/cover-landscape-1920x1080.png`, `cover-portrait-800x1200.png`, `cover-square-800x800.png` |
| Videos | `store/crazygames/preview-landscape-1920x1080.mp4`, `preview-portrait-1080x1620.mp4`: 17 seconds, silent |

**Description**

> Wobbin the egg is a long way from home, and everything in between wants to crack it. Roll and hop through 40 big levels
> full of snapping plants, swinging logs, lasers and lava. When the road runs out, draw your own: a bridge over a chasm, a
> ramp up a cliff, or a shield against arrows. Time slows while you draw, but your ink runs low, so make every line count.
>
> Find three gems in each level, beat the clock, and come back every day for a new Daily Road.

**Controls**

> - A and D, or the arrow keys: roll
> - Space, W or Up: hop
> - Drag with the mouse: draw
> - Z: undo, E: eraser, C: zoom
> - Esc or P: pause, R: restart
>
> On a phone or tablet, hold the arrow buttons to roll, tap the up button to hop, and drag anywhere to draw.

## What the CrazyGames build does

| Rule | How it is met |
| --- | --- |
| New players start playing at once | A first visit opens level 1, without the menu |
| Progress | Kept in CrazyGames' data module |
| Their mute setting | Overrules every sound setting in the game |
| Adverts | Only between levels, only through their SDK; sound and play stop until it ends |
| When play starts and stops | Reported for play, pauses, dialogs, wins and losses |
| No full-screen button, sharing or outside links | Absent from this build |
| Readable text | At least 11 px at the four frame sizes tried |
| Size | 1.5 MiB in 7 files |

## What has been tested

`node scripts/crazygames-test.mjs` runs the build in Chromium against a stand-in for the SDK, then with their real SDK in the
"local" mode it uses on a developer's computer, including a test advert and the data module. **It has not been tested on
CrazyGames itself**, nor on real phones, Safari or Firefox. The preview in step 6 is the first chance to do that.

## Making the pictures and videos again

With `npx vite --port 4199` running:

```sh
node scripts/artwork.mjs covers
FFMPEG=/path/to/ffmpeg node scripts/artwork.mjs videos
```

The videos show recorded winning runs in the real game, with the buttons and meters hidden.
