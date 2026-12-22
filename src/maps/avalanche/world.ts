import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { balloon, chalet, clockVillage, gondola, mountainEnd, pine, skiJump } from '../../world/env/alpineParts'
import { PolarAtlas } from '../../world/env/polarAtlas'
import { islandSnow } from '../../world/env/snow'
import type { MapWorld } from '../../world/types'

const duskSlate = [0x3b446c, 0x4b4c78, 0x313a5e, 0x565480]

function hotel(b: Landscape, p: P, k: number) {
  const at = (x: number, y: number, z: number) => add(p, x * k, y * k, z * k)
  const wood = 0x623429
  b.bevelBox(p, k * 31, k * 20, k * 17, wood, 0.4 * k)
  for (const dir of [-1, 1]) {
    b.quad(at(dir * 18, 19, 10), at(dir * 18, 19, -10), at(0, 27, -10), at(0, 27, 10), 0xfffaff)
    b.tri(at(-16, 20, dir * 8.6), at(16, 20, dir * 8.6), at(0, 27, dir * 8.6), 0x9a5843)
    for (let j = 0; j < 4; j++) {
      const y = j * 5
      b.bevelBox(at(0, y + .32, dir * 9.5), 32 * k, .55 * k, 2.74 * k, 0xd7b8a1, 0.08 * k)
      for (let x = -13; x <= 13; x += 4.3) {
        b.glow.box(at(x, y + 1.26, dir * 8.58), 2.9 * k, 3 * k, .2 * k, b.pick([0xffc15d, 0xff9254, 0x412f48]))
        b.pole(at(x, y + 1, dir * 8.8), at(x, y + 4.4, dir * 8.8), .12 * k, wood)
        b.pole(at(x, y + .5, dir * 10.6), at(x, y + 2, dir * 10.6), .15 * k, wood)
      }
      b.pole(at(-16, y + 2, dir * 10.6), at(16, y + 2, dir * 10.6), .18 * k, wood)
      for (const x of [-6, -2, 2, 6]) b.glow.box(at(dir * 15.51, y + 1, x), .15 * k, 3 * k, 2.7 * k, 0xffb066)
    }
    for (let i = 0; i <= 24; i++) {
      const x = (i / 12 - 1) * 17
      b.glow.dome(at(x, 26.86 - Math.abs(x) * .45, dir * 10), .28 * k, .42 * k, i % 3 ? 0xffbe56 : 0xff4c67, 2, 6)
    }
  }
  b.bevelBox(at(9, 20, 2), 3 * k, 8 * k, 3 * k, 0xbd5030, 0.2 * k)
}

// Recessed faceted alpine twilight amphitheater framing the resort valley
// with asymmetric snow-streaked peaks (no smooth dome hemispheres).
function resortRidge(b: Landscape, side: number, d: number, i: number) {
  const p = b.shore(side, d, 68, b.rand(142, 214))
  const rx = b.rand(72, 98), rz = b.rand(62, 88)
  const h = b.rand(42, 76) + (i % 3) * 12
  b.terrace(add(p, 0, -4, 0), rx, rz, h * 0.20 + 4, b.pick(duskSlate), 0x262d4c, 12, 0.18)
  islandSnow(b, add(p, side * 12, h * 0.14, -8), rx * 0.88, h * 0.94, false, true)
  islandSnow(b, add(p, -side * 22, h * 0.10, 14), rx * 0.62, h * 0.64, false, true)
  for (let t = 0; t < 5; t++) {
    pine(b, add(p, b.rand(-30, 30), h * 0.18, b.rand(-24, 24)), b.rand(11, 20), true)
  }
  if (i % 2 === 0) {
    const outer = b.shore(side, d + 34, 82, b.rand(268, 378))
    const oh = b.rand(86, 144)
    islandSnow(b, add(outer, 0, -4, 0), b.rand(92, 128), oh, false, true)
    islandSnow(b, add(outer, -side * 34, -4, 22), b.rand(64, 88), oh * 0.72, false, true)
  }
}

