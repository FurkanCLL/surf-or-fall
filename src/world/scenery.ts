import type { Texture } from 'three'
import type { Course } from '../game/types'
import { getMapWorld } from '../maps/worlds'
import { Landscape } from './env/kit'
import type { MapWorld } from './types'

// Every section uses the live course's clearance envelope and seed.
export function makeScenery(course: Course, grain?: Texture, world?: MapWorld) {
  const activeWorld = world ?? getMapWorld(course.id)
  const b = new Landscape(
    course,
    grain,
    activeWorld.surfaceFinish === undefined ? null : activeWorld.surfaceFinish,
    { palette: activeWorld.palette, graphics: activeWorld.graphics },
  )
  activeWorld.buildScenery(b)
  b.section()
  b.group.userData.animations = b.animations
  b.group.userData.disposers = b.disposers
  return b.group
}
