import type { Texture } from 'three'
import type { Course } from '../game/types'
import { Landscape } from './landmarks/kit'
import { coast } from './landmarks/coast'
import { alpine } from './landmarks/alpine'
import { city } from './landmarks/city'
import { desert } from './landmarks/desert'
import { sakura } from './landmarks/sakura'
import { aurora } from './landmarks/aurora'
import { cloud } from './landmarks/cloud'
import { grove } from './landmarks/grove'
import { venice } from './landmarks/venice'
import { meadow } from './landmarks/meadow'
import { paper } from './landmarks/paper'

// Every section uses the live course's clearance envelope and seed.
export function makeScenery(course: Course, grain?: Texture) {
  const b = new Landscape(course,grain)
  const build = { coast, alpine, city, desert, sakura, aurora, cloud, grove, venice, meadow, paper }[course.theme]
  build(b)
  b.section()
  return b.group
}
