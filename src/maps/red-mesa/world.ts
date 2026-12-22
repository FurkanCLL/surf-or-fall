import { add, radial, TAU, type Landscape, type P } from '../../world/env/kit'
import { flock, mound } from '../../world/env/island'
import { cactus, mesa, stack, strata, windpump } from '../../world/env/desertParts'
import { destination, ropeCrossing } from '../../world/env/headlands'
import { MedinaAtlas, type MedinaAt } from '../../world/env/medinaAtlas'
import type { MapWorld } from '../../world/types'

const sage = [0x4c7850, 0x628b4c, 0x7a9652]
const redWood = 0x7a3d2a
const darkTimber = 0x4f271b
const canyonGold = 0xf4aa5a
const iron = 0x2a242b

function frameAt(p: P, yaw: number): MedinaAt {
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  return (x, y, z) => add(p, x * cos + z * sin, y, -x * sin + z * cos)
}

// Weathered natural rock arch built with stepped sandstone shoulders, strata
// ledges and sage brush tufts instead of a smooth circular tube.
function naturalRockArch(b: Landscape, p: P, span: number, height: number, yaw: number) {
  b.arch(p, span, height, span * 0.28, span * 0.34, yaw, 0xc75c36, 12)
  const at = frameAt(p, yaw)
  const half = span * 0.5 + span * 0.14
  for (const s of [-1, 1]) {
    const foot = at(s * half, -1.5, 0)
    mound(b, foot, span * 0.38, [
      [1.15, -1, 0x823326, 0.55],
      [0.95, height * 0.32, 0xb84e30, 0.85],
      [0.78, height * 0.62, 0xd86f3e, 0.96],
      [0.62, height * 0.78, 0xf09d55, 1.04],
    ], 10)
    for (let i = 0; i < 6; i++) {
      const a = i * 1.15 + s
      b.rock(at(s * (half + Math.cos(a) * span * 0.18), b.rand(2, height * 0.68), Math.sin(a) * span * 0.16),
        span * b.rand(0.10, 0.18), height * b.rand(0.14, 0.28), span * b.rand(0.10, 0.16), b.pick(strata))
    }
  }
  // Stepped sandstone cap stones & desert sage scrub along the arch crest.
  for (let i = -3; i <= 3; i++) {
    const lx = i * (span * 0.14)
    const archY = height + span * 0.20 - Math.abs(i) * (height * 0.05)
    b.rock(at(lx, archY, 0), span * b.rand(0.12, 0.18), span * b.rand(0.08, 0.14), span * 0.18, b.pick(strata))
    if (i % 2 === 0) {
      b.canopy(at(lx, archY + span * 0.09, 0), span * 0.12, span * 0.08, b.pick(sage), 2, 7)
    }
  }
}

// Stepped cliff-dwelling adobe pueblo tucked right onto a red-rock mesa terrace.
function cliffPueblo(b: Landscape, atlas: MedinaAtlas, p: P, yaw: number, tiers: number) {
  const at = frameAt(p, yaw)
  let topY = 0
  for (let t = 0; t < tiers; t++) {
    const w = 22 - t * 4.2
    const d = 14 - t * 2.1
    const h = 6.2 + (t === 0 ? 1.4 : 0)
    const offsetZ = -t * 1.8
    atlas.building(frameAt(at(0, topY, offsetZ), yaw), w, d, h, (t * 2 + 1) % 8, 14)
    b.bevelBox(at(0, topY + h - 0.15, offsetZ), w + 0.5, 0.55, d + 0.5, 0xead1a9, 0.08, 0.92)
    // Protruding cedar roof viga poles & leaning pueblo ladders.
    for (let vx = -w * 0.4; vx <= w * 0.4; vx += 2.6) {
      b.pole(at(vx, topY + h - 0.5, offsetZ + d * 0.5 - 0.2),
        at(vx, topY + h - 0.5, offsetZ + d * 0.5 + 0.9), 0.12, darkTimber)
    }
    if (t < tiers - 1) {
      const lx = (t % 2 ? 1 : -1) * w * 0.24
      for (const s of [-0.45, 0.45]) {
        b.pole(at(lx + s, topY, offsetZ + d * 0.5 + 1.1),
          at(lx + s, topY + h + 1.6, offsetZ + d * 0.5 + 0.2), 0.10, darkTimber)
      }
      b.glow.rock(at(-lx, topY + 3.2, offsetZ + d * 0.5 + 0.45), 0.32, 0.38, 0.32, 0xffd268)
    }
    topY += h
  }
  atlas.awning(at, 11, 3.8, 7.1, 3.2, 1.1, 8)
}

