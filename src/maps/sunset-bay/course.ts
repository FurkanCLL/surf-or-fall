import type { Layout } from '../../game/courseBuilder'

export const sunsetBayLayout: Layout = {
  id: 'sunset-bay', name: 'Islands', theme: 'coast', grade: 'Easy', seed: 101,
  // The opening S shows both faces before the first transfer. The long
  // descent at the far end of the bay gives a clear view of the last pads.
  keys: [
    [0, 0, 45, 60, 11.5], [70, 39, 34, 68, 12], [135, -8, 39, 47, 11],
    [185, -44, 32, -40, 13], [272, -8, 26, -68, 12], [364, 35, 44, -55, 11],
    [450, 17, 38, 50, 12], [545, -33, 29, 68, 12], [630, -18, 39, 43, 11],
    [730, 41, 47, -58, 12], [840, 2, 29, -70, 12], [940, -31, 26, -47, 11],
    [1020, 3, 37, 55, 11], [1120, 0, 30, 30, 13],
  ],
  gaps: [[155, 178], [382, 408], [643, 669], [956, 984]],
  pads: [[83, .48], [249, -.46, 14], [334, -.5], [505, .46], [608, .48], [796, -.5, 22], [901, .48], [1058, .45]],
  splits: [290, 565, 845],
  medals: [34, 30],
  glow: 0xffd697,
  budget: { triangles: 320_000, batches: 55 },
}
