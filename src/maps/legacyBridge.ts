import type { Theme } from '../game/types'
import type { MapWorld, Palette, ParticleConfig, PreviewCameraConfig, PreviewCameraShot, TrackStyleConfig } from '../world/types'
import type { Landscape } from '../world/env/kit'
import { coast } from '../world/landmarks/coast'
import { alpine } from '../world/landmarks/alpine'
import { city } from '../world/landmarks/city'
import { desert } from '../world/landmarks/desert'
import { sakura } from '../world/landmarks/sakura'
import { aurora } from '../world/landmarks/aurora'
import { cloud } from '../world/landmarks/cloud'
import { grove } from '../world/landmarks/grove'
import { venice } from '../world/landmarks/venice'
import { meadow } from '../world/landmarks/meadow'
import { paper } from '../world/landmarks/paper'

// Temporary bridge providing 0.8.1 MapWorld definitions for unmigrated courses.
// Removed once all maps are migrated into self-contained modules under src/maps/.

const basePalettes: Record<string, Palette> = {
  venice: {
    zenith: 0x318acc, horizon: 0xffd69f, haze: 0xffddbe, light: 0xffebcc,
    deep: 0x006780, shoal: 0x48dfc3, accent: 0x079d97, pad: 0xff592c,
    dark: false, elevation: .25, azimuth: -.13,
  },
  meadow: {
    zenith: 0x2679c7, horizon: 0xffe2a4, haze: 0xfbe5be, light: 0xfff0c8,
    deep: 0x0b5c78, shoal: 0x3ec4ba, accent: 0x1a7f56, pad: 0xff5226,
    dark: false, elevation: .23, azimuth: -.20,
  },
  paper: {
    zenith: 0x3580c2, horizon: 0xfaebd0, haze: 0xf0e4d0, light: 0xfff3d6,
    deep: 0x245a8c, shoal: 0xbce0eb, accent: 0xde422f, pad: 0x00b4aa,
    dark: false, elevation: .33, azimuth: .34,
  },
  cloud: {
    zenith: 0x317bdb, horizon: 0xffdfb0, haze: 0xdeedff, light: 0xffebc5,
    deep: 0x929bd5, shoal: 0xfffdec, accent: 0x0da7b7, pad: 0xff8c25,
    dark: false, elevation: .18, azimuth: -.16,
  },
  grove: {
    zenith: 0x170e44, horizon: 0x809de2, haze: 0x364b89, light: 0x97e2ff,
    deep: 0x100c3d, shoal: 0x159fa5, accent: 0x7dffcf, pad: 0xffaa43,
    dark: true, elevation: .18, azimuth: .06,
  },
  coast: {
    zenith: 0x1571cc, horizon: 0xffb875, haze: 0xb5d0e0, light: 0xffd697,
    deep: 0x026d9b, shoal: 0x24e6d0, accent: 0xff5925, pad: 0x00c5e0,
    dark: false, elevation: .149, azimuth: .07,
  },
  alpine: {
    zenith: 0x4267bd, horizon: 0xfff6ec, haze: 0xd1e4ff, light: 0xffedce,
    deep: 0x1b6381, shoal: 0x72d2d7, accent: 0xff362f, pad: 0x00b2ea,
    dark: false, elevation: .35, azimuth: .54,
  },
  desert: {
    zenith: 0x2899b3, horizon: 0xffcb96, haze: 0xffc49d, light: 0xffd69f,
    deep: 0xb75c43, shoal: 0xffbd70, accent: 0x008f9d, pad: 0xff6220,
    dark: false, elevation: .26, azimuth: -.5,
  },
  city: {
    zenith: 0x171744, horizon: 0xff82ac, haze: 0x8957a7, light: 0xff9acd,
    deep: 0x180f3f, shoal: 0x433678, accent: 0xff4398, pad: 0x1cfbff,
    dark: true, elevation: .16, azimuth: .21,
  },
  sakura: {
    zenith: 0x746bd0, horizon: 0xffbf94, haze: 0xffbfcc, light: 0xffceac,
    deep: 0x5b4478, shoal: 0xf3919b, accent: 0xd73d5d, pad: 0xffbd31,
    dark: false, elevation: .17, azimuth: -.28,
  },
  aurora: {
    zenith: 0x090d30, horizon: 0x90dce6, haze: 0x326690, light: 0xacebff,
    deep: 0x082247, shoal: 0x1d7b91, accent: 0x48ffd3, pad: 0xff4ebb,
    dark: true, elevation: .28, azimuth: -.54,
  },
}

