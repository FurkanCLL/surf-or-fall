import { add, radial, TAU, type Landscape } from '../../world/env/kit'
import { balloon, chalet, millHouse, mountainEnd, pine } from '../../world/env/alpineParts'
import { islandSnow } from '../../world/env/snow'
import { waterfall } from '../../world/env/waterfall'
import type { MapWorld } from '../../world/types'

function buildSnowline(b: Landscape) {
  balloon(b, add(b.shore(1, 139, 20, 7), 0, 76, 0), 1.15, 0xfb462b)
  balloon(b, add(b.shore(1, 210, 26, 43), 0, 98, 0), 0.97, 0xff9d20)
  for (let d = 48, i = 0; d < b.end - 10; d += 96, i++) {
    for (const sign of [-1, 1]) {
      const r = b.rand(41, 58), mountain = sign !== 1 && i < 2
      const falls = i === 1 && sign < 0
      const center = b.shore(sign, d + sign * 18, r + (falls ? 20 : 0), b.rand(0, 10))
      const h = mountain ? b.rand(63, 84) : b.rand(18, 54)
      const hill = islandSnow(b, center, r, h, false)
      if (sign === 1 && i % 3 === 1 && i !== 7) chalet(b, hill, 1.36)
      if (falls) waterfall(b, add(hill, -sign * r * .84, .24, r * .23), -sign * 1.25, 21)
      if (i === 7 && sign > 0) millHouse(b, hill)
      for (let j = 0; j < 21; j++) {
        const radius = r * b.rand(.13, .41), angle = j * 2.41
        const base = radial(hill, radius, -.75, angle)
        if ((sign === 1 && i % 3 === 1 && radius < 10) || (i === 7 && sign > 0 && radius < 18)) continue
        pine(b, base, b.rand(6.7, 21), b.rand() > .38)
      }

      // A second line of staggered peaks gives the valley visible depth.
      const back = b.shore(sign, d + 59, 76, b.rand(18, 68))
      const peak = b.rand(82, 162)
      for (let j = 0; j < 3; j++) {
        const rock = radial(back, j * 14, 0, b.rand(0, TAU))
        islandSnow(b, rock, j ? 59 : 85, peak * (1 - 0.17 * j), false, true)
      }
    }
    if (i % 2 === 1) b.section()
  }
  mountainEnd(b, true, at => {
    // A broad two-part cascade runs out of the hanging lake.
    const top = islandSnow(b, at(5, 0, 181), 89, 85, false)
    waterfall(b, add(top, 0, .2, 76), 0, 35)
    waterfall(b, add(top, -41, .2, 67), -.27, 14)
  })
}

export const snowlineWorld: MapWorld = {
  palette: {
    zenith: 0x4267bd, horizon: 0xfff6ec, haze: 0x94c7de, light: 0xfff0d7,
    deep: 0x0a718c, shoal: 0x55eed7, accent: 0x117bad, pad: 0xff752f,
    dark: false, elevation: .35, azimuth: .54,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .42 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'snow', tint: 0xffffff, count: 900 },
  camera: {
    portrait: { position: [21, 20, 37], yaw: .38 },
  },
  surfaceFinish: 'alpine',
  buildScenery: buildSnowline,
}
