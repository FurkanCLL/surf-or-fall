import { add, radial, type Landscape } from '../../world/env/kit'
import { mound } from '../../world/env/island'
import { islandSnow } from '../../world/env/snow'
import { iceVault, seracs } from '../../world/env/arcticParts'
import { geodesic, polarEnd, sled } from '../../world/env/expedition'
import type { MapWorld } from '../../world/types'

function buildIceShelf(b: Landscape) {
  iceVault(b, 157)
  iceVault(b, 1188)
  for (let d = 62, i = 0; d < b.end + 18; d += 62, i++) {
    for (const side of [-1, 1]) {
      const k = b.rand(.76, 1.32)
      if (d < 351 || (d > 1050 && d < 1340)) seracs(b, b.shore(side, d, 31 * k), k)
      else if (d < 700) {
        const base = islandSnow(b, b.shore(side, d, 37), 37, b.rand(15, 35), true)
        if (i === 8 && side === 1) geodesic(b, base, 14)
        else if (i === 9 && side === -1) sled(b, base)
        else for (let j = 0; j < 4; j++) b.rock(add(base, j * 6 - 9, 0, 9), 9, b.rand(6, 15), 8, 0xb7e6ff)
      } else if (d > 1320 || (d > 820 && side === 1)) {
        const pos = b.shore(side, d, 37)
        const height = b.rand(32, 87)
        mound(b, pos, 37, [[1, -2, 0, .43], [.92, height * .34, 0x1682b3, .71], [.73, height * .82, 0x3bb5df, .9],
          [.53, height, 0xabf8ff, 1.4], [.16, height + 4, 0xffffff, 1]], 13)
        for (let j = -4; j <= 4; j++) {
          const base = add(pos, -side * 17, 2, j * 5)
          b.rock(base, 8, b.rand(9, 36), 6, j % 2 ? 0xa2e8fc : 0x5bb3df)
        }
      } else {
        const pos = b.shore(side, d, 31)
        const height = b.rand(26, 79)
        for (let j = 0; j < 13; j++) {
          const root = add(pos, side * b.rand(-5, 6), 0, j * 5 - 31)
          const h = height + 6 * Math.cos(j * .81)
          b.cone(root, 12, h, 8, j % 3 ? 0x51bcdc : 0x0b82c1, 6)
          b.cone(add(root, 0, h, 0), 8, 3, 7, 0xd3ffff, 6)
          b.cone(add(root, -side * 8, h, 0), 1.88, -b.rand(7, 23), 0, 0xd3ffff, 6)
        }
      }
      const peak = b.shore(side, d + 26, 74, 46)
      islandSnow(b, peak, 83, b.rand(96, 208), true, true)
      for (let j = 0; j < 6; j++) {
        const point = b.shore(side, d + 5 * j, 1, b.rand(-9, 6))
        b.cone(point, b.rand(3, 8), b.rand(.3, 1.8), 4.3, 0xe3fbff, 6)
      }
    }
    if (i % 3 === 0) b.section()
  }
  polarEnd(b, end => {
    // Tall broken ice shelves fan out around a translucent frozen rose.
    for (let i = -9; i <= 9; i++) {
      const origin = end(i * 9, 0, 140 + 5 * Math.sin(i))
      const h = 65 + Math.cos(i * .72) * 21 + b.rand(0, 21)
      b.cone(origin, 12, h, 6, 0x1da9dc, 7, i * 4)
      b.cone(add(origin, i * 4, h, 0), 6, 9, 0, 0xd6faff, 7)
    }
    for (let i = 0; i < 19; i++) {
      const stem = end(0, 0, 101), tip = radial(stem, 45, 32 + i * 2, i * 2.4)
      b.pole(stem, tip, 8, 0x42d5dc, .17)
      b.glow.pole(add(stem, 0, 10, 0), tip, .73, 0x93faff)
    }
  })
}

export const iceShelfWorld: MapWorld = {
  palette: {
    zenith: 0x225dba, horizon: 0xffe7dc, haze: 0xbce8fa, light: 0xe9fbff,
    deep: 0x005fad, shoal: 0x34faff, accent: 0x3959ef, pad: 0xff5555,
    dark: false, elevation: .28, azimuth: .18,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236, polar: true },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'snow', tint: 0xffffff, count: 900 },
  camera: {},
  surfaceFinish: 'aurora',
  buildScenery: buildIceShelf,
}
