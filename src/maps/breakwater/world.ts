import { add, type Landscape } from '../../world/env/kit'
import { flock } from '../../world/env/island'
import { port, signalTower } from '../../world/env/port'
import { red, yacht } from '../../world/env/coastalParts'
import type { MapWorld } from '../../world/types'

function buildBreakwater(b: Landscape) {
  port(b)
  signalTower(b, b.shore(1, 84, 12, 8))
  for (let i = 0; i < 5; i++) {
    const d = 85 + 258 * i
    yacht(b, b.shore(i % 2 ? 1 : -1, d, 12), b.rand(.81, 1.46), i * .45, red)
    flock(b, add(b.shore(1, d, 27), 0, 46, -7), 8)
  }
}

export const breakwaterWorld: MapWorld = {
  palette: {
    zenith: 0x146eaf, horizon: 0xffddaa, haze: 0x94c4d2, light: 0xffeed9,
    deep: 0x123968, shoal: 0x1eafbb, accent: 0x137cb9, pad: 0xff7432,
    dark: false, elevation: .36, azimuth: .44,
  },
  fogDensity: .0034,
  shadowOffset: [-197, 248, -126],
  sky: { peak: .236 },
  water: { reflections: true },
  track: { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 },
  particles: { kind: 'wind', tint: 0xffffff },
  camera: {
    portrait: { position: [15, 19, 29], yaw: .26 },
  },
  surfaceFinish: 'coast',
  buildScenery: buildBreakwater,
}
