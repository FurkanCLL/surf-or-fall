import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { chalet, clockVillage, gondola, mountainEnd, pine } from '../../world/env/alpineParts'
import { flock } from '../../world/env/island'
import { islandSnow } from '../../world/env/snow'
import type { MapWorld } from '../../world/types'

// The Bernina-style viaduct sits high enough for a rider to pass through
// one clear span. Only its end piers touch the sides of the route.
function express(b: Landscape, d: number) {
  const a = b.shore(-1, d, 12, 8), z = b.shore(1, d, 12, 8)
  const mid = (z[0] + a[0]) / 2, r = (z[0] - a[0]) / 2
  const height = Math.max(...b.route.filter(f => Math.abs(f.z + d) < 14).map(f => f.y), 22) + 44
  const at = (x: number, y: number, v: number): P => [mid + x, y, -d + v]
  const stone = 0x93806a
  for (const dir of [-1, 1]) {
    b.box(at(dir * r, 0, 0), 12, height, 14, stone)
    for (let i = 0; i < 4; i++) b.box(at(dir * r, i * height / 4, 0), 12.8, 1, 14.7, 0xc3ac8f)
  }
  for (let i = 0; i < 32; i++) {
    const low = (j: number, v: number) => at((j / 16 - 1) * r, height - 4 - 15 * ((j - 16) / 16) ** 2, v)
    for (const dir of [-1, 1]) {
      const v = dir * 5
      const x = low(i, v), y = low(i + 1, v)
      b.quad(x, y, at((i / 16 - 15 / 16) * r, height, v), at((i / 16 - 1) * r, height, v), stone, .8, 1.14)
      b.pole(x, y, 1.05, i % 2 ? 0xc2ac95 : 0xdbcdb2)
    }
    b.quad(low(i, -5), low(i, 5), low(i + 1, 5), low(i + 1, -5), 0x6f584a)
  }
  // Embed both ends in the mountain. A second pair of smaller arches
  // carries the tracks between the central span and the tunnel mouths.
  for (const dir of [-1, 1]) {
    const head = at(dir * (r + 104), 0, 0)
    islandSnow(b, head, 48, height + 88, false, true)
    islandSnow(b, at(dir * (r + 112), 0, -6), 42, height + 23, false, false, true)
    for (let n = 0; n < 2; n++) {
      const x0 = dir * (r + 43 * n)
      b.box(at(x0 + dir * 43, 0, 0), 10, height, 13, stone)
      for (let j = 0; j < 14; j++) {
        const arc = (u: number, z: number) => at(x0 + dir * 43 * u, height - 4 - 16 * (2 * u - 1) ** 2, z)
        for (const z of [-5, 5]) {
          const x = arc(j / 14, z), y = arc((j + 1) / 14, z)
          b.quad(x, y, [y[0], height, y[2]], [x[0], height, x[2]], stone, .68, 1.14)
          b.pole(x, y, 1, 0xdec79d)
        }
        b.quad(arc(j / 14, -5), arc((j + 1) / 14, -5), arc((j + 1) / 14, 5), arc(j / 14, 5), 0x6f584a)
      }
    }
  }
  b.box(at(0, height, 0), 2 * r + 216, 1.35, 11, 0x443630)
  for (let i = -4; i <= 4; i++) {
    const x = i * 16
    b.box(at(x, height + 1.5, 0), 15.6, 5.3, 5.4, 0xd62426)
    b.box(at(x, height + 6.8, 0), 15.6, .68, 5.42, 0xf6efda)
    for (let n = -2; n <= 2; n++) b.box(at(x + 2.94 * n, height + 3.46, 0), 2.52, 2.38, 5.53, 0x233d50)
    b.box(at(x, height + 2.7, 0), 15.65, .27, 5.55, 0xffdfa7)
    if (i % 2 === 0) b.pole(at(x, height, 4), at(x, height + 10, 4), .19, 0x493533)
  }
  b.pole(at(-68, height + 10, 4), at(68, height + 10, 4), .13, 0x37242b)
}