const weatherOverrides: Record<string, Partial<Palette>> = {
  breakwater: {
    zenith: 0x146eaf, horizon: 0xffddaa, haze: 0x94c4d2, deep: 0x123968, shoal: 0x1eafbb,
    light: 0xffeed9, accent: 0x137cb9, pad: 0xff7432, elevation: .36, azimuth: .44,
  },
  typhoon: {
    zenith: 0x173654, horizon: 0xffbc8a, haze: 0x7598a5, deep: 0x102944, shoal: 0x3e8983,
    light: 0xffdab1, accent: 0xf8a422, pad: 0x02afb7, elevation: .14, azimuth: -.12,
  },
  snowline: {
    deep: 0x0a718c, shoal: 0x55eed7, haze: 0x94c7de, light: 0xfff0d7, accent: 0x117bad, pad: 0xff752f,
  },
  avalanche: {
    zenith: 0x252367, horizon: 0xe67892, haze: 0x706ca3, deep: 0x6578ac, shoal: 0xd9eaff,
    light: 0xff9a62, accent: 0xff4465, pad: 0x54faff, dark: true, azimuth: -.33, elevation: .2,
  },
  'black-diamond': {
    zenith: 0x164697, horizon: 0xffe6bc, haze: 0xa9d2ec, deep: 0x095574,
    shoal: 0x138483, light: 0xffefd9, accent: 0xdf302e, pad: 0x14bbc4, elevation: .44, azimuth: .25,
  },
  'red-mesa': { deep: 0x055b67, shoal: 0x32b4ac, haze: 0xe6b197, accent: 0x148b89 },
  'dry-river': {
    zenith: 0x087fbe, horizon: 0xffde81, haze: 0xffd9a1, deep: 0xd07834, shoal: 0xffdb81,
    accent: 0x124dab, pad: 0xff5d30, light: 0xffe7be, azimuth: .32, elevation: .24,
  },
  'viper-canyon': {
    zenith: 0x281638, horizon: 0xff6027, haze: 0x954048, deep: 0x291733, shoal: 0xe5290e,
    light: 0xff6036, dark: true, accent: 0xffb335, pad: 0x51e9fd, azimuth: -.29, elevation: .2,
  },
  'torii-pass': {
    zenith: 0x344e74, horizon: 0xffab5f, haze: 0xebba94, deep: 0x0b4345, shoal: 0x4ca584,
    light: 0xffcb8b, accent: 0xca4125, pad: 0x00b2c2, azimuth: .23, elevation: .12,
  },
  ronin: {
    zenith: 0x141849, horizon: 0xe96780, haze: 0x965481, deep: 0x111337, shoal: 0xa23770,
    light: 0xffb686, dark: true, accent: 0xff8167, pad: 0x7affd3, elevation: .26, azimuth: -.18,
  },
  'polar-night': {
    zenith: 0x101f51, horizon: 0x33deb5, haze: 0x225779, accent: 0x51f1cb, pad: 0xff9348,
  },
  'ice-shelf': {
    zenith: 0x225dba, horizon: 0xffe7dc, haze: 0xbce8fa, deep: 0x005fad, shoal: 0x34faff,
    light: 0xe9fbff, dark: false, accent: 0x3959ef, pad: 0xff5555, elevation: .28, azimuth: .18,
  },
  eventide: {
    zenith: 0x10082d, horizon: 0x8538c2, haze: 0x443480, deep: 0x160f46, shoal: 0x513794,
    light: 0xdeb7ff, accent: 0xe085ff, pad: 0x52fce5, elevation: .104, azimuth: .096,
  },
  skyline: { azimuth: -.07, elevation: .155, haze: 0x734498 },
  'night-shift': {
    azimuth: .16, elevation: .17, haze: 0x343376, zenith: 0x100b37,
    horizon: 0x5949b3, light: 0xa0eaff, accent: 0x4ae8ff, pad: 0xff528f,
  },
  overdrive: {
    azimuth: -.3, elevation: .15, haze: 0xb84e74, zenith: 0x3c2562,
    horizon: 0xff8353, light: 0xffae6d, accent: 0xff653b,
  },
}

