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

// The same region can stretch from an afternoon swim to a night shift.
// Keep pad colours away from the adjacent rail when changing the light.
const weather: Record<string,Partial<Palette>> = {
  breakwater:{zenith:0x146eaf,horizon:0xffddaa,haze:0x94c4d2,deep:0x123968,shoal:0x1eafbb,
    light:0xffeed9,accent:0x137cb9,pad:0xff7432,elevation:.36,azimuth:.44},
  typhoon:{zenith:0x173654,horizon:0xffbc8a,haze:0x7598a5,deep:0x102944,shoal:0x3e8983,
    light:0xffdab1,accent:0xf8a422,pad:0x02afb7,elevation:.14,azimuth:-.12},
  snowline:{deep:0x0a718c,shoal:0x55eed7,haze:0x94c7de,light:0xfff0d7,accent:0x117bad,pad:0xff752f},
  avalanche:{zenith:0x252367,horizon:0xe67892,haze:0x706ca3,deep:0x6578ac,shoal:0xd9eaff,
    light:0xff9a62,accent:0xff4465,pad:0x54faff,dark:true,azimuth:-.33,elevation:.2},
  'black-diamond':{zenith:0x164697,horizon:0xffe6bc,haze:0xa9d2ec,deep:0x095574,
    shoal:0x138483,light:0xffefd9,accent:0xdf302e,pad:0x14bbc4,elevation:.44,azimuth:.25},
  'red-mesa':{deep:0x055b67,shoal:0x32b4ac,haze:0xe6b197,accent:0x148b89},
  'dry-river':{zenith:0x087fbe,horizon:0xffde81,haze:0xffd9a1,deep:0xd07834,shoal:0xffdb81,
    accent:0x124dab,pad:0xff5d30,light:0xffe7be,azimuth:.32,elevation:.24},
  'viper-canyon':{zenith:0x281638,horizon:0xff6027,haze:0x954048,deep:0x291733,shoal:0xe5290e,
    light:0xff6036,dark:true,accent:0xffb335,pad:0x51e9fd,azimuth:-.29,elevation:.2},
  'torii-pass':{zenith:0x344e74,horizon:0xffab5f,haze:0xebba94,deep:0x0b4345,shoal:0x4ca584,
    light:0xffcb8b,accent:0xca4125,pad:0x00b2c2,azimuth:.23,elevation:.12},
  ronin:{zenith:0x141849,horizon:0xe96780,haze:0x965481,deep:0x111337,shoal:0xa23770,
    light:0xffb686,dark:true,accent:0xff8167,pad:0x7affd3,elevation:.26,azimuth:-.18},
  'polar-night':{zenith:0x101f51,horizon:0x33deb5,haze:0x225779,accent:0x51f1cb,pad:0xff9348},
  'ice-shelf':{zenith:0x225dba,horizon:0xffe7dc,haze:0xbce8fa,deep:0x005fad,shoal:0x34faff,
    light:0xe9fbff,dark:false,accent:0x3959ef,pad:0xff5555,elevation:.28,azimuth:.18},
  eventide:{zenith:0x10082d,horizon:0x8538c2,haze:0x443480,deep:0x160f46,shoal:0x513794,
    light:0xdeb7ff,accent:0xe085ff,pad:0x52fce5,elevation:.104,azimuth:.096},
}

export function paletteFor(course: Course) {
  const palette = { ...palettes[course.theme] }
  if (course.theme==='cloud' || course.theme==='grove' || course.theme==='venice' || course.theme==='meadow' || course.theme==='paper') return palette
  // Hold a clear slice of skyline around the sun on each waterfront.
  if (course.theme==='city') {
    if (course.id==='night-shift') return { ...palette, azimuth:.16, elevation:.17,
      haze:0x343376, zenith:0x100b37, horizon:0x5949b3, light:0xa0eaff, accent:0x4ae8ff, pad:0xff528f }
    if (course.id==='overdrive') return { ...palette, azimuth:-.3, elevation:.15,
      haze:0xb84e74, zenith:0x3c2562, horizon:0xff8353, light:0xffae6d, accent:0xff653b }
    return { ...palette, azimuth:-.07, elevation:.155, haze:0x734498 }
  }
  if (weather[course.id]) return { ...palette, ...weather[course.id] }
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
