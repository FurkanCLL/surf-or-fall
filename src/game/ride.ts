import type { Controls, Course, Frame, Rider } from './types'

// Keep the clock and the integrator in step regardless of the display refresh rate.
export const STEP = 1 / 120

const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
const floorAt = (frame: Frame, offset: number) => frame.y + frame.bank * offset

export class Ride implements Rider {
  s = 0
  offset = 0
  speed = 23
  peak = this.speed
  lateral = 0
  height: number
  elapsed = 0
  boosts = 0
  checkpoint = 0
  grounded = false
  finished = false
  readonly course: Course

  private vertical = 9
  private jumpBuffer = 0
  private gapIndex = 0
  private padIndex = 0
  private arcHeight = 0
  private readonly cruise: number

  constructor(course: Course) {
    this.course = course
    // The start action is the first jump. The initial impulse carries the rider
    // onto the face, so no additional input or countdown is necessary.
    this.height = course.frame(0).y
    this.cruise = { Easy: 30, Medium: 34, Hard: 38 }[course.grade]
  }

  step(input: Controls) {
    if (this.finished) return
    const here = this.course.frame(this.s)
    const fraction = this.offset / here.width
    const turn = clamp(input.turn, -1, 1)
    const pump = clamp(input.pump, -1, 1)

    // Positive offsets shorten a right bend. Blend only part of that advantage
    // into the clock so a beginner near the outside still carries good speed.
    const ahead = this.course.frame(this.s + 1)
    const bend = ahead.heading - here.heading
    const line = 1 + clamp(bend * this.offset * .72, -.14, .14)
    const travel = this.speed * line
    const dt = Math.min(STEP, (this.course.length - this.s) / travel)
    const nextS = Math.min(this.course.length, this.s + travel * dt)
    const next = this.course.frame(nextS)
    const ground = floorAt(here, this.offset)

    // A buffered tap just before touchdown still jumps. Taking off at the lip
    // earns a little more distance and speed than the automatic transfer.
    this.jumpBuffer = input.jump ? .12 : Math.max(0, this.jumpBuffer - dt)
    const gap = this.course.gaps[this.gapIndex]
    if (this.grounded && this.jumpBuffer > 0) {
      const lip = gap && gap.start >= this.s && gap.start - this.s < 11
      // On a steep climb the surface can rise faster than the jump impulse.
      // Keep at least a little separation so the button always takes effect.
      this.vertical = Math.max(this.vertical + 5, clamp(this.vertical, -5, 6) + (lip ? 13 : 10.5))
      if (lip) this.speed += 3.5
      this.jumpBuffer = 0
      this.grounded = false
    }

    // Grounded riders slide toward the low side. Dive and lift change where
    // they ride that face; steering still takes priority over both assists.
    const low = -here.bank * (this.grounded ? 1 : .22)
    const target = (.95 * turn + low * (.21 + .62 * pump)) * here.width
    const edge = Math.max(0, Math.abs(fraction) - .73)
    const pull = (target - this.offset) * (this.grounded ? 5.8 : 3.3)
    const buffer = 76 * edge * this.offset
    const damping = (this.grounded ? 3.45 : 2.45) + edge * 20
    this.lateral = clamp(this.lateral + (pull - buffer - this.lateral * damping) * dt, -16, 16)
    const limit = next.width - .7
    this.offset = clamp(this.offset + this.lateral * dt, -limit, limit)
    if (Math.abs(this.offset) === limit && this.offset * this.lateral > 0) this.lateral = 0

    // Convert drops into forward speed, including the drop from carving down
    // a bank. A well-timed dive adds more energy than simply holding forward.
    const floor = floorAt(next, this.offset)
    const descent = (ground - floor) / dt
    const slope = clamp(descent / travel, -.75, .75)
    const compression = Math.max(0, slope * pump)
    const gravity = this.grounded ? 15 * slope + 7 * compression + .35 * pump : 0
    const drag = (this.cruise - this.speed) * (this.speed < this.cruise ? .9 : .27)
    this.speed += (gravity + drag) * dt

    // Free jumps are ballistic in world space. A low arc over missing sections
    // catches a short jump, but leaves higher jumps and air steering intact.
    if (gap && this.s < gap.start && nextS >= gap.start) {
      const flight = (gap.end + 8 - gap.start) / travel
      this.arcHeight = clamp(flight * 3.2, 1.8, 5.5)
      this.grounded = false
    }
    if (this.grounded) {
      this.height = floor
      this.vertical = -descent
    } else {
      this.vertical -= (24 + 6 * pump) * dt
      // On a steep drop a world-space jump can sail above a checkpoint.
      // Ease into a ceiling relative to the moving face and cushion touchdown.
      const clearance = this.height - ground
      const liftLimit = Math.min(16, 3 * (9.5 - clearance))
      const sinkLimit = Math.min(18, 7 + 4 * clearance)
      this.vertical = clamp(this.vertical + descent, -sinkLimit, liftLimit) - descent
      this.height += this.vertical * dt
      if (gap && nextS >= gap.start && nextS < gap.end + 8) {
        const span = gap.end + 8 - gap.start
        const progress = (nextS - gap.start) / span
        const assist = floor + 4 * this.arcHeight * progress * (1 - progress)
        if (this.height < assist) {
          this.height = assist
          this.vertical = -descent + 4 * this.arcHeight * (1 - 2 * progress) * travel / span
        }
      } else if (this.height <= floor) {
        this.height = floor
        this.vertical = -descent
        this.grounded = true
      }
    }
    if (gap && nextS >= gap.end + 8) this.gapIndex++

    // Contact anywhere on the painted area counts once, including late landings.
    const pad = this.course.boosts[this.padIndex]
    if (pad && nextS >= pad.s - 4) {
      if (nextS > pad.s + 4) {
        this.padIndex++
      } else if (this.grounded && Math.abs(this.offset - pad.side * next.width) <= 2.2) {
        this.boosts++
        this.padIndex++
        this.speed += 9
      }
    }

    this.s = nextS
    this.speed = clamp(this.speed, 21, 55)
    this.peak = Math.max(this.peak, this.speed)
    this.elapsed += dt
    if (nextS >= this.course.checkpoints[this.checkpoint]) this.checkpoint++
    this.finished = nextS === this.course.length
  }
}