const portraitShots: Record<string, PreviewCameraShot> = {
  'sunset-bay': { position: [-16, 22, 32], yaw: -.53 },
  breakwater: { position: [15, 19, 29], yaw: .26 },
  typhoon: { position: [-12, 18, 42], yaw: -.57 },
  snowline: { position: [21, 20, 37], yaw: .38 },
  avalanche: { position: [-20, 20, 37], yaw: -.29 },
  'red-mesa': { position: [-14, 20, 40], yaw: -.122 },
  'dry-river': { position: [26, 19, 38], yaw: .22 },
  bloom: { position: [-16, 16, 35], yaw: -.17 },
  'torii-pass': { position: [24, 15, 37], yaw: .64 },
  'polar-night': { position: [17, 15, 42], yaw: .265 },
  eventide: { position: [11, 15, 39], yaw: .047 },
  'night-shift': { position: [-15, 18, 28], yaw: -.48 },
  'golden-fields': { position: [-14, 19, 35], yaw: -.14 },
  'paper-world': { position: [15, 17, 36], yaw: .22 },
}

const builders: Record<string, (b: Landscape) => void> = {
  coast, alpine, city, desert, sakura, aurora, cloud, grove, venice, meadow, paper,
}

const courseThemes: Record<string, Theme> = {
  'sunset-bay': 'coast',
  snowline: 'alpine',
  'red-mesa': 'desert',
  skyline: 'city',
  bloom: 'sakura',
  'polar-night': 'aurora',
  breakwater: 'coast',
  avalanche: 'alpine',
  'dry-river': 'desert',
  'night-shift': 'city',
  'torii-pass': 'sakura',
  'ice-shelf': 'aurora',
  cloudspire: 'cloud',
  'golden-fields': 'meadow',
  typhoon: 'coast',
  'black-diamond': 'alpine',
  'viper-canyon': 'desert',
  overdrive: 'city',
  ronin: 'sakura',
  eventide: 'aurora',
  moonveil: 'grove',
  venice: 'venice',
  'paper-world': 'paper',
}

const noReflect = new Set(['dry-river', 'viper-canyon', 'avalanche', 'cloudspire', 'paper-world'])
const noFinish = new Set(['venice', 'cloud', 'grove'])

