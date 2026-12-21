import { courses } from './courses'
import type { Course } from './types'

// Clean jumps earn bronze. A committed dive reaches silver, while gold
// asks for lateral steering and several clean boost contacts.
// Temporary fallback until per-map definitions supply medals directly.
const legacyTargets: Record<string, [silver: number, gold: number]> = {
  'sunset-bay': [34, 30],
  snowline: [36, 31],
  'red-mesa': [40, 35],
  skyline: [35, 28],
  bloom: [42, 36],
  'polar-night': [41, 35],
  breakwater: [40, 34],
  avalanche: [42, 35],
  'dry-river': [44, 36],
  'night-shift': [46, 38],
  'torii-pass': [47, 38],
  'ice-shelf': [50, 41],
  typhoon: [49, 42],
  'black-diamond': [51, 43],
  'viper-canyon': [56, 47],
  overdrive: [56, 47],
  ronin: [58, 50],
  eventide: [66, 56],
  cloudspire: [114, 97],
  moonveil: [115, 97],
  venice: [72, 61],
  'golden-fields': [76, 65],
  'paper-world': [74, 62],
}

export function medal(idOrCourse: string | Course, elapsed: number) {
  const target = typeof idOrCourse === 'string'
    ? (courses.find(c => c.id === idOrCourse)?.medals ?? legacyTargets[idOrCourse])
    : (idOrCourse.medals ?? legacyTargets[idOrCourse.id])
  const [silver, gold] = target
  // Use the time on the results screen, rounded to the same millisecond.
  const time = Math.round(elapsed * 1000) / 1000
  if (time <= gold) return { rank: 'Gold' }
  if (time <= silver) return { rank: 'Silver', next: 'Gold', target: gold }
  return { rank: 'Bronze', next: 'Silver', target: silver }
}
