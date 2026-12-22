import { add, mix, type Landscape } from '../../world/env/kit'
import { cityFinale } from '../../world/env/urban/cityFinale'
import { stationHall } from '../../world/env/urban/nightlife'
import { Windows } from '../../world/env/urban/cityGlass'
import { districts, tower } from '../../world/env/urban/cityBlocks'
import { station, suspension } from '../../world/env/urban/cityPort'
import type { MapWorld } from '../../world/types'

const ink = 0x15162f

// A raised commuter line above the fast turns of Overdrive.
function skytrain(b: Landscape, d: number, y: number) {
  const left = b.shore(-1, d, 8, 14), right = b.shore(1, d, 8, 14)
  const point = (t: number, h: number, z = 0) => add(mix(left, right, t), 0, y + h, z)
  for (const p of [left, right]) {
    b.cone(p, 3.8, y, 2.4, ink)
    b.box(add(p, 0, y - 4.5, 0), 5, 4.5, 9.2, ink)
    b.glow.box(add(p, 0, y - 4.8, 0), 5.32, 0.59, 9.48, 0x4af2ff)
  }
  const width = right[0] - left[0]
  b.box(point(0.5, 0), width + 37, 2.49, 7.6, 0x232750)
  b.glow.box(point(0.5, 1.22), width + 37, 0.26, 7.71, 0x59ddfa)
  // Channel girders carry the rail over the water. Use a short eave so
  // the roofline still reads at steep viewing angles under the viaduct.
  for (const z of [-3.6, 3.6]) {
    const n = Math.round((width + 37) / 4.3)
    const at = (i: number, h: number) => add(point(.5, h, z), (width + 37) * (i / n - .5), 0, 0)
    b.pole(at(0, -2.14), at(n, -2.14), .52, ink)
    for (let i = 0; i < n; i++) b.pole(at(i, i % 2 ? 0 : -2.14), at(i + 1, i % 2 ? -2.14 : 0), .35, 0x646087)
    b.glow.pole(at(0, -2.47), at(n, -2.47), .21, 0xff704a)
  }
  const cabins = Math.floor(width / 15)
  for (let i = 0; i < cabins; i++) {
    const cab = point((i + 0.5) / cabins, 2.49)
    const len = width / cabins
    b.box(cab, len - 0.53, 5.35, 5.8, 0x5b6186)
    b.glow.box(add(cab, 0, 0.56, 0), len - 0.32, 0.48, 5.95, 0xff3683)
    b.box(add(cab, 0, 5.35, 0), len - .59, .66, 6.11, ink)
    b.glow.box(add(cab, 0, 4.59, 0), len - .4, .34, 5.99, 0xff7339)
    b.box(add(cab, 0, 6.01, 0), len * .54, .64, 3.77, 0x817487)
    for (const side of [-1, 1]) {
      b.box(add(cab, side * (len * .5 - .6), 0, 0), .45, 5.3, 5.99, ink)
      b.box(add(cab, side * 1.35, 0, 0), .16, 4.58, 5.99, ink)
    }
    for (let j = -2; j <= 2; j++) {
      b.glow.box(add(cab, j * len / 5.55, 1.86, 0), len * .132, 2.12, 5.95, j ? 0x94ecfa : 0x4977b1)
    }
  }
}

