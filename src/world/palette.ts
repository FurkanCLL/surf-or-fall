import type { Course } from '../game/types'
import { getMapWorld } from '../maps/worlds'
export type { Palette } from './types'

export function paletteFor(course: Course) {
  return { ...getMapWorld(course.id).palette }
}