function buildBlackDiamond(b: Landscape) {
  const near = 1
  express(b, 149)
  gondola(b, 1152, 131)
  for (let d = 48, i = 0; d < b.end - 10; d += 96, i++) {
    for (const sign of [-1, 1]) {
      const r = b.rand(41, 58), mountain = sign !== near && i < 2
      const center = b.shore(sign, d + sign * 18, r, b.rand(0, 10))
      const h = mountain ? b.rand(63, 84) : b.rand(18, 54)
      const hill = islandSnow(b, center, r, h, false, false, true)

      // Cliff ladders and a rest stop mark the transition to the uplands.
      if (i === 13 && sign === -1) {
        const at = (x: number, y: number) => add(hill, x, y, 0)
        for (const x of [-9, 9]) b.pole(at(x, 0), at(x, 19), .6, 0x773f31)
        b.box(at(0, 19), 21, .71, 12, 0xac6233)
        chalet(b, at(0, 19.5), 1.23)
        b.pole(at(-9, 0), at(9, 19), .38, 0x592f2b)
        b.pole(at(9, 0), at(-9, 19), .38, 0x592f2b)
        for (let n = 0; n < 21; n++) b.box(add(hill, -10 + .9 * n, .9 * n, 7), 1.4, .33, 2, 0x884522)
        continue
      }
      if (sign === near && i % 3 === 1) chalet(b, hill, 1.36)
      if (i === 6 && sign < 0) clockVillage(b, hill, .64, false)
      for (let j = 0; j < 21; j++) {
        const radius = r * b.rand(.13, .41), angle = j * 2.41
        const base = radial(hill, radius, -.75, angle)
        if (sign === near && i % 3 === 1 && radius < 10) continue
        pine(b, base, b.rand(6.7, 21), false)
      }

      // A second line of staggered peaks gives the valley visible depth.
      const back = b.shore(sign, d + 59, 76, b.rand(18, 68))
      const peak = b.rand(82, 162) + 42
      for (let j = 0; j < 3; j++) {
        const rock = radial(back, j * 14, 0, b.rand(0, TAU))
        islandSnow(b, rock, j ? 59 : 85, peak * (1 - 0.17 * j), false, true)
      }
    }
    if (i % 5 === 2) flock(b, add(b.shore(1, d, 27), 0, 79, 0), 9)
    if (i % 2 === 1) b.section()
  }
  mountainEnd(b, false, at => {
    const base = islandSnow(b, at(0, 0, 148), 113, 32, false, false, true)
    // A lakeside abbey closes the Alpine pass.
    for (let i = -1; i <= 1; i++) {
      const tower = add(base, i * 27, 0, 9), h = i === 0 ? 61 : 38
      b.box(tower, 16, h, 15, 0xffdba8)
      b.box(add(tower, 0, h - 2, 0), 18, 2, 17, 0x85482c)
      b.cone(add(tower, 0, h, 0), 13, 31, 0, 0x26796c, 4)
      for (const x of [-4, 0, 4]) b.box(add(tower, x, h - 14, 7.56), 2.6, 9, .25, 0x392937)
      b.glow.rock(add(tower, 0, h + 31, 0), 1, 1.6, 1, 0xffce42)
    }
    for (const x of [-41, -14, 14, 41]) chalet(b, add(base, x, 0, 20), 1.81)
  }, true)
}

export const blackDiamondWorld: MapWorld = {
  palette: {
    zenith: 0x164697, horizon: 0xffe6bc, haze: 0xa9d2ec, light: 0xffefd9,
    deep: 0x095574, shoal: 0x138483, accent: 0xdf302e, pad: 0x14bbc4,
    dark: false, elevation: .44, azimuth: .25,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .42 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'snow', tint: 0xffffff, count: 900 },
  camera: {},
  surfaceFinish: 'alpine',
  buildScenery: buildBlackDiamond,
}