function buildOverdrive(b: Landscape) {
  const glass = new Windows()
  const district = districts.yards
  const halls = [250, 1510]
  for (const d of halls) stationHall(b, d)
  b.section()
  skytrain(b, 128, 88)
  station(b, [47, 0, -112], 89)
  tower(b, glass, [-55, 0, -42], 13, 83, -1, 0, 2, district)

  const trains = [128, 714, 1785]
  const heading = -.3
  const camera = b.course.frame(0)
  const block = 43
  for (let d = 18, i = 0; d < b.end + 235; d += block, i++) {
    for (const side of [-1, 1]) {
      const z = d + side * 7
      let special = z < 202 || z > b.end + 60
      if (side === 1 && d > 750 && d < 1050) special = true
      if (trains.some(s => Math.abs(s - z) < 28) || halls.some(s => Math.abs(s - z) < 52)) special = true
      if (i === 24 && side === -1) {
        suspension(b, z)
        special = true
      }
      for (let layer = special ? 1 : 0; layer <= 3; layer++) {
        const r = layer === 0 ? b.rand(10, 14) : b.rand(12, 18)
        const offset = layer === 0 ? b.rand(0, 7) : 42 * layer + b.rand(1, 8)
        const p = b.shore(side, z + layer * 11, r * 1.46 + 3, offset)
        // Keep the sightline to the station clock open beyond the last gate.
        if (z > b.end - 42) {
          const x = b.course.frame(b.course.length).x
          p[0] = x + side * Math.max(67 + layer * 27, side * (p[0] - x))
        }
        const horizon = -Math.sign(camera.bank) * 20 + heading * (19 - p[2])
        const nearSun = Math.abs(p[0] - horizon) < (19 - p[2]) * .1 + 24
        let height = layer === 0 ? b.rand(34, 90) : b.rand(46, 102) + layer * b.rand(5, 23)
        let style = Math.floor(b.rand(0, 4))
        if (layer === 0 && i % 4 === 0) style = 2
        if (z < 430 && nearSun) {
          height = Math.min(height, camera.y + b.rand(-12, 10))
          if (style === 0) style = 3
        }
        tower(b, glass, p, r, height, side, layer, style, district)
      }
    }
    const here = (s: number) => s >= d && s < d + block
    trains.slice(1).filter(here).forEach(s => skytrain(b, s, 94))
    if (d > 750 && d < 1050) {
      // The service line parallels the platform on a row of tapered pylons.
      const a = b.shore(1, d - block / 2, 24)
      const c = b.shore(1, d + block / 2, 24)
      const at = (x: number, y: number, t: number) => add(mix(a, c, t), x, y, 0)
      b.cone(a, 4.2, 34, 2, ink)
      if (d + block >= 1050) b.cone(c, 4.2, 34, 2, ink)
      b.quad(at(-6, 35, 0), at(6, 35, 0), at(6, 35, 1), at(-6, 35, 1), 0x423e62)
      for (const x of [-5, 5]) {
        b.quad(at(x, 35, 0), at(x, 33, 0), at(x, 33, 1), at(x, 35, 1), 0x593553)
        b.glow.pole(at(x, 35, 0), at(x, 35, 1), .36, 0xff9135)
      }
      if (d > 810 && d < 960) for (const t of [.02, .52]) {
        const v = t + .46
        b.quad(at(-4, 42, t), at(4, 42, t), at(4, 42, v), at(-4, 42, v), 0xb7bac4)
        for (const x of [-4, 4]) {
          b.quad(at(x, 35, t), at(x, 42, t), at(x, 42, v), at(x, 35, v), 0x87333c)
          for (let n = 0; n < 8; n++) {
            const l = t + .012 + n * .055, w = x * 1.04
            b.glow.quad(at(w, 37, l), at(w, 40, l), at(w, 40, l + .04), at(w, 37, l + .04), n % 3 ? 0xffdd97 : 0x6799bc)
          }
        }
        for (const end of [t, v]) b.quad(at(-4, 35, end), at(4, 35, end), at(4, 42, end), at(-4, 42, end), ink)
      }
    }
    if (i % 5 === 4) {
      b.section()
      glass.flush(b.group)
    }
  }
  glass.flush(b.group)
  cityFinale(b, 'terminal')
}

export const overdriveWorld: MapWorld = {
  palette: {
    zenith: 0x3c2562, horizon: 0xff8353, haze: 0xb84e74, light: 0xffae6d,
    deep: 0x180f3f, shoal: 0x433678, accent: 0xff653b, pad: 0x1cfbff,
    dark: true, elevation: .15, azimuth: -.3,
  },
  fogDensity: .0028,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .12 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {},
  graphics: { bloomStrength: 0.28, bloomThreshold: 0.72, bloomRadius: 1.1, sunScatter: 0.22, vignette: 0.16 },
  surfaceFinish: 'city',
  buildScenery: buildOverdrive,
}
