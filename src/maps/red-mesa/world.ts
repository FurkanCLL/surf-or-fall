import { add, type Landscape } from '../../world/env/kit'
import { flock, mound } from '../../world/env/island'
import { arch, cactus, mesa, stack, windpump } from '../../world/env/desertParts'
import { destination, ropeCrossing } from '../../world/env/headlands'
import type { MapWorld } from '../../world/types'

function buildRedMesa(b: Landscape) {
  const side = -1
  ropeCrossing(b, 508)
  const intro = mesa(b, b.shore(side, 102, 47), 47, 33)
  arch(b, intro, 1.09, side * .52)
  windpump(b, b.shore(1, 153, 23), 53)
  flock(b, add(intro, 0, 49, 4), 7)
  const corner = mesa(b, b.shore(-side, 33, 22), 22, 43)
  cactus(b, corner, 17, -side * 0.52)

  for (let d = 13, i = 0; d < b.end - 12; d += 81, i++) {
    for (const sign of [-1, 1]) {
      const back = b.shore(sign, d + 47, 64, b.rand(29, 95))
      const h = b.rand(49, 115)
      const crown = mesa(b, back, 65, h)
      if (i === 0 || i === 9) {
        // Narrow, eroded sandstone spires above the skyline.
        for (const x of [-1, 1]) {
          const base = add(crown, x * 14, 0, x * 7)
          const spike = b.rand(23, 50)
          mound(b, base, 15, [
            [1, -1, 0, 0.7], [0.6, spike * 0.4, 0xd86a32, 1],
            [0.49, spike * 0.89, 0xab462a, 0.61],
            [0.63, spike * 0.92, 0x99432b, 0.68], [0.6, spike, 0xff9f4b, 1.1],
          ], 8)
        }
      }
      if (!i || (i === 1 && sign === side)) continue
      const r = b.rand(28, 43)
      const close = b.shore(sign, d + sign * 21, r, b.rand(0, 6))
      const ledge = mesa(b, close, r, b.rand(12, 52))
      if (i === 6 && sign === side) stack(b, ledge, .78)
      if (i === 8 && sign === -side) {
        // Split the canyon into an abandoned mining stretch and open river.
        for (let n = -2; n <= 2; n++) {
          const q = add(ledge, n * 4, 0, 0)
          b.pole(q, add(q, 0, 15, 0), .45, 0x6a3929)
          b.pole(q, add(q, 4, 15, 0), .34, 0x754028)
        }
        b.box(add(ledge, 0, 15, 0), 24, 2, 9, 0x914524)
        b.box(add(ledge, 0, 17, 0), 15, 9, 8, 0xc35736)
        for (let x = -5; x <= 5; x += 2.5) b.box(add(ledge, x, 19, 4), 1.6, 4, .27, 0x331d22)
        flock(b, add(ledge, -sign * 18, 41, 0), 5)
      }
    }
    if (i % 3 === 2) b.section()
  }
  const end = destination(b)
  for (const side of [-1, 1]) {
    const p = mesa(b, end(side * 93, 0, 117), 66, side > 0 ? 76 : 49)
    stack(b, p, side > 0 ? 1.38 : .79)
  }
  arch(b, end(0, 0, 148), 2.14, .08)
  for (let j = -3; j <= 3; j++) mesa(b, end(j * 62, 0, 253), 54, b.rand(60, 125))
}

export const redMesaWorld: MapWorld = {
  palette: {
    zenith: 0x2899b3, horizon: 0xffcb96, haze: 0xe6b197, light: 0xffd69f,
    deep: 0x055b67, shoal: 0x32b4ac, accent: 0x148b89, pad: 0xff6220,
    dark: false, elevation: .26, azimuth: -.5,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {
    portrait: { position: [-14, 20, 40], yaw: -.122 },
  },
  surfaceFinish: 'desert',
  buildScenery: buildRedMesa,
}
