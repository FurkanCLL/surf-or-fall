import type { Layout } from '../../game/courseBuilder'

export const breakwaterLayout: Layout = {
  id: 'breakwater', name: 'Harbor', theme: 'coast', grade: 'Medium', seed: 201,
  // The opening break takes a diagonal cut over the headland. A matched
  // pair of waves brings the right-hand line back around the harbour.
  keys: [
    [0, 0, 53, -75, 12], [89, -47, 33, -66, 10], [185, -13, 45, 54, 11],
    [261, 38, 29, 69, 10], [328, 51, 35, 40, 10], [431, -19, 51, -72, 11],
    [507, -51, 42, -63, 10], [643, 47, 26, 72, 10], [720, 20, 42, 44, 9.5],
    [818, -32, 54, -75, 11], [900, 12, 31, -59, 11], [994, 39, 43, 62, 10],
    [1096, -23, 55, 74, 10], [1193, 5, 28, -73, 11], [1282, 39, 41, -48, 10],
    [1419, -38, 27, 74, 11], [1510, 0, 34, 30, 12],
  ],
  gaps: [[103, 134], [213, 244], [445, 474], [718, 750], [820, 890, true], [1108, 1143], [1304, 1341]],
  pads: [[58, .48], [177, -.51], [299, -.56, 14], [378, .58], [534, -.52], [627, -.49, 22], [782, .44],
    [951, .55], [1042, -.47], [1202, -.5, 18], [1272, .5], [1396, -.56], [1482, .55]],
  splits: [353, 685, 1072],
  medals: [40, 34],
  glow: 0xffeed9,
  budget: { triangles: 170_000, batches: 32 },
}
