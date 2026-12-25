import type { Layout } from '../../game/courseBuilder'

// Overhead brick viaduct station shared between deck shadow baking and scenery.
export const brickCrossings = [
  { s: 890, span: 10, range: 24 },
]

// Playful 2,320 m Easy course winding through four toy-brick set districts:
// Brick Harbor & Lighthouse Cape (0-580 m), Modular Brick City & Train Viaduct
// (580-1180 m), Pirate Cove vs Classic-Space Launchpad (1180-1780 m), and the
// Grand Brick Castle & Dragon approach (1780-2320 m).
export const brickBayLayout: Layout = {
  id: 'brick-bay',
  name: 'Brick Bay',
  theme: 'toy',
  grade: 'Easy',
  seed: 702,
  keys: [
    [0, 0, 44, 48, 11.5],
    [95, 32, 34, 58, 12],
    [185, -10, 38, 36, 11.5],
    [285, -40, 29, -52, 12],
    [390, -8, 36, -44, 11.5],
    [495, 34, 30, 52, 12],
    [590, 24, 38, 42, 11.5],
    [700, -28, 31, -54, 11.5],
    [805, -24, 36, -34, 11],
    [890, 4, 28, 12, 11.5],
    [995, 36, 36, 52, 11.5],
    [1105, 16, 29, 44, 12],
    [1210, -32, 42, -52, 11.5],
    [1325, -42, 34, -56, 12],
    [1435, 8, 46, 44, 11.5],
    [1545, 40, 36, 56, 12],
    [1650, 14, 48, 38, 11.5],
    [1765, -34, 34, -54, 12],
    [1880, -22, 42, -40, 11.5],
    [1995, 28, 31, 50, 12],
    [2110, 16, 36, 34, 12],
    [2220, -6, 31, 22, 12.5],
    [2320, 0, 28, 18, 12.5],
  ],
  gaps: [
    [158, 186],
    [364, 396],
    [558, 590],
    [768, 800],
    [976, 1008],
    [1182, 1216],
    [1404, 1438],
    [1618, 1654],
    [1848, 1882],
    [2096, 2128],
  ],
  pads: [
    [76, 0.44],
    [268, -0.46, 16],
    [326, -0.44],
    [468, 0.46],
    [522, 0.44],
    [674, -0.46, 16],
    [732, -0.44],
    [884, 0.46],
    [940, 0.44],
    [1092, -0.46, 18],
    [1296, 0.46],
    [1360, 0.44],
    [1522, -0.46, 16],
    [1746, 0.46],
    [1978, -0.46],
    [2214, 0.44],
  ],
  splits: [445, 860, 1270, 1715, 2035],
  crossings: brickCrossings,
  medals: [67, 56],
  glow: 0xfff4d6,
  budget: { triangles: 320_000, batches: 55 },
}
