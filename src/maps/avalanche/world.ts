import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { balloon, chalet, clockVillage, gondola, mountainEnd, pine, skiJump } from '../../world/env/alpineParts'
import { islandSnow } from '../../world/env/snow'
import type { MapWorld } from '../../world/types'

function hotel(b: Landscape, p: P, k: number) {
  const at = (x: number, y: number, z: number) => add(p, x * k, y * k, z * k)
  const wood = 0x623429
  b.box(p, k * 31, k * 20, k * 17, wood)
  for (const dir of [-1, 1]) {
    b.quad(at(dir * 18, 19, 10), at(dir * 18, 19, -10), at(0, 27, -10), at(0, 27, 10), 0xfffaff)
    b.tri(at(-16, 20, dir * 8.6), at(16, 20, dir * 8.6), at(0, 27, dir * 8.6), 0x9a5843)
    for (let j = 0; j < 4; j++) {
      const y = j * 5
      b.box(at(0, y + .32, dir * 9.5), 32 * k, .55 * k, 2.74 * k, 0xd7b8a1)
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
      b.glow.rock(at(x, 26.86 - Math.abs(x) * .45, dir * 10), .28 * k, .39 * k, .3 * k, i % 3 ? 0xffbe56 : 0xff4c67)
    }
  }
  b.box(at(9, 20, 2), 3 * k, 8 * k, 3 * k, 0xbd5030)
}

function buildAvalanche(b: Landscape) {
  const near = -1
  gondola(b, 119, 122)
  skiJump(b, b.shore(-1, 696, 32))
  for (let d = 48, i = 0; d < b.end - 10; d += 96, i++) {
    for (const sign of [-1, 1]) {
      const r = b.rand(41, 58)
      if (sign === -1 && i === 8) continue
      const center = b.shore(sign, d + sign * 18, r, b.rand(0, 10))
      const h = i < 2 ? 40 : b.rand(18, 54)
      const hill = islandSnow(b, center, r, h, false)
      const resort = (i === 0 && sign === 1) || (i === 1 && sign === -1) || (i === 10 && sign === 1)
      if (resort) {
        hotel(b, hill, 1.36)
        for (const x of [-21, 21]) chalet(b, add(hill, x, 0, 5), .9)
      } else if (sign === near && i % 3 === 1) chalet(b, hill, 1.36)
      for (let j = 0; j < (resort ? 10 : 21); j++) {
        const radius = r * b.rand(.13, .41), angle = j * 2.41
        const base = radial(hill, radius, -.75, angle)
        if ((resort && radius < 18) || (sign === near && i % 3 === 1 && radius < 10)) continue
        pine(b, base, b.rand(6.7, 21), true)
      }

      // A second line of staggered peaks gives the valley visible depth.
      const back = b.shore(sign, d + 59, 76, b.rand(18, 68))
      const peak = b.rand(82, 162)
      for (let j = 0; j < 3; j++) {
        const rock = radial(back, j * 14, 0, b.rand(0, TAU))
        islandSnow(b, rock, j ? 59 : 85, peak * (1 - 0.17 * j), false, true)
      }
    }
    if (i === 9) balloon(b, add(b.shore(1, d, 23), 0, 66, 0), 1.21, 0xff6239)
    if ([2, 3, 7, 9, 10, 12].includes(i)) {
      // Mark the ski run with paired slalom flags and festoon lights.
      for (const sign of [-1, 1]) for (let n = 0; n < 4; n++) {
        const pos = b.shore(sign, d + n * 22, 5), y = 12 + 4 * Math.sin(d + n)
        b.pole(pos, add(pos, 0, y, 0), .19, 0xe43f3a)
        const marker = add(pos, 0, y, 0)
        b.glow.tri(marker, add(marker, 0, -3.6, 0), add(marker, 0, -1.7, -5), n % 2 ? 0xffbe53 : 0xe65745)
      }
    }
    if (i === 4 || i === 12) gondola(b, d, 112)
    if (i % 2 === 1) b.section()
  }
  mountainEnd(b, true, at => {
    const base = islandSnow(b, at(0, 0, 148), 113, 32, false)
    clockVillage(b, base, 1.35, true)
    for (let j = 0; j < 3; j++) for (let n = 0; n < 26; n++) {
      const a = n * TAU / 26
      const flare = (r: number) => at((j - 1) * 74 + r * Math.cos(a), 96 + 26 * (j % 2) + r * Math.sin(a), 134)
      b.glow.pole(flare(11), flare(b.rand(18, 30)), .35, [0xffb84f, 0x6fdcff, 0xff6688][j], .06)
    }
  })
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
  surfaceFinish: 'alpine',
  buildScenery: buildAvalanche,
}
