import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { chalet, clockVillage, gondola, mountainEnd, pine } from '../../world/env/alpineParts'
import { HighlandAtlas } from '../../world/env/highlandAtlas'
import { flock } from '../../world/env/island'
import { islandSnow } from '../../world/env/snow'
import type { MapWorld } from '../../world/types'

const massifRock = [0x4c586b, 0x5b6778, 0x3f4c5e, 0x687282]

// The Bernina-style viaduct sits high enough for a rider to pass through
// one clear span. Only its end piers touch the sides of the route.
function express(b: Landscape, d: number) {
  const a = b.shore(-1, d, 12, 8), z = b.shore(1, d, 12, 8)
  const mid = (z[0] + a[0]) / 2, r = (z[0] - a[0]) / 2
  const height = Math.max(...b.route.filter(f => Math.abs(f.z + d) < 14).map(f => f.y), 22) + 44
  const at = (x: number, y: number, v: number): P => [mid + x, y, -d + v]
  const stone = 0x93806a
  for (const dir of [-1, 1]) {
    b.bevelBox(at(dir * r, 0, 0), 12, height, 14, stone, 0.35)
    for (let i = 0; i < 4; i++) b.bevelBox(at(dir * r, i * height / 4, 0), 12.8, 1, 14.7, 0xc3ac8f, 0.14)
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
  for (const dir of [-1, 1]) {
    const head = at(dir * (r + 104), 0, 0)
    islandSnow(b, head, 48, height + 72, false, true)
    islandSnow(b, at(dir * (r + 112), 0, -6), 42, height + 20, false, false, true)
    for (let n = 0; n < 2; n++) {
      const x0 = dir * (r + 43 * n)
      b.bevelBox(at(x0 + dir * 43, 0, 0), 10, height, 13, stone, 0.3)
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
    b.bevelBox(at(x, height + 1.5, 0), 15.6, 5.3, 5.4, 0xd62426, 0.2)
    b.box(at(x, height + 6.8, 0), 15.6, .68, 5.42, 0xf6efda)
    for (let n = -2; n <= 2; n++) b.box(at(x + 2.94 * n, height + 3.46, 0), 2.52, 2.38, 5.53, 0x233d50)
    b.box(at(x, height + 2.7, 0), 15.65, .27, 5.55, 0xffdfa7)
    if (i % 2 === 0) b.pole(at(x, height, 4), at(x, height + 10, 4), .19, 0x493533)
  }
  b.pole(at(-68, height + 10, 4), at(68, height + 10, 4), .13, 0x37242b)
}

// High-altitude faceted glacier cirque massifs with jagged snow ridges and pine
// bands below the snowline (no smooth hemisphere domes).
function cirqueMassif(b: Landscape, side: number, d: number, i: number) {
  const p = b.shore(side, d, 70, b.rand(146, 218))
  const rx = b.rand(74, 102), rz = b.rand(64, 90)
  const h = b.rand(50, 88) + (i % 3) * 14
  b.terrace(add(p, 0, -4, 0), rx, rz, h * 0.20 + 4, 0x627c54, b.pick(massifRock), 12, 0.18)
  islandSnow(b, add(p, side * 12, h * 0.14, -8), rx * 0.90, h * 0.98, false, true)
  islandSnow(b, add(p, -side * 24, h * 0.10, 14), rx * 0.64, h * 0.68, false, true)
  for (let k = 0; k < 2; k++) {
    const off = radial(p, rx * b.rand(0.45, 0.74), h * 0.12, b.rand(0, TAU))
    b.rock(off, b.rand(12, 22), b.rand(12, 24), b.rand(12, 20), b.pick(massifRock))
  }
  for (let t = 0; t < 5; t++) {
    pine(b, add(p, b.rand(-30, 30), h * 0.18, b.rand(-24, 24)), b.rand(10, 19), false)
  }
  if (i % 2 === 0) {
    const outer = b.shore(side, d + 36, 84, b.rand(272, 382))
    const oh = b.rand(98, 162)
    islandSnow(b, add(outer, 0, -4, 0), b.rand(94, 132), oh, false, true)
    islandSnow(b, add(outer, -side * 36, -4, 22), b.rand(66, 92), oh * 0.74, false, true)
  }
}

// Timber avalanche shelter gallery with arched opening perched on steep alpine ledges.
function avalancheShelter(b: Landscape, p: P, yaw: number) {
  b.arch(add(p, 0, -0.5, 0), 11, 7.5, 1.8, 7.5, yaw, 0x80563c, 10)
  b.dome(add(p, 0, 7.2, 0), 6.2, 2.2, 0xedf6ff, 3, 10)
  b.glow.dome(add(p, 0, 6.2, 0), 0.48, 0.76, 0xffca6d, 2, 6)
}

function buildBlackDiamond(b: Landscape) {
  const atlas = new HighlandAtlas()
  const near = 1
  express(b, 149)
  gondola(b, 1152, 131)

  for (let d = 48, i = 0; d < b.end - 10; d += 96, i++) {
    for (const sign of [-1, 1]) {
      const r = b.rand(41, 58), mountain = sign !== near && i < 2
      const center = b.shore(sign, d + sign * 18, r, b.rand(0, 10))
      const h = mountain ? b.rand(52, 72) : b.rand(18, 46)
      const hill = islandSnow(b, center, r, h, false, false, true)

      if (i === 13 && sign === -1) {
        const at = (x: number, y: number) => add(hill, x, y, 0)
        for (const x of [-9, 9]) b.pole(at(x, 0), at(x, 19), .6, 0x773f31)
        b.bevelBox(at(0, 19), 21, .71, 12, 0xac6233, 0.14)
        chalet(b, at(0, 19.5), 1.23)
        b.pole(at(-9, 0), at(9, 19), .38, 0x592f2b)
        b.pole(at(9, 0), at(-9, 19), .38, 0x592f2b)
        for (let n = 0; n < 21; n++) b.box(add(hill, -10 + .9 * n, .9 * n, 7), 1.4, .33, 2, 0x884522)
        continue
      }
      if (sign === near && i % 3 === 1) {
        chalet(b, hill, 1.36)
        atlas.coastalCottage(b, add(hill, -14, -0.5, 6), 9.2, 6.4, 4.5, 0.3, i % 4, 6, 2.9)
      } else if (i % 4 === 2 && sign === -1) {
        avalancheShelter(b, hill, 0.4)
      }
      if (i === 6 && sign < 0) clockVillage(b, hill, .64, false)
      for (let j = 0; j < 19; j++) {
        const radius = r * b.rand(.14, .42), angle = j * 2.41
        const base = radial(hill, radius, -.75, angle)
        if (sign === near && i % 3 === 1 && radius < 16) continue
        if (i % 4 === 2 && sign === -1 && radius < 10) continue
        pine(b, base, b.rand(7.0, 21), false)
      }
      cirqueMassif(b, sign, d + 52, i)
    }
    if (i % 5 === 2) flock(b, add(b.shore(1, d, 27), 0, 79, 0), 9)
    if (i % 2 === 1) {
      atlas.flush(b)
      b.section()
    }
  }

  mountainEnd(b, false, at => {
    const base = islandSnow(b, at(0, 0, 148), 113, 32, false, false, true)
    // A textured lakeside summit sanctuary abbey closes the Alpine pass clearly.
    for (let i = -1; i <= 1; i++) {
      const tower = add(base, i * 28, -0.5, 8)
      const h = i === 0 ? 54 : 34
      atlas.fortTower(b, tower, 15, 14, h, 0, 5)
      b.bevelBox(add(tower, 0, h - 1.5, 0), 17, 2.2, 16, 0x85482c, 0.25)
      b.cone(add(tower, 0, h + 0.5, 0), 12.2, 27, 0.3, 0x26796c, 4)
      for (const x of [-4, 0, 4]) b.glow.box(add(tower, x, h - 12, 7.25), 2.4, 8, 0.25, 0xffc864)
      b.glow.dome(add(tower, 0, h + 27.6, 0), 1.2, 1.8, 0xffce42, 3, 7)
    }
    b.arch(add(base, 0, -0.5, 16), 14, 16, 2.4, 8, 0, 0x8f857a, 10)
    for (const x of [-42, -16, 16, 42]) {
      atlas.coastalCottage(b, add(base, x, -0.5, 22), 11, 7.5, 5.4, x > 0 ? -0.25 : 0.25, Math.abs(x) % 4, 6, 3.2)
    }
  }, true)
  atlas.flush(b)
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
  graphics: { bloomStrength: 0.20, bloomThreshold: 0.82, sunScatter: 0.34, wrapDiffuse: 0.45, warmShadow: 0.26, vignette: 0.11 },
  surfaceFinish: 'alpine',
  buildScenery: buildBlackDiamond,
}
