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
  venice: {
    zenith: 0x318acc, horizon: 0xffd69f, haze: 0xffddbe, light: 0xffebcc,
    deep: 0x006780, shoal: 0x48dfc3, accent: 0x079d97, pad: 0xff592c,
    dark:false, elevation:.25, azimuth:-.13,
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

export function paletteFor(course: Course) {
  const palette = { ...palettes[course.theme] }
  if (course.theme==='cloud' || course.theme==='grove' || course.theme==='venice') return palette
  // Hold a clear slice of skyline around the sun on each waterfront.
  if (course.theme==='city') {
    if (course.id==='night-shift') return { ...palette, azimuth:.16, elevation:.17,
      haze:0x343376, zenith:0x100b37, horizon:0x5949b3, light:0xa0eaff, accent:0x4ae8ff, pad:0xff528f }
    if (course.id==='overdrive') return { ...palette, azimuth:-.3, elevation:.15,
      haze:0xb84e74, zenith:0x3c2562, horizon:0xff8353, light:0xffae6d, accent:0xff653b }
    return { ...palette, azimuth:-.07, elevation:.155, haze:0x734498 }
  }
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
