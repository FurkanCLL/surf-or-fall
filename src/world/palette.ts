import type { Course, Theme } from '../game/types'

export type Palette = {
  zenith: number
  horizon: number
  haze: number
  light: number
  deep: number
  shoal: number
  accent: number
  pad: number
  dark: boolean
  elevation: number
  azimuth: number
}

// Each region has its own atmospheric and material colours. These are sRGB swatches.
const palettes: Record<Theme, Palette> = {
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

export function paletteFor(course: Course) {
  const palette = { ...palettes[course.theme] }
  // Alternate sun angles keep later routes in each region distinct.
  if (course.grade === 'Medium') {
    palette.azimuth *= -1
    palette.elevation *= .6
  } else if (course.grade === 'Hard') {
    palette.elevation *= 1.4
    palette.azimuth += .18
  }
  return palette
}
