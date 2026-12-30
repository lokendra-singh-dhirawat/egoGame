# Publishing on YouTube Playables

Checked against YouTube's documents on 30 December 2026. They change, so read the
[requirements](https://developers.google.com/youtube/gaming/playables/certification/requirements) again before submitting.

## Steps

1. **Ask for access.** Playables is in early access and its Developer Portal is by invitation. Fill in the interest form
   linked from the [Playables page](https://developers.google.com/youtube/gaming/playables). You need a YouTube channel;
   YouTube has to add it to Playables.
2. **Settle the name first.** Other egg-drawing games have nearly the same one ([IP.md](IP.md)). YouTube refuses games that
   infringe trademarks or copy existing Playables.
3. **Make the package:** `npm run build:youtube` checks the build and writes `save-the-egg-youtube.zip`.
4. In the [Developer Portal](https://www.youtube.com/playables_portal), add a new game. Upload the ZIP and choose `index.html`
   as the entry point. Fill in the listing below and add the covers from `store/`.
5. **Test** with the links the portal gives: desktop web, mobile web, YouTube for Android and YouTube for iOS.
6. **Get the age rating** by answering the IARC questionnaire in the portal.
7. **Submit for review.** After approval, press Publish.

## Listing

| Field | Suggestion |
| --- | --- |
| Title | Save the Egg! (once the name is cleared) |
| Description | Roll Wobbin the egg through 40 lands full of snapping plants, lasers and lava. Draw bridges, ramps and shields to bring him safely home. |
| Genre | Puzzle or adventure, whichever the portal offers |
| Language | English |
| Covers | `store/cover-16x9.png`, `cover-1x1.png`, `cover-9x16.png`. Drafts: the portal shows the exact sizes it wants |
| Audience | General, 13 and over. YouTube does not accept games made specifically for children |

For the age rating: there is mild cartoon peril (eggs crack), and no blood, gambling, chat, purchases or personal data.

Adverts between levels use YouTube's own function. They can be turned off in the portal; the short advert before the game
cannot.

## What the YouTube build does

| Rule | How it is met |
| --- | --- |
| YouTube's script loads first | It comes before the game in `index.html` |
| Ready signals | First frame while the loading picture shows; ready once the menu can be used |
| Progress only in YouTube's storage | Read before anything is written. If it cannot be read, nothing is written over it |
| YouTube's mute button | Overrules every sound setting in the game |
| Pause and resume | Movement, drawing, sound and input all stop. On return the pause menu waits |
| No watching of page visibility | Switched off, in Phaser too |
| All screen shapes | Tried from 9:32 to 32:9, and starting from no size at all, as on Android |
| No sharing, outside links or outside requests | The share button is absent, and the only outside address loaded is YouTube's script |
| The end is announced | The last level says so |
| Size | 1.5 MiB; the limit is 30 MiB for the first load |

`node scripts/youtube-test.mjs` tests this in Chromium, under YouTube's published security policy, against a stand-in for
their script. `--real` checks that the game starts with their real one, which does little outside YouTube. **Saving, adverts, mute and pause
have not been tested inside YouTube itself.** That needs portal access.
