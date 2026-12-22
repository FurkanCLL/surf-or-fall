import type { Layout } from '../../game/courseBuilder'

export const redMesaLayout: Layout = {
  id: 'red-mesa', name: 'Canyon', theme: 'desert', grade: 'Easy', seed: 103,
  // Two long horseshoes with an undulating straight down the middle.
  keys: [
    [0, 0, 51, 68, 12], [80, 31, 39, 72, 12], [174, 53, 41, 48, 11],
    [330, -49, 28, -72, 13], [403, -40, 35, -68, 12], [505, 3, 43, -45, 11],
    [580, 7, 33, 65, 10], [662, 0, 42, 72, 12], [755, -5, 32, -40, 11],
    [860, -47, 46, -64, 12], [922, -50, 42, -50, 12], [1082, 55, 27, 68, 12],
    [1190, 18, 38, 56, 12], [1280, 0, 29, 34, 13],
  ],
  gaps: [[183, 210], [510, 535], [676, 701], [892, 924], [1186, 1214]],
  pads: [[98, .5], [277, -.5], [370, -.45, 14], [468, .45], [605, .5], [796, -.5, 22], [1000, -.54], [1089, .51], [1250, .48]],
  splits: [302, 638, 965],
  medals: [40, 35],
  glow: 0xffd69f,
  budget: { triangles: 320_000, batches: 55 },
}
