import { block, boulder, ceiling, FAR_LEFT as L, FAR_RIGHT as R, ground, makeLevel, mover, swing, water, type LevelSpec } from './build';

const specs: LevelSpec[] = [
  {
    name: 'First Tumble', tip: 'Draw a slide from the grass to the nest. He sets off when you let go!',
    egg: [270, 210], nest: [690, 600],
    solids: [ground([[L, 350], [190, 350]]), ground([[560, 600], [R, 600]])],
    solution: [[[186, 352], [400, 462], [620, 535]]],
  },
  {
    name: 'Mind the Gap', tip: 'A straight bridge will do. Ink sticks to grass, wood and stone.',
    egg: [92, 218], nest: [700, 465],
    solids: [
      ground([[L, 230], [60, 230], [300, 400], [360, 410]]),
      ground([[560, 425], [636, 425], [636, 465], [764, 465], [764, 425], [R, 425]]),
      block(835, 385, 80, 80, 'hay'),
    ],
    solution: [[[352, 402], [572, 420]]],
  },
  {
    name: 'Step Up', tip: 'Speed can carry Wobbin uphill, if there is a ramp to climb.',
    egg: [92, 165], nest: [650, 480],
    solids: [
      ground([[L, 160], [60, 160], [330, 510], [430, 520], [520, 520], [520, 440], [586, 440], [586, 480], [714, 480], [714, 440], [R, 440]]),
      block(800, 390, 90, 100, 'hay'),
    ],
    solution: [[[324, 578], [426, 502], [496, 460]]],
  },
  {
    name: 'Whoa There!', tip: 'Too fast! Draw something behind the nest to stop him.',
    egg: [100, 50], nest: [640, 540],
    solids: [ground([[L, 140], [60, 60], [250, 310], [330, 395], [400, 438], [460, 456], [515, 456], [566, 440], [566, 540], [740, 540]])],
    solution: [[[718, 538], [710, 497], [707, 480]]],
  },
  {
    name: 'Rocky Road', tip: 'Smooth out the bumps with a road over the rocks.',
    egg: [80, 255], nest: [700, 560],
    solids: [
      ground([[L, 270], [50, 270], [170, 325], [230, 350], [231, 440], [330, 440], [331, 392], [420, 430], [421, 520], [510, 520], [511, 468], [620, 520], [636, 520], [636, 560], [764, 560], [764, 520], [R, 520]]),
      boulder(285, 440, 30), boulder(465, 520, 30), block(830, 480, 80, 80, 'hay'),
    ],
    solution: [[[196, 330], [330, 374], [420, 414], [622, 508]]],
  },
  {
    name: 'Down the Chimney', tip: 'Steer him into the narrow gap between the barns.',
    egg: [270, 110], nest: [537, 720],
    solids: [
      ground([[180, 340], [500, 250]], 'wood', 520), ground([[574, 130], [760, 90]], 'wood', 520),
      ground([[L, 720], [R, 720]]),
    ],
    solution: [[[215, 180], [350, 205], [494, 246]]],
  },
  {
    name: 'Going Up', tip: 'Get him onto the lift. It leans the right way at the top.',
    egg: [215, 240], nest: [690, 370],
    solids: [
      ground([[L, 340], [150, 340]]),
      ground([[520, 330], [626, 330], [626, 370], [754, 370], [754, 330], [R, 330]]),
    ],
    movers: [mover(430, 570, 150, 0, -265, 6, { angle: 0.13, phase: -2.1 })],
    solution: [[[144, 345], [230, 420], [342, 480]]],
  },
  {
    name: 'Special Delivery', tip: 'The flour sack will send him flying. Give him a soft backboard.',
    egg: [205, 397], nest: [470, 700],
    solids: [ground([[L, 420], [260, 420], [260, 700], [600, 700], [600, 260], [R, 260]], 'grass'), ground([[600, 250], [R, 250]], 'rock', 690)],
    swings: [swing(165, 110, 268, 34, 0.72, 1.97, { phase: Math.PI })],
    solution: [[[597, 467], [538, 492], [537, 554]]],
  },
  {
    name: 'Duck and Swoop', tip: 'Under the beam, over the pond, and back up again.',
    egg: [92, 155], nest: [740, 460],
    solids: [
      ground([[L, 170], [60, 170], [200, 400]]),
      ground([[640, 420], [676, 420], [676, 460], [804, 460], [804, 420], [R, 420]]),
      ceiling([[390, 440], [450, 440]], 'wood'), block(860, 375, 70, 90, 'hay'),
    ],
    hazards: [water(200, 640, 640)],
    solution: [[[196, 400], [314, 486], [448, 503], [528, 485], [636, 426]]],
  },
  {
    name: 'Harvest Day', tip: 'Two jobs: catch the lift, then cross the stream.',
    egg: [150, 150], nest: [785, 530],
    solids: [
      ground([[L, 250], [90, 250]]),
      ground([[425, 370], [550, 420]]),
      ground([[690, 490], [721, 490], [721, 530], [849, 530], [849, 490], [R, 490]]),
      block(885, 450, 60, 80, 'hay'),
    ],
    hazards: [water(550, 690, 620)],
    movers: [mover(335, 590, 150, 0, -245, 6, { angle: 0.13, phase: -2.1 })],
    solution: [[[87, 241], [158, 345], [260, 485]], [[553, 424], [688, 467]]],
  },
];

export const farm = specs.map((s, i) => makeLevel(`farm-${i + 1}`, 'farm', s));