function buildLegacyWorld(id: string): MapWorld | undefined {
  const theme = courseThemes[id]
  if (!theme) return undefined
  const base = basePalettes[theme]
  if (!base) return undefined
  const palette: Palette = { ...base, ...weatherOverrides[id] }

  const fogDensity = theme === 'venice' ? .00455
    : theme === 'meadow' ? .0027
      : theme === 'paper' ? .0024
        : theme === 'city' ? .0028
          : theme === 'cloud' ? .0026
            : palette.dark ? .0038 : .0034

  const shadowOffset: [number, number, number] = theme === 'venice'
    ? [-164, 228, 124]
    : [-197, 248, -126]

  const track: TrackStyleConfig = theme === 'venice'
    ? { deckStyle: 'canal', divisions: 20, railColor: 0x16645d, ribColor: 0xb77a43, gateColor: 0x925332 }
    : theme === 'meadow'
      ? { deckStyle: 'meadow', divisions: 20, railColor: 0x5c3c24, ribColor: 0xc98c38, gateColor: 0x6a4326 }
      : theme === 'paper'
        ? { deckStyle: 'paper', divisions: 20, railColor: 0x264b75, ribColor: 0xd9c7a6, gateColor: 0x29466e }
        : { deckStyle: 'standard', divisions: 10, railColor: 0x263954, ribColor: 0x546176, gateColor: 0x233349 }

  let particles: ParticleConfig
  if (theme === 'alpine' || theme === 'aurora') {
    particles = { kind: 'snow', tint: 0xffffff, count: 900 }
  } else if (theme === 'sakura') {
    particles = { kind: 'petals', tint: id === 'torii-pass' ? 0xff9a42 : 0xffb5cc, count: 620 }
  } else if (theme === 'grove') {
    particles = { kind: 'fireflies', tint: 0xffffff, count: 620 }
  } else if (id === 'viper-canyon') {
    particles = { kind: 'embers', tint: 0xffffff, count: 620 }
  } else if (theme === 'meadow') {
    particles = { kind: 'seeds', tint: 0xfff5c4, count: 165 }
  } else if (theme === 'paper') {
    particles = { kind: 'scraps', tint: 0xffffff, count: 165 }
  } else {
    particles = { kind: 'wind', tint: 0xffffff }
  }

  const camera: PreviewCameraConfig = {}
  if (theme === 'venice') {
    camera.landscape = { position: [-10, 41, 20], pitch: -.19, yaw: -.214, narrowX: 8, narrowYaw: 0, mirrorByBank: false, absoluteY: true }
  } else if (theme === 'meadow') {
    camera.landscape = { position: [-16, 15, 21], pitch: -.20, yaw: -.24, narrowX: 9, narrowYaw: -.34, mirrorByBank: false, absoluteY: false }
  } else if (theme === 'paper') {
    camera.landscape = { position: [17, 14, 22], pitch: -.19, yaw: .24, narrowX: -9, narrowYaw: .34, mirrorByBank: false, absoluteY: false }
  }
  if (portraitShots[id]) camera.portrait = portraitShots[id]
  if (id === 'eventide') camera.portraitPitchOffset = .124

  const build = builders[theme]
  const buildScenery = id === 'cloudspire'
    ? (b: Landscape) => {
        build(b)
        b.group.traverse(obj => {
          if (obj.userData.swim) {
            b.animate({
              update: obj.userData.swim,
              stationRange: [1580, 2320],
              requiresMotion: true,
              requiresRider: true,
            })
          }
        })
      }
    : build

  return {
    palette,
    fogDensity,
    shadowOffset,
    sky: {
      peak: theme === 'alpine' ? .42 : (theme === 'city' || theme === 'venice') ? .12 : .236,
      polar: theme === 'aurora',
      planet: id === 'eventide',
      storm: id === 'typhoon',
      forest: theme === 'grove',
      metro: id === 'skyline',
      neonMoon: id === 'night-shift',
      paper: theme === 'paper',
    },
    water: {
      reflections: !noReflect.has(id),
      dry: id === 'dry-river',
      lava: id === 'viper-canyon',
      snow: id === 'avalanche',
      rough: id === 'typhoon',
      clouds: theme === 'cloud',
      paper: theme === 'paper',
    },
    track,
    particles,
    camera,
    surfaceFinish: id === 'viper-canyon' ? 'volcanic' : noFinish.has(theme) ? null : theme,
    buildScenery,
  }
}

const cache = new Map<string, MapWorld>()

export function legacyWorld(id: string): MapWorld | undefined {
  let world = cache.get(id)
  if (world) return world
  world = buildLegacyWorld(id)
  if (world) cache.set(id, world)
  return world
}
