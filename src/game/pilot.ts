import type { Ride } from './ride'
import type { Controls } from './types'

// The spectator uses exactly the controls available to a player. Aim ahead
// of the next boost and countersteer early enough to settle onto the pad.
export function pilot(rider: Ride): Controls {
  const { course, s, offset, lateral, speed } = rider
  const pad = course.boosts.find(b => b.s + 2 >= s)
  const here = course.frame(s)
  const ahead = course.frame(s + speed*.65)
  const bend = Math.tanh((ahead.heading-here.heading)*2)
  const far = !pad || pad.s-s > speed*2.5
  const target = far ? bend*.43 : pad.side
  const error = target*here.width - offset
  const pump = far ? Math.tanh((here.y-ahead.y)*.45) : 0
  const turn = Math.tanh(error*.73 - lateral*.21 + target*.60 + here.bank*(.22+.6*pump))
  const jump = rider.grounded && rider.toLip <= .245 || rider.needsRescue
  return { turn, pump, jump }
}
