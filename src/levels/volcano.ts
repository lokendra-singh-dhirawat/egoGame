import { block, FAR_LEFT as L, FAR_RIGHT as R, ground, makeLevel, peg, type LevelSpec } from './build';
import type { Basin } from './types';

const water = (x1: number, x2: number, y: number, bottom: number, flow = 0, rise?: Basin['rise']): Basin => ({ x1, x2, y, bottom, liquid: 'water', flow, rise });
const lava = (x1: number, x2: number, y: number, rise?: Basin['rise']): Basin => ({ x1, x2, y, bottom: 2000, liquid: 'lava', flow: 0, rise });

const specs: LevelSpec[] = [
  {
    name: 'Turn the Tap', tip: 'The key turns on the water, and eggs float!',
    egg: [82, 292], nest: [690, 440],
    solids: [
      ground([[L, 300], [60, 300], [170, 350]]), ground([[170, 740], [560, 740]], 'rock'),
      ground([[560, 400], [626, 400], [626, 440], [754, 440], [754, 400], [R, 400]]), block(830, 360, 80, 80, 'hay'),
    ],
    basins: [water(170, 560, 640, 740, 130, { to: 388, speed: 120, key: 0 })],
    keys: [{ x: 430, y: 500 }],
    solution: [[[166, 356], [290, 430], [370, 470]]],
  },
  {
    name: 'Old Faithful', tip: 'Press Play. While he floats on the geyser, draw a slide under him!',
    egg: [300, 700], nest: [650, 520],
    solids: [
      ground([[L, 560], [200, 560]]), ground([[200, 740], [400, 740]], 'rock'),
      ground([[540, 480], [586, 480], [586, 520], [714, 520], [714, 480], [R, 480]]), block(800, 440, 80, 80, 'hay'),
    ],
    basins: [lava(400, 540, 770)],
    geysers: [{ x: 300, y: 740, w: 110, h: 480, on: 6, off: 3, delay: 0.4 }],
    solution: [[[294, 434], [346, 448], [601, 492]]], solutionAt: [2.6],
  },
  {
    name: 'Egg Rocket', tip: 'That TNT is going to launch him. Draw him a soft landing.',
    egg: [165, 495], nest: [750, 620],
    solids: [
      ground([[L, 520], [70, 520], [70, 566], [122, 566], [122, 520], [230, 520]]),
      ground([[640, 580], [686, 580], [686, 620], [814, 620], [814, 580], [R, 580]]), block(872, 490, 50, 180, 'hay'),
    ],
    basins: [lava(230, 640, 690)],
    tnt: [{ x: 96, y: 542, at: 0.3 }],
    solution: [[[430, 420], [530, 508], [680, 576]]],
  },
  {
    name: 'Knock Knock', tip: 'The key lights the TNT. Boom goes the wall!',
    egg: [82, 142], nest: [764, 500],
    solids: [
      ground([[L, 150], [60, 150], [140, 290], [210, 370], [280, 405], [560, 440], [700, 460], [700, 500], [828, 500], [828, 460], [R, 460]]),
      block(600, 385, 34, 120, 'brick'),
    ],
    keys: [{ x: 360, y: 265, lights: 0 }], tnt: [{ x: 646, y: 430 }],
    solution: [[[202, 354], [270, 343], [336, 334]]],
  },
  {
    name: 'White Water', tip: 'The river will carry him off. Catch him at the waterfall.',
    egg: [120, 285], nest: [750, 600],
    solids: [
      ground([[L, 370], [400, 370]], 'rock'),
      ground([[650, 560], [686, 560], [686, 600], [814, 600], [814, 560], [R, 560]]), block(870, 510, 50, 100, 'hay'),
    ],
    basins: [water(L, 400, 304, 370, 260), lava(400, 650, 710)],
    winds: [{ x: 400, y: 300, w: 60, h: 410, ax: 0, ay: 500 }],
    solution: [[[396, 390], [520, 470], [656, 552]]],
  },
  {
    name: 'Mount Grumble', tip: 'Lava bombs! Keep a roof over his head.',
    egg: [90, 398], nest: [660, 580],
    solids: [
      ground([[L, 420], [60, 420], [560, 530], [596, 540], [596, 580], [724, 580], [724, 540], [760, 530], [820, 330], [860, 330], [R, 540]], 'rock'),
      peg(330, 350), peg(560, 390),
    ],
    volcanoes: [{ x: 840, y: 330, first: 0.4, every: 0.75, shots: [[-180, -420], [-330, -420], [-250, -460], [-430, -440]] }],
    solution: [[[340, 346], [450, 350], [560, 376], [740, 430]]],
  },
  {
    name: 'Quick Quiz', tip: 'Steer him into the well with the right answer.',
    egg: [350, 60], nest: [700, 420],
    solids: [
      ground([[L, 330], [90, 330]]), ground([[250, 330], [270, 330]], 'rock'), ground([[430, 330], [450, 330]], 'rock'),
      ground([[450, 740], [610, 740]], 'rock'),
      ground([[610, 380], [636, 380], [636, 420], [764, 420], [764, 380], [R, 380]]), block(835, 340, 80, 80, 'hay'),
    ],
    basins: [lava(90, 250, 640), lava(270, 430, 640), water(450, 610, 640, 740, 130, { to: 368, speed: 120, key: 2 })],
    keys: [{ x: 170, y: 440, label: '4', wrong: true }, { x: 350, y: 440, label: '6', wrong: true }, { x: 530, y: 440, label: '5' }],
    question: { text: '2 + 3 = ?', x: 660, y: 170 },
    solution: [[[280, 210], [440, 324]]],
  },
  {
    name: 'Under Pressure', tip: 'Two keys, two tanks. You can keep drawing while he floats.',
    egg: [205, 150], nest: [780, 530],
    solids: [
      ground([[L, 400], [130, 400]]), ground([[130, 740], [330, 740]], 'rock'), ground([[330, 460], [480, 474]]),
      ground([[480, 740], [690, 740]], 'rock'), ground([[690, 490], [716, 490], [716, 530], [844, 530], [844, 490], [R, 490]]),
    ],
    basins: [water(130, 330, 570, 740, 130, { to: 448, speed: 110, key: 0 }), water(480, 690, 640, 740, 130, { to: 480, speed: 110, key: 1 })],
    keys: [{ x: 292, y: 465 }, { x: 648, y: 540 }],
    solution: [[[157, 306], [217, 358], [330, 550]], [[474, 484], [540, 508], [600, 535]]], solutionAt: [0, 3],
  },
  {
    name: 'Hot Feet', tip: 'The lava is rising! Get him up to the ledge, fast.',
    egg: [92, 72], nest: [660, 440],
    solids: [
      ground([[L, 80], [60, 80], [200, 330], [290, 450], [360, 510], [430, 530], [540, 530], [540, 400], [596, 400], [596, 440], [724, 440], [724, 400], [R, 400]], 'rock'),
      block(810, 350, 80, 100, 'hay'),
    ],
    basins: [lava(420, 540, 560, { to: 440, speed: 30 })],
    solution: [[[358, 513], [483, 471], [534, 415]]],
  },
  {
    name: 'The Big Bang Quiz', tip: 'Right answer first. Then the wall, the water and the volcano!',
    egg: [550, 60], nest: [130, 420],
    solids: [
      ground([[L, 380], [66, 380], [66, 420], [194, 420], [194, 380], [290, 380]]), block(268, 325, 28, 110, 'brick'),
      ground([[290, 740], [450, 740]], 'rock'), ground([[450, 330], [470, 330]], 'rock'), ground([[630, 330], [650, 330]], 'rock'),
      ground([[810, 330], [R, 330]]), peg(230, 220),
    ],
    basins: [water(290, 450, 640, 740, -130, { to: 368, speed: 90, key: 0 }), lava(470, 630, 640), lava(650, 810, 640)],
    keys: [{ x: 370, y: 440, label: '7', lights: 0 }, { x: 550, y: 440, label: '4', wrong: true }, { x: 730, y: 440, label: '8', wrong: true }],
    tnt: [{ x: 226, y: 358 }],
    volcanoes: [{ x: 18, y: 376, first: 2, every: 1, shots: [[70, -640], [105, -640], [130, -620]] }],
    question: { text: 'Odd one out?', x: 720, y: 170 },
    solution: [[[620, 210], [460, 324]], [[222, 214], [140, 215], [50, 235]]],
  },
];

export const volcano = specs.map((s, i) => makeLevel(`volcano-${i + 1}`, 'volcano', s));