// Timber mining lookout tower with braced trestle legs, water tank and warm lantern.
function miningTower(b: Landscape, atlas: MedinaAtlas, p: P, yaw: number) {
  const at = frameAt(p, yaw)
  for (const sx of [-4.2, 4.2]) for (const sz of [-4.2, 4.2]) {
    b.pole(at(sx, 0, sz), at(sx * 0.85, 16, sz * 0.85), 0.38, redWood)
    b.pole(at(sx, 0, sz), at(-sx * 0.85, 16, sz * 0.85), 0.22, darkTimber)
  }
  // Wooden platform deck & lookout cabin using MedinaAtlas timber/adobe.
  atlas.block(frameAt(at(0, 15.6, 0), yaw), 12.5, 1.3, 12.5, 10, 1.0)
  atlas.building(frameAt(at(0, 16.9, 0), yaw), 8.5, 7.8, 6.2, 3, 10)
  b.bevelBox(at(0, 23.0, 0), 9.6, 0.65, 8.8, 0x994226, 0.12, 0.92)
  // Staved timber water tank beside the cabin.
  b.cone(at(7.2, 11.2, 0), 3.4, 5.8, 3.4, 0x8f5634, 12)
  b.cone(at(7.2, 17.0, 0), 3.65, 2.2, 0.25, 0x623120, 12)
  for (const sx of [-2.4, 2.4]) for (const sz of [-2.4, 2.4]) {
    b.pole(at(7.2 + sx, 0, sz), at(7.2 + sx, 11.4, sz), 0.3, darkTimber)
  }
  // Warm beacon lantern overhanging the river face.
  b.pole(at(0, 22.8, 4.0), at(0, 22.8, 5.8), 0.12, iron)
  b.glow.rock(at(0, 22.1, 5.8), 0.48, 0.56, 0.48, 0xffd56e)
}

// Timber river trestle bridge pier extending partway off a canyon bank.
function trestleStub(b: Landscape, atlas: MedinaAtlas, p: P, yaw: number) {
  const at = frameAt(p, yaw)
  for (let i = 0; i < 3; i++) {
    const z = i * 9
    for (const sx of [-3.4, 3.4]) {
      b.pole(at(sx, -1.5, z), at(sx * 0.72, 11.5, z), 0.36, redWood)
      b.pole(at(sx, 0, z), at(-sx * 0.72, 11.5, z), 0.20, darkTimber)
    }
    atlas.block(frameAt(at(0, 11.2, z), yaw), 8.2, 1.1, 9.5, 10, 1.0)
  }
}

function riverRocksAndScrub(b: Landscape, p: P, r: number) {
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + p[0] * 0.1
    const q = radial(p, r * b.rand(0.88, 1.14), b.rand(-0.3, 0.8), a)
    const s = b.rand(2.6, 5.4)
    b.rock(q, s, s * b.rand(0.45, 0.85), s * b.rand(0.75, 1.15), b.pick(strata))
    if (i % 2 === 0) b.canopy(add(q, 0, s * 0.45, 0), s * 0.58, s * 0.42, b.pick(sage), 2, 7)
  }
}

