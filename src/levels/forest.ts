import { block, ceiling, FAR_LEFT as L, FAR_RIGHT as R, ground, makeLevel, mover, mushroom, peg, seesaw, spikes, thorns, type LevelSpec } from './build';

const specs: LevelSpec[] = [
  {
    name: 'Timber!', tip: 'That branch is about to fall. Wobbin needs a roof between the pegs.',
    egg: [90, 398], nest: [664, 560],
    solids: [ground([[L, 420], [60, 420], [600, 520], [600, 560], [728, 560], [728, 520], [R, 520]]), peg(290, 340), peg(480, 350)],
    fallers: [{ x: 385, y: 110, r: 62, at: 1.5, kind: 'branch' }],
    solution: [[[302, 338], [385, 335], [468, 348]]],
  },
  {
    name: 'Slippery Banks', tip: 'Ink will not stick to moss. Loose ink falls, so lay a plank across.',
    egg: [82, 262], nest: [690, 460],
    solids: [
      ground([[L, 270], [40, 270], [190, 392], [280, 400]], 'moss'),
      ground([[480, 410], [626, 420], [626, 460], [754, 460], [754, 420], [R, 420]], 'moss'),
      ground([[280, 740], [480, 740]], 'rock'), block(820, 380, 80, 80, 'hay'),
    ],
    hazards: [spikes(380, 727, 196)],
    solution: [[[225, 384], [380, 390], [545, 398]]],
  },
  {
    name: 'Stomp Stomp', tip: 'Speed him up or slow him down, but mind the stomper.',
    egg: [100, 270], nest: [700, 540],
    solids: [ground([[L, 380], [60, 380], [600, 490], [636, 500], [636, 540], [764, 540], [764, 500], [R, 500]])],
    movers: [mover(420, 230, 70, 0, 150, 2.4, { h: 110, mat: 'rock', deadly: true })],
    solution: [[[73, 342], [103, 419], [191, 492]]],
  },
  {
    name: 'Zig, Zag, Zonk', tip: 'He keeps rolling off the ends. Add bumpers.',
    egg: [150, 150], nest: [580, 700],
    solids: [
      block(290, 250, 380, 20, 'wood', 14), block(540, 365, 130, 20, 'wood', -7), block(415, 455, 120, 20, 'wood', 9),
      ground([[500, 700], [660, 700]]),
    ],
    hazards: [thorns(790, 560, 48), thorns(150, 640, 48)],
    solution: [[[594, 367], [620, 312], [639, 302]], [[351, 448], [355, 454], [379, 410]]],
  },
  {
    name: 'Up, Up and Away', tip: 'The breeze lifts him towards the thorns. Draw a ceiling.',
    egg: [82, 392], nest: [780, 640],
    solids: [
      ground([[L, 400], [50, 400], [240, 500]]), ground([[690, 640], [860, 640], [860, 330], [R, 330]]),
      ceiling([[240, 90], [680, 90]], 'rock'), peg(255, 250), peg(650, 220),
    ],
    hazards: [thorns(300, 100, 38), thorns(380, 105, 42), thorns(460, 100, 38), thorns(540, 105, 42), thorns(620, 100, 38)],
    winds: [{ x: 250, y: 60, w: 400, h: 740, ax: 100, ay: -1550 }],
    solution: [[[262, 264], [444, 312], [597, 301]]],
  },
  {
    name: 'Wobbly Bridge', tip: 'That plank will tip. Prop it up from below.',
    egg: [82, 292], nest: [720, 520],
    solids: [
      ground([[L, 300], [50, 300], [190, 395], [246, 402]]),
      ground([[550, 468], [656, 480], [656, 520], [784, 520], [784, 480], [R, 480]]),
      ground([[270, 560], [340, 560]], 'rock'), block(845, 425, 70, 90, 'hay'),
    ],
    seesaws: [seesaw(420, 418, 330)],
    solution: [[[295, 556], [297, 500], [296, 436]]],
  },
  {
    name: 'The Burrow', tip: 'Flat floors go nowhere. Tilt each one a little.',
    egg: [165, 190], nest: [590, 680],
    solids: [
      ground([[L, 60], [100, 60]], 'grass'), ground([[700, 60], [R, 60]], 'grass'),
      ground([[100, 290], [600, 290]], 'wood', 312), ground([[200, 460], [700, 460]], 'wood', 482),
      ground([[100, 640], [526, 640], [526, 680], [654, 680], [654, 640], [700, 640]]),
    ],
    solution: [[[106, 235], [250, 265], [400, 284]], [[694, 405], [550, 435], [400, 454]], [[106, 585], [250, 615], [400, 634]]],
  },
  {
    name: 'Branch Line', tip: 'Ride the lift down, then hide from the falling branch.',
    egg: [82, 212], nest: [740, 640],
    solids: [
      ground([[L, 220], [50, 220], [150, 290]]),
      block(425, 300, 30, 400, 'wood'),
      ground([[416, 570], [676, 600], [676, 640], [804, 640], [804, 600], [R, 600]]),
      peg(500, 430), peg(660, 440),
    ],
    movers: [mover(325, 335, 150, 0, 225, 6, { angle: 0.12, phase: -1.6 })],
    fallers: [{ x: 580, y: 120, r: 58, at: 4.6, kind: 'branch' }],
    solution: [[[146, 284], [195, 300], [240, 312]], [[511, 428], [580, 422], [649, 438]]],
  },
  {
    name: 'Boing!', tip: 'Mushrooms bounce him straight up. Tip him sideways first.',
    egg: [200, 120], nest: [600, 560],
    solids: [
      ground([[L, 700], [470, 700]]), mushroom(200, 700, 170, 80), mushroom(400, 700, 170, 80), peg(140, 330),
      ground([[515, 508], [536, 520], [536, 560], [664, 560], [664, 520], [692, 508]], 'wood'), ceiling([[690, 420], [740, 420]], 'wood'),
    ],
    hazards: [thorns(300, 695, 14), thorns(490, 690, 24)],
    solution: [[[122, 318], [143, 351], [183, 501]]],
  },
  {
    name: 'Heart of the Forest', tip: 'Float under the thorns, then land without overshooting.',
    egg: [82, 292], nest: [400, 740],
    solids: [
      ground([[L, 300], [50, 300], [200, 385]], 'grass', 560),
      ceiling([[200, 70], [480, 70]], 'rock'), peg(215, 200), peg(470, 150),
      block(640, 400, 280, 20, 'wood', -14), ground([[330, 740], [470, 740]]),
    ],
    hazards: [thorns(245, 80, 36), thorns(310, 85, 40), thorns(375, 80, 36), thorns(440, 85, 40), thorns(860, 560, 44)],
    winds: [{ x: 210, y: 40, w: 250, h: 375, ax: 300, ay: -1600 }],
    solution: [[[352, 185], [347, 173], [450, 150]], [[732, 379], [761, 316], [755, 317]]],
  },
];

export const forest = specs.map((s, i) => makeLevel(`forest-${i + 1}`, 'forest', s));
