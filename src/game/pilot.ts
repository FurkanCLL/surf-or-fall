import type { Ride } from './ride'
import type { Controls } from './types'
import { incline } from './types'

// The spectator uses exactly the controls available to a player. Aim ahead
// of the next boost and countersteer early enough to settle onto the pad.
export function pilot(rider: Ride): Controls {
  const { course, s, offset, lateral, speed } = rider
  const pad = course.boosts.find(b => b.s + b.length/2 - 2 >= s)
  const here = course.frame(s)
  const ahead = course.frame(s + speed*.65)
  const bend = Math.tanh((ahead.heading-here.heading)*2)
  const far = !pad || pad.s-s > speed*2.5
  const target = far ? bend*.43 : pad.side
  const error = target*here.width - offset
  const pump = far ? Math.tanh((here.y-ahead.y)*.45) : 0
  const turn = Math.tanh(error*.73 - lateral*.21 + target*.60 + incline(here,offset)*(.22+.6*pump))
  // Kick again after the apex, leaving enough runway to line up the
  // next boost. Press the same jump control that Play uses.
  const gap = rider.gap
  const jump = rider.grounded && rider.toLip <= .245 ||
    rider.canDouble && gap?.double && s >= gap.start + (gap.end-gap.start)*.39
  return { turn, pump, jump }
}