function buildRedMesa(b: Landscape) {
  const atlas = new MedinaAtlas()
  const side = -1
  ropeCrossing(b, 508)

  // Opening canyon vista: sculpted sandstone rock arch, windpump, cacti & pueblo.
  const intro = mesa(b, b.shore(side, 102, 47), 47, 33)
  naturalRockArch(b, intro, 38, 34, side * 0.52)
  windpump(b, b.shore(1, 153, 23), 53)
  const rightCliff = mesa(b, b.shore(-side, 33, 22), 22, 43)
  cactus(b, rightCliff, 17, -side * 0.52)
  riverRocksAndScrub(b, b.shore(side, 102, 47), 47)
  flock(b, add(intro, 0, 52, 4), 7)

  // Full canyon amphitheater walls closing all bare water/horizon gaps.
  for (let d = 13, i = 0; d < b.end + 20; d += 80, i++) {
    for (const sign of [-1, 1]) {
      const back = b.shore(sign, d + 44, 66, b.rand(32, 92))
      const h = b.rand(54, 118)
      const crown = mesa(b, back, b.rand(64, 74), h)
      if (i === 0 || i === 5 || i === 10) {
        for (const x of [-1, 1]) {
          const base = add(crown, x * 16, 0, x * 8)
          const spike = b.rand(24, 54)
          mound(b, base, 16, [
            [1, -1, 0, 0.7], [0.62, spike * 0.4, 0xd86a32, 1],
            [0.50, spike * 0.88, 0xab462a, 0.64],
            [0.64, spike * 0.92, 0x99432b, 0.70], [0.58, spike, canyonGold, 1.1],
          ], 9)
        }
      }
      if (!i || (i === 1 && sign === side)) continue

      const r = b.rand(28, 44)
      const close = b.shore(sign, d + sign * 20, r, b.rand(2, 10))
      const ledge = mesa(b, close, r, b.rand(14, 48))
      riverRocksAndScrub(b, close, r)

      if (i === 3 && sign === side) {
        cliffPueblo(b, atlas, ledge, side * -0.5, 3)
      } else if (i === 6 && sign === side) {
        stack(b, ledge, 0.86)
      } else if (i === 8 && sign === -side) {
        // Upgraded mining lookout outpost replacing old blocky boxes.
        miningTower(b, atlas, ledge, sign * -0.4)
        flock(b, add(ledge, -sign * 18, 44, 0), 5)
      } else if (i === 11 && sign === side) {
        cliffPueblo(b, atlas, ledge, side * -0.6, 2)
      } else if (i === 4 && sign === -side) {
        trestleStub(b, atlas, add(b.shore(sign, d + 12, 12, 12), 0, 0, 0), sign * -1.45)
      } else if (i % 3 === 1) {
        naturalRockArch(b, b.shore(sign, d + 34, 24, 34), 28, 28, sign * 0.42)
      } else if (i % 3 === 2) {
        cactus(b, ledge, b.rand(9, 16), b.rand(0, TAU))
        b.canopy(add(ledge, 6, 0.2, -5), b.rand(3.2, 5.2), b.rand(2.0, 3.4), b.pick(sage), 2, 7)
      }
    }
    if (i % 4 === 3) {
      atlas.flush(b, 'Canyon pueblo facades')
      b.section()
    }
  }

  // Framed river-canyon natural rock arch finale backed by layered red mesas.
  const end = destination(b)
  for (const s of [-1, 1]) {
    const p = mesa(b, end(s * 92, 0, 118), 66, s > 0 ? 78 : 54)
    stack(b, p, s > 0 ? 1.32 : 0.82)
    cliffPueblo(b, atlas, add(p, -s * 12, 0, 16), s * -0.5, 2)
  }
  naturalRockArch(b, end(0, 0, 152), 78, 62, 0.06)
  for (let j = -3; j <= 3; j++) {
    mesa(b, end(j * 62, 0, 255), 58, b.rand(64, 128))
  }
  atlas.flush(b, 'Canyon finale pueblos')
  b.section()
}

export const redMesaWorld: MapWorld = {
  palette: {
    zenith: 0x2899b3, horizon: 0xffcb96, haze: 0xe6b197, light: 0xffd69f,
    deep: 0x055b67, shoal: 0x32b4ac, accent: 0x148b89, pad: 0xff6220,
    dark: false, elevation: .26, azimuth: -.5,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {
    portrait: { position: [-14, 20, 40], yaw: -.122 },
  },
  graphics: { bloomStrength: 0.18, sunScatter: 0.36, wrapDiffuse: 0.45, warmShadow: 0.26 },
  surfaceFinish: 'desert',
  buildScenery: buildRedMesa,
}
