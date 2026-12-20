import type { Controls, Course, Rider } from './types'
import { elevation, incline } from './types'

export const STEP = 1 / 120
export const MAX_SPEED = 63
export type Mode = 'play' | 'view'
const GRAVITY = 26
const GRACE = .17
// The long transfers use a common spatial arc. At the reference speed a
// single takeoff travels ~53 m. Boosting shortens the time to react, but
// even launching at the end of the grace period cannot clear a 70 m gap.
const TRANSFER_SPEED = 44
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))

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
  falls = 0
  falling = 0
  jumps = 0
  doubleJumps = 0
  perfects = 0
  readonly course: Course
  readonly mode: Mode

  // Integrate flight relative to the bank beneath the rider. The same jump
  // should still work when the landing ramp climbs or switches sides.
  private lift = 0
  private vertical = 9
  private gravity = GRAVITY
  private grace = 0
  private airJump = true
  private gapIndex = 0
  private padIndex = 0
  private readonly cruise: number
  private longFlight = false
  private onPad = false

  constructor(course: Course, mode: Mode = 'play') {
    this.course = course
    this.mode = mode
    this.height = course.frame(0).y
    this.cruise = { Easy: 30, Medium: 34, Hard: 38 }[course.grade]
  }

  get gap() { return this.course.gaps[this.gapIndex] }
  get toLip() { return this.gap ? (this.gap.start-this.s)/this.speed : Infinity }
  get canDouble() { return !this.grounded && this.airJump && !this.falling && this.grace <= 0 }
  get canLaunch() { return this.grounded || this.grace > 0 }

  private takeoff() {
    if (this.canLaunch) {
      const near = this.toLip <= .72 && (this.toLip >= 0 || this.grace > 0)
      this.airJump = true
      this.lift = Math.max(0, this.lift)
      this.vertical = 12.8
      this.grounded = false
      this.grace = 0
      this.gravity = GRAVITY
      this.longFlight = near && this.gap.double
      if (near) {
        // A broad timing window clears a normal approach. The last quarter
        // second is faster, but a very early jump still needs a second tap.
        const sweet = this.toLip >= 0 && this.toLip < .27
        if (sweet) this.perfects++
        this.speed = Math.min(MAX_SPEED, this.speed + (sweet ? 4.2 : 1.4))
        if (this.longFlight) {
          // Don't stretch the first arc to meet the far ramp. On these
          // transfers the second impulse must come near or past the apex.
          this.vertical = 14.8
          this.gravity = 24.4
        } else {
          const window = this.course.grade === 'Easy' ? .64 : this.course.grade === 'Medium' ? .55 : .47
          const duration = clamp((this.gap.end-this.gap.start)/this.speed + window, .94, 1.93)
          this.vertical = Math.min(16.5, 12 + duration*2.6)
          this.gravity = 2*this.vertical/duration
        }
      }
    } else if (this.canDouble) {
      // Reset downward velocity. A second press remains useful after the apex.
      this.airJump = false
      this.doubleJumps++
      // Even a quick double tap should carry at least as far as a single
      // takeoff. Retain the gentler gravity used on the longest transfers.
      const kick = this.longFlight ? 15.8 - this.lift*.5 : clamp(14 - this.lift*.75, 8, 15)
      this.vertical = Math.max(this.vertical + 1.6, kick)
      this.gravity = Math.min(this.gravity, GRAVITY)
    } else return
    this.jumps++
  }

  private restart() {
    // Reuse the launch state so a failed run cannot leak speed, elapsed time,
    // splits or a spent air jump into the next attempt.
    const falls = this.falls
    Object.assign(this, new Ride(this.course, this.mode))
    this.falls = falls
  }

  step(input: Controls) {
    if (this.finished) return
    if (this.falling) {
      this.elapsed += STEP
      this.falling += STEP
      this.height = Math.max(.18,this.height-Math.min(19,9+23*this.falling)*STEP)
      if (this.falling > 1.2) this.restart()
      return
    }

    const here = this.course.frame(this.s)
    const fraction = this.offset / here.width
    const turn = clamp(input.turn, -1, 1)
    const pump = clamp(input.pump, -1, 1)
    const gap = this.gap
    if (input.jump) this.takeoff()

    // Cut the inside line to shorten a turn. Steering still matters in flight.
    const ahead = this.course.frame(this.s + 1)
    const bend = ahead.heading - here.heading
    const line = 1 + clamp(bend * this.offset * .72, -.14, .14)
    const travel = this.speed * line
    const dt = Math.min(STEP, (this.course.length - this.s) / travel)
    const nextS = Math.min(this.course.length, this.s + travel * dt)
    const next = this.course.frame(nextS)
    const ground = elevation(here,this.offset)

    // Grounded riders slide toward the low side. Dive and lift change where
    // they ride that face; steering still takes priority over both assists.
    const low = -incline(here,this.offset) * (this.grounded ? 1 : .22)
    const target = (.95 * turn + low * (.21 + .62 * pump)) * here.width
    const edge = Math.max(0, Math.abs(fraction) - .73)
    const pull = (target - this.offset) * (this.grounded ? 7.3 : 5.2)
    const buffer = 76 * edge * this.offset
    const damping = (this.grounded ? 3.95 : 3.12) + edge * 20
    this.lateral = clamp(this.lateral + (pull - buffer - this.lateral * damping) * dt, -16, 16)
    const limit = next.width - .7
    this.offset = clamp(this.offset + this.lateral * dt, -limit, limit)
    if (Math.abs(this.offset) === limit && this.offset * this.lateral > 0) this.lateral = 0

    // Diving on a downslope builds speed. Keep part of the momentum through
    // the next bend rather than snapping straight back to cruise speed.
    const floor = elevation(next,this.offset)
    const slope = clamp((ground-floor)/(travel*dt), -.75, .75)
    const compression = Math.max(0, slope * pump)
    const gravity = this.grounded ? 19*slope + 8*compression + .3*pump : 0
    const drag = (this.cruise - this.speed) * (this.speed < this.cruise ? .86 : .31)
    this.speed += (gravity + drag) * dt

    const overGap = gap && nextS >= gap.start && this.s < gap.end
    if (overGap && this.grounded) {
      this.grounded = false
      this.grace = GRACE
      this.gravity = GRAVITY
    }
    if (!this.grounded) {
      this.grace = Math.max(0,this.grace-dt)
      const flightStep = this.longFlight ? (nextS - this.s) / TRANSFER_SPEED : dt
      this.vertical -= this.gravity*flightStep
      this.lift += this.vertical*flightStep
      // The soft ceiling leaves clearance below checkpoint arches.
      if (this.lift>8) this.vertical = Math.min(this.vertical,(9.45-this.lift)*3)
      if (overGap) {
        if (this.lift < -2.35 || (nextS >= gap.end && this.lift < -.55)) {
          this.falling = STEP
          this.falls++
        } else if (nextS >= gap.end) this.gapIndex++
      }
      if (!this.falling && (!overGap || nextS >= gap.end) && this.lift <= 0) {
        this.lift = this.vertical = 0
        this.grounded = true
        this.airJump = false
        this.longFlight = false
      }
    }
    this.height = floor + this.lift

    // Contact scores once, even on a late landing. Extended strips feed
    // extra momentum only for the distance actually ridden on the paint.
    const pad = this.course.boosts[this.padIndex]
    if (pad && nextS >= pad.s - pad.length/2) {
      const start = pad.s - pad.length/2
      const end = start + pad.length
      if (this.grounded && Math.abs(this.offset - pad.side * next.width) <= 2.2) {
        if (!this.onPad) {
          this.boosts++
          this.onPad = true
          this.speed += 10.5
        }
        const contact = Math.min(end,nextS) - Math.max(start,this.s)
        this.speed += contact * .48 * (1 - 8/pad.length)
      }
      if (nextS >= end) {
        this.padIndex++
        this.onPad = false
      }
    }

    this.s = nextS
    this.speed = clamp(this.speed, 21, MAX_SPEED)
    this.peak = Math.max(this.peak, this.speed)
    this.elapsed += dt
    if (nextS >= this.course.checkpoints[this.checkpoint]) this.checkpoint++
    this.finished = nextS === this.course.length
  }
}
