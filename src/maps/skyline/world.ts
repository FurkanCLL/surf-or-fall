import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { cityFinale, riversideStage } from '../../world/env/urban/cityFinale'
import { midway } from '../../world/env/urban/nightlife'
import { Windows } from '../../world/env/urban/cityGlass'
import { districts, tower } from '../../world/env/urban/cityBlocks'
import { station, suspension, wheel } from '../../world/env/urban/cityPort'
import type { MapWorld } from '../../world/types'

const ink = 0x15162f

function needle(b: Landscape, p: P, k: number) {
  const shaft = 0x4a4a77
  const at = (h: number) => add(p, 0, h * k, 0)
  b.cone(p, 10 * k, 88 * k, 3.2 * k, shaft)
  b.cone(p, 22 * k, 6 * k, 18 * k, ink, 24)
  for (let i = 0; i < 8; i++) {
    const angle = TAU * i / 8
    b.pole(radial(at(6), 16 * k, 0, angle), radial(at(80), 8 * k, 0, angle + .87), 1.13 * k, 0x738fc4)
    b.glow.pole(radial(at(6), 13 * k, 0, angle), radial(at(80), 6 * k, 0, angle), .41 * k, 0x33e7fb)
  }
  for (const height of [9, 28, 69]) {
    const r = (height > 29 ? 8 : 16) * k
    b.cone(at(height), r, 1.3 * k, r, ink, 20)
    b.glow.cone(at(height + 1.3), r, .45 * k, r, 0xf6558e, 20)
  }
  b.cone(at(74), 4 * k, 6 * k, 16 * k, ink, 24)
  b.glow.cone(at(80), 16 * k, 1.16 * k, 16 * k, 0xff388e, 24)
  b.cone(at(81.16), 15 * k, 6 * k, 16.3 * k, 0x202741, 24)
  for (let i = 0; i < 32; i++) {
    const angle = TAU * i / 32
    b.glow.pole(radial(at(81), 15.14 * k, 0, angle), radial(at(87), 16.5 * k, 0, angle),
      0.43 * k, i % 2 ? 0x92fbff : 0x667ae9)
  }
  b.glow.cone(at(87), 17 * k, 1.3 * k, 17 * k, 0x59e4ff, 24)
  b.cone(at(88.3), 17 * k, 3.88 * k, 7 * k, shaft, 24)
  b.cone(at(92), 5 * k, 12 * k, 3 * k, ink)
  b.glow.cone(at(104), 3 * k, 1 * k, 3 * k, 0xff559e)
  b.cone(at(105), 1.82 * k, 22 * k, 0.43 * k, shaft)
  for (let i = 1; i < 5; i++) b.glow.box(at(105 + i * 5.5), 1.8 * k, 1.5 * k, 1.8 * k, 0xff385d)
}

function buildSkyline(b: Landscape) {
  const glass = new Windows()
  const district = districts.boardwalk
  const piers = [68, 285, 645]
  const bridges = [477]
  for (const [i, d] of piers.entries()) {
    const side = i % 2 ? 1 : -1
    if (i === 0) midway(b, b.shore(side, d, 34), side)
    else if (i === 1) riversideStage(b, b.shore(side, d, 29))
    else needle(b, b.shore(side, d, 36), .61)
  }
  b.section()
  needle(b, [55, 0, -141], 1)
  wheel(b, b.shore(-1, 152, 42), -1)
  tower(b, glass, [57, 0, -40], 12, 98, 1, 0, 0, district)
  tower(b, glass, [-49, 0, -35], 14, 39, -1, 0, 1, district)

  // Keep the horizon open at the preview camera, including roofs one or two blocks back.
  const heading = -.07
  const camera = b.course.frame(0)
  const block = 48
  for (let d = 18, i = 0; d < b.end + 235; d += block, i++) {
    for (const side of [-1, 1]) {
      const z = d + side * 7
      let special = z < 202 || z > b.end + 60
      if (bridges.some(s => Math.abs(s - z) < 30) || piers.some(s => Math.abs(s - z) < 53)) special = true
      if (side === 1 && i === 17) {
        station(b, b.shore(side, z, 40), 71)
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
        if (layer === 0 && i % 4 === 0) style = 0
        if (z < 430 && nearSun) {
          height = Math.min(height, camera.y + b.rand(-12, 10))
          if (style === 0) style = 3
        }
        tower(b, glass, p, r, height, side, layer, style, district)
      }
    }
    const here = (s: number) => s >= d && s < d + block
    bridges.filter(here).forEach(s => suspension(b, s))
    if (i % 5 === 4) {
      b.section()
      glass.flush(b.group)
    }
  }
  glass.flush(b.group)
  cityFinale(b, 'opera')
}

export const skylineWorld: MapWorld = {
  palette: {
    zenith: 0x171744, horizon: 0xff82ac, haze: 0x734498, light: 0xff9acd,
    deep: 0x180f3f, shoal: 0x433678, accent: 0xff4398, pad: 0x1cfbff,
    dark: true, elevation: .155, azimuth: -.07,
  },
  fogDensity: .0028,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .12, metro: true },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {},
  graphics: { bloomStrength: 0.28, bloomThreshold: 0.72, bloomRadius: 1.1, sunScatter: 0.22, vignette: 0.16 },
  surfaceFinish: 'city',
  buildScenery: buildSkyline,
}
