import { add, type Landscape } from '../../world/env/kit'
import { cityFinale } from '../../world/env/urban/cityFinale'
import { lightbox } from '../../world/env/urban/nightlife'
import { Windows } from '../../world/env/urban/cityGlass'
import { districts, tower } from '../../world/env/urban/cityBlocks'
import { market, radio, wheel } from '../../world/env/urban/cityPort'
import type { MapWorld } from '../../world/types'

function buildNightShift(b: Landscape) {
  const glass = new Windows()
  const district = districts.offices
  lightbox(b, [46, 72, -44], 1.28, 1)
  lightbox(b, [-39, 52, -20], 1.04, 0)
  lightbox(b, [53, 43, -42], .93, 2)
  b.section()
  radio(b, [-43, 0, -128], .86)
  tower(b, glass, [59, 0, -63], 15, 108, 1, 0, 3, district)
  tower(b, glass, [-42, 0, -36], 11, 45, -1, 0, 0, district)

  const stalls = [362, 1284]
  const heading = .16
  const camera = b.course.frame(0)
  const block = 48
  for (let d = 18, i = 0; d < b.end + 235; d += block, i++) {
    for (const side of [-1, 1]) {
      const z = d + side * 7
      let special = z < 202 || z > b.end + 60
      if (stalls.some(s => Math.abs(s - z) < 37)) special = true
      if (side === 1 && i === 21) {
        wheel(b, b.shore(side, z, 44), side)
        special = true
      }
      for (let layer = special ? 1 : 0; layer <= 3; layer++) {
        const r = layer === 0 ? b.rand(10, 14) : b.rand(12, 18)
        const offset = layer === 0 ? b.rand(0, 7) : 42 * layer + b.rand(1, 8)
        const p = b.shore(side, z + layer * 11, r * 1.46 + 3, offset)
        const horizon = -Math.sign(camera.bank) * 20 + heading * (19 - p[2])
        const nearSun = Math.abs(p[0] - horizon) < (19 - p[2]) * .1 + 24
        let height = layer === 0 ? b.rand(34, 90) : b.rand(46, 102) + layer * b.rand(5, 23)
        let style = Math.floor(b.rand(0, 4))
        if (layer === 0 && i % 4 === 0) style = 3
        if (z < 430 && nearSun) {
          height = Math.min(height, camera.y + b.rand(-12, 10))
          if (style === 0) style = 3
        }
        tower(b, glass, p, r, height, side, layer, style, district)
        if (layer === 0 && height > 42 && ((side === 1 && [6, 12, 17, 23].includes(i)) || (side === -1 && [8, 14, 20].includes(i)))) {
          const index = (i + (side === 1 ? 2 : 1)) % 4
          lightbox(b, add(p, -side * r * .28, height * .64, r + 2), .98, index)
        }
      }
    }
    const here = (s: number) => s >= d && s < d + block
    stalls.filter(here).forEach(s => market(b, s))
    if (i % 5 === 4) {
      b.section()
      glass.flush(b.group)
    }
  }
  glass.flush(b.group)
  cityFinale(b, 'fan')
}

export const nightShiftWorld: MapWorld = {
  palette: {
    zenith: 0x100b37, horizon: 0x5949b3, haze: 0x343376, light: 0xa0eaff,
    deep: 0x180f3f, shoal: 0x433678, accent: 0x4ae8ff, pad: 0xff528f,
    dark: true, elevation: .17, azimuth: .16,
  },
  fogDensity: .0028,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .12, neonMoon: true },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {
    portrait: { position: [-15, 18, 28], yaw: -.48 },
  },
  graphics: { bloomStrength: 0.28, bloomThreshold: 0.72, bloomRadius: 1.1, sunScatter: 0.22, vignette: 0.16 },
  surfaceFinish: 'city',
  buildScenery: buildNightShift,
}
