import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { balloon, chalet, millHouse, mountainEnd, pine } from '../../world/env/alpineParts'
import { HighlandAtlas } from '../../world/env/highlandAtlas'
import { islandSnow } from '../../world/env/snow'
import { waterfall } from '../../world/env/waterfall'
import type { MapWorld } from '../../world/types'

const alpineSlate = [0x4c5d72, 0x5c6d80, 0x3f4f64, 0x6a7888]
const meadowGreen = [0x587a52, 0x698c58, 0x4b6b4a]

// Recessed, asymmetric multi-peak alpine valley massif with jagged ridge spurs
// and snow-filled gullies (no smooth hemisphere domes).
function alpineRidge(b: Landscape, side: number, d: number, i: number) {
  const p = b.shore(side, d, 68, b.rand(138, 210))
  const rx = b.rand(72, 98), rz = b.rand(62, 88)
  const h = b.rand(42, 78) + (i % 3) * 14
  b.terrace(add(p, 0, -4, 0), rx, rz, h * 0.20 + 4, b.pick(meadowGreen), b.pick(alpineSlate), 12, 0.18)
  islandSnow(b, add(p, side * 10, h * 0.14, -8), rx * 0.88, h * 0.96, false, true)
  islandSnow(b, add(p, -side * 22, h * 0.10, 14), rx * 0.62, h * 0.66, false, true)
  for (let k = 0; k < 2; k++) {
    const off = radial(p, rx * b.rand(0.45, 0.72), h * 0.10, b.rand(0, TAU))
    b.rock(off, b.rand(12, 22), b.rand(10, 22), b.rand(12, 20), b.pick(alpineSlate))
  }
  for (let t = 0; t < 5; t++) {
    pine(b, add(p, b.rand(-30, 30), h * 0.18, b.rand(-24, 24)), b.rand(11, 21), t % 2 === 0)
  }
  if (i % 2 === 0) {
    const outer = b.shore(side, d + 34, 82, b.rand(265, 375))
    const oh = b.rand(88, 148)
    islandSnow(b, add(outer, 0, -4, 0), b.rand(92, 128), oh, false, true)
    islandSnow(b, add(outer, -side * 34, -4, 22), b.rand(64, 88), oh * 0.74, false, true)
  }
}

// Arched stone valley bridge nestled across quiet lake inlets.
function stoneArchBridge(b: Landscape, p: P, span: number, yaw: number) {
  b.arch(add(p, 0, -1, 0), span, span * 0.4 + 1, 2.0, 5.2, yaw, 0x8f857b, 10)
  b.glow.dome(add(p, 0, span * 0.4 + 2.1, 0), 0.48, 0.76, 0xffd078, 2, 6)
}

function buildSnowline(b: Landscape) {
  const atlas = new HighlandAtlas()
  balloon(b, add(b.shore(1, 139, 20, 7), 0, 76, 0), 1.15, 0xfb462b)
  balloon(b, add(b.shore(1, 210, 26, 43), 0, 98, 0), 0.97, 0xff9d20)

  for (let d = 48, i = 0; d < b.end - 10; d += 96, i++) {
    for (const sign of [-1, 1]) {
      const r = b.rand(41, 58), mountain = sign !== 1 && i < 2
      const falls = i === 1 && sign < 0
      const center = b.shore(sign, d + sign * 18, r + (falls ? 20 : 0), b.rand(0, 10))
      const h = mountain ? b.rand(54, 74) : b.rand(18, 46)
      const hill = islandSnow(b, center, r, h, false)
      if (sign === 1 && i % 3 === 1 && i !== 7) {
        chalet(b, hill, 1.36)
        atlas.coastalCottage(b, add(hill, -14, -0.5, 8), 9.0, 6.2, 4.4, -0.3, i % 4, 6, 2.8)
      }
      // Preserve animated waterfall #1 cleanly.
      if (falls) {
        b.terrace(add(hill, -sign * 14, -1.5, 4), 16, 14, 2.2, 0x739268, 0x626f7e, 10, 0.08)
        waterfall(b, add(hill, -sign * r * .84, .24, r * .23), -sign * 1.25, 21)
      }
      if (i === 7 && sign > 0) millHouse(b, hill)
      if (i % 4 === 2 && sign === -1) {
        stoneArchBridge(b, b.shore(sign, d + 28, 30, 14), 17, 0.45)
      }
      for (let j = 0; j < 20; j++) {
        const radius = r * b.rand(.14, .42), angle = j * 2.41
        const base = radial(hill, radius, -.75, angle)
        if ((sign === 1 && i % 3 === 1 && radius < 16) || (i === 7 && sign > 0 && radius < 18)) continue
        pine(b, base, b.rand(7.0, 21), b.rand() > .38)
      }
      // Recessed multi-peak alpine valley backdrop replacing sharp stacked cones.
      alpineRidge(b, sign, d + 52, i)
    }
    if (i % 2 === 1) {
      atlas.flush(b)
      b.section()
    }
  }

  mountainEnd(b, true, at => {
    // Preserve animated waterfalls #2 and #3 cleanly out of the hanging lake.
    const top = islandSnow(b, at(5, 0, 181), 89, 85, false)
    waterfall(b, add(top, 0, .2, 76), 0, 35)
    waterfall(b, add(top, -41, .2, 67), -.27, 14)
    // Grand alpine lodge/monastery perched on the right shoulder overlooking the cascades.
    atlas.fortTower(b, add(top, 38, -0.5, 18), 10, 10, 18, -0.25, 5)
    atlas.coastalCottage(b, add(top, 24, -0.5, 24), 14, 8.5, 6.2, -0.2, 0, 6, 3.8)
    b.glow.dome(add(top, 38, 18.6, 18), 1.4, 2.0, 0xffcc66, 3, 7)
  })
  atlas.flush(b)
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
  graphics: { bloomStrength: 0.18, bloomThreshold: 0.84, sunScatter: 0.36, wrapDiffuse: 0.45, warmShadow: 0.25, vignette: 0.10 },
  surfaceFinish: 'alpine',
  buildScenery: buildSnowline,
}