function buildAvalanche(b: Landscape) {
  const atlas = new PolarAtlas()
  const near = -1
  gondola(b, 119, 122)
  skiJump(b, b.shore(-1, 696, 32))

  for (let d = 48, i = 0; d < b.end - 10; d += 96, i++) {
    for (const sign of [-1, 1]) {
      const r = b.rand(41, 58)
      if (sign === -1 && i === 8) continue
      const center = b.shore(sign, d + sign * 18, r, b.rand(0, 10))
      const h = i < 2 ? 40 : b.rand(18, 48)
      const hill = islandSnow(b, center, r, h, false)
      const resort = (i === 0 && sign === 1) || (i === 1 && sign === -1) || (i === 10 && sign === 1)
      if (resort) {
        hotel(b, hill, 1.36)
        for (const x of [-21, 21]) chalet(b, add(hill, x, 0, 5), 0.9)
      } else if (sign === near && i % 3 === 1) {
        chalet(b, hill, 1.36)
        atlas.cabin(b, add(hill, 13, -0.5, -6), 11, 7.5, 5.2, -0.3, 0, 12, 3.0)
      } else if (i % 3 === 2) {
        atlas.cabin(b, add(hill, 0, -0.5, 0), 12, 8, 5.5, sign * 0.35, i % 6, 12, 3.0)
      }
      for (let j = 0; j < (resort ? 10 : 18); j++) {
        const radius = r * b.rand(.14, .42), angle = j * 2.41
        const base = radial(hill, radius, -.75, angle)
        if ((resort && radius < 20) || (sign === near && i % 3 === 1 && radius < 16)) continue
        pine(b, base, b.rand(7.0, 21), true)
      }
      resortRidge(b, sign, d + 52, i)
    }
    if (i === 9) balloon(b, add(b.shore(1, d, 23), 0, 66, 0), 1.21, 0xff6239)
    if ([2, 3, 7, 9, 10, 12].includes(i)) {
      for (const sign of [-1, 1]) for (let n = 0; n < 4; n++) {
        const pos = b.shore(sign, d + n * 22, 5), y = 12 + 4 * Math.sin(d + n)
        b.pole(pos, add(pos, 0, y, 0), .19, 0xe43f3a)
        const marker = add(pos, 0, y, 0)
        b.glow.tri(marker, add(marker, 0, -3.6, 0), add(marker, 0, -1.7, -5), n % 2 ? 0xffbe53 : 0xe65745)
      }
    }
    if (i === 4 || i === 12) gondola(b, d, 112)
    if (i % 2 === 1) {
      atlas.flush(b)
      b.section()
    }
  }

  mountainEnd(b, true, at => {
    const base = islandSnow(b, at(0, 0, 148), 113, 32, false)
    clockVillage(b, base, 1.35, true)
    for (const side of [-1, 1]) {
      atlas.cabin(b, add(base, side * 46, -0.5, 16), 13, 8.5, 5.8, -side * 0.35, side === 1 ? 0 : 3, 12, 3.2)
    }
    for (let j = 0; j < 3; j++) for (let n = 0; n < 24; n++) {
      const a = n * TAU / 24
      const flare = (r: number) => at((j - 1) * 74 + r * Math.cos(a), 96 + 26 * (j % 2) + r * Math.sin(a), 134)
      b.glow.pole(flare(11), flare(b.rand(18, 30)), .35, [0xffb84f, 0x6fdcff, 0xff6688][j], .06)
    }
  })
  atlas.flush(b)
}

export const avalancheWorld: MapWorld = {
  palette: {
    zenith: 0x252367, horizon: 0xe67892, haze: 0x706ca3, light: 0xff9a62,
    deep: 0x6578ac, shoal: 0xd9eaff, accent: 0xff4465, pad: 0x54faff,
    dark: true, elevation: .2, azimuth: -.33,
  },
  fogDensity: .0038,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .42 },
  water: { snow: true, reflections: false },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'snow', tint: 0xffffff, count: 900 },
  camera: {
    portrait: { position: [-20, 20, 37], yaw: -.29 },
  },
  graphics: { bloomStrength: 0.28, bloomThreshold: 0.72, bloomRadius: 1.05, sunScatter: 0.26, wrapDiffuse: 0.44, warmShadow: 0.28, vignette: 0.15 },
  surfaceFinish: 'alpine',
  buildScenery: buildAvalanche,
}
