import { block, ceiling, FAR_LEFT as L, FAR_RIGHT as R, ground, makeLevel, mover, peg, spikes, water, type LevelSpec } from './build';

/** A hillside that flattens out smoothly. */
const bowl = (x1: number, y1: number, x2: number, y2: number): [number, number][] =>
  Array.from({ length: 13 }, (_, i) => [x1 + ((x2 - x1) * i) / 12, y2 - (y2 - y1) * (1 - i / 12) ** 2]);

const specs: LevelSpec[] = [
  {
    name: 'Curtain Call', tip: 'Ink slides off ice. Hang a curtain from the rock instead.',
    egg: [90, 52], nest: [560, 530],
    solids: [
      ground([[L, 160], [60, 70], [230, 310], [310, 395], [390, 440], [440, 446], [488, 432], [488, 530], [624, 530], [624, 500], [720, 515]], 'ice'),
      ceiling([[590, 330], [760, 330]], 'rock'),
    ],
    solution: [[[606, 325], [606, 390], [600, 440]]],
  },
  {
    name: 'Quarter Pipe', tip: 'A long fall needs a steep start and a gentle finish.',
    egg: [175, 70], nest: [700, 700],
    solids: [
      ground([[L, 40], [120, 40]], 'rock'),
      ground([[120, 660], [636, 660], [636, 700], [764, 700], [764, 660], [R, 660]], 'ice'), block(830, 620, 80, 80, 'snow'),
    ],
    solution: [[[124, 260], [185, 440], [290, 590], [420, 648]]],
  },
  {
    name: 'Rock the Cradle', tip: 'A rock is heading for the nest. Send it somewhere else.',
    egg: [82, 320], nest: [600, 560],
    solids: [
      ground([[L, 330], [50, 330], [300, 450], [536, 520], [536, 560], [664, 560], [664, 520], [700, 520]], 'snow'),
      peg(520, 330),
    ],
    fallers: [{ x: 600, y: 90, r: 34, at: 0.2, kind: 'rock' }],
    solution: [[[530, 326], [620, 360], [730, 410]]],
  },
  {
    name: 'Tipping Point', tip: 'The smallest nudge decides which way he goes.',
    egg: [414, 170], nest: [740, 600],
    solids: [
      ground([[150, 560], [420, 340], [470, 340], [620, 520], [676, 560], [676, 600], [804, 600], [804, 560], [R, 560]], 'ice'), ground([[L, 702], [150, 702]], 'snow'),
      peg(428, 334, 14), block(860, 515, 70, 90, 'snow'),
    ],
    hazards: [spikes(60, 690, 190)],
    solution: [[[422, 318], [410, 290], [396, 262]]],
  },
  {
    name: 'Last Stop', tip: 'Hold him back while the platform slides out from under him.',
    egg: [180, 330], nest: [480, 720],
    solids: [
      ground([[L, 400], [90, 400]], 'snow'), ceiling([[380, 170], [680, 170]], 'rock'),
      ground([[400, 720], [560, 720]], 'snow'),
    ],
    movers: [
      mover(190, 420, 150, 480, 0, 12, { angle: 0.09 }),
      mover(262, 412, 10, 480, 0, 12, { h: 30, angle: 0.09 }),
    ],
    solution: [[[520, 174], [522, 270], [520, 385]]],
  },
  {
    name: 'Ski Jump', tip: 'The stone at the edge will hold a kicker. Aim for the far side.',
    egg: [92, 85], nest: [720, 560],
    solids: [
      ground([[L, 95], [60, 95], [270, 430], [330, 470]], 'ice'), ground([[330, 470], [430, 475]], 'rock'),
      ground([[610, 560], [R, 560]], 'snow'), block(830, 510, 60, 100, 'snow'),
    ],
    solution: [[[409, 487], [557, 464], [571, 468]]],
  },
  {
    name: 'The Long Drop', tip: 'Break one big fall into several small ones.',
    egg: [440, 60], nest: [720, 740],
    solids: [
      ground([[L, 120], [370, 120]], 'rock'), ground([[560, 120], [R, 120]], 'rock', 570),
      ground([[370, 660], [500, 690], [656, 700], [656, 740], [784, 740], [784, 700], [R, 700]], 'ice'),
    ],
    solution: [[[374, 200], [430, 225], [490, 245]], [[556, 370], [500, 395], [440, 415]], [[374, 540], [430, 565], [490, 590]]],
  },
  {
    name: 'Snowball Effect', tip: 'Let Wobbin through, but not what is behind him.',
    egg: [255, 328], nest: [680, 465],
    solids: [
      ground([[L, 30], ...bowl(10, 30, 230, 354), [560, 415], [616, 425], [616, 465], [744, 465], [744, 425], [R, 425]], 'snow'),
      ceiling([[290, 240], [440, 260]], 'rock'), block(820, 380, 80, 90, 'snow'),
    ],
    fallers: [{ x: 50, y: 70, r: 44, at: 0.75, kind: 'rock' }],
    solution: [[[330, 248], [332, 275], [332, 302]]],
  },
  {
    name: 'Uphill Gale', tip: 'This wind is strong enough to push him up a slope.',
    egg: [82, 520], nest: [740, 320],
    solids: [
      ground([[L, 530], [50, 530], [130, 560], [230, 560]], 'snow'),
      ground([[640, 280], [676, 280], [676, 320], [804, 320], [804, 280], [R, 280]], 'snow'), block(860, 225, 70, 110, 'snow'),
    ],
    hazards: [water(230, 640, 720)],
    winds: [{ x: 120, y: 150, w: 520, h: 520, ax: 900, ay: 0 }],
    solution: [[[215, 556], [420, 440], [646, 270]]],
  },
  {
    name: 'The Summit', tip: 'Catch him, launch him, and guard the nest.',
    egg: [165, 60], nest: [610, 660],
    solids: [
      ground([[L, 30], [110, 30]], 'rock'),
      ground([[110, 460], [330, 500]], 'ice'), ground([[330, 500], [420, 505]], 'rock'),
      ground([[495, 600], [546, 620], [546, 660], [674, 660], [674, 620], [R, 620]], 'snow'), block(740, 575, 80, 90, 'snow'), ceiling([[800, 330], [R, 330]], 'rock'),
    ],
    fallers: [{ x: 610, y: 100, r: 34, at: 0.3, kind: 'rock' }],
    solution: [[[104, 254], [205, 347], [248, 374], [327, 432]], [[362, 500], [392, 491], [420, 480]], [[830, 299], [669, 360], [639, 367]]],
  },
];

export const snow = specs.map((s, i) => makeLevel(`snow-${i + 1}`, 'snow', s));
