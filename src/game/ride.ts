import type { Controls, Course, Rider } from './types'

export const STEP = 1 / 120
export type Mode = 'play' | 'view'
const GRAVITY = 26
const GRACE = .17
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
  private approach = { station: 0, boosts: 0, pad: 0, checkpoint: 0 }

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
  get jumpWindow() {
    // Leave room for the longer outside line through a bend. Once past the
    // lip the grace timer, not a distance estimate, owns the end of the cue.
    const lead = this.course.grade === 'Easy' ? .48 : this.course.grade === 'Medium' ? .4 : .30
    return this.canLaunch && this.toLip <= lead
  }
  get needsRescue() {
    if (!this.gap || !this.canDouble || this.toLip > 0) return false
    const t = (this.gap.end - this.s) / this.speed
    return this.lift + this.vertical*t - .5*this.gravity*t*t < -.4 && t > .08
  }

  private takeoff() {
    const near = this.toLip <= .72 && (this.toLip >= 0 || this.grace > 0)
    if (this.grounded || this.grace > 0) {
      this.airJump = true
      this.lift = Math.max(0, this.lift)
      this.vertical = 12.8
      this.grounded = false
      this.grace = 0
      this.gravity = GRAVITY
      if (near) {
        // A broad timing window clears a normal approach. The last quarter
        // second is faster, but a very early jump still needs a second tap.
        const sweet = this.toLip >= 0 && this.toLip < .27
        if (sweet) this.perfects++
        this.speed += sweet ? 4.2 : 1.4
        const window = this.course.grade === 'Easy' ? .64 : this.course.grade === 'Medium' ? .55 : .47
        const duration = clamp((this.gap.end-this.gap.start)/this.speed + window, .94, 1.93)
        this.vertical = Math.min(16.5, 12 + duration*2.6)
        this.gravity = 2*this.vertical/duration
      }
    } else if (this.canDouble) {
      // Reset downward velocity. A second press remains useful after the apex.
      this.airJump = false
      this.doubleJumps++
      // Even a quick double tap should carry at least as far as a single
      // takeoff. Retain the gentler gravity used on the longest transfers.
      this.vertical = Math.max(this.vertical + 1.6, clamp(14 - this.lift*.75, 8, 15))
      this.gravity = Math.min(this.gravity, GRAVITY)
    } else return
    this.jumps++
  }

  private recover() {
    const {station, boosts, pad, checkpoint} = this.approach
    this.s = station
    this.boosts = boosts
    this.padIndex = pad
    this.checkpoint = checkpoint
    this.speed = this.cruise
    this.offset = this.lateral = this.lift = this.vertical = this.grace = 0
    this.height = this.course.frame(station).y
    this.airJump = false
    this.grounded = true
    this.falling = 0
  }

  step(input: Controls) {
    if (this.finished) return
    if (this.falling) {
      this.elapsed += STEP
      this.falling += STEP
      this.height -= Math.min(19, 9 + 23*this.falling)*STEP
      if (this.falling > .65) this.recover()
      return
    }

    const here = this.course.frame(this.s)
    const fraction = this.offset / here.width
    const turn = clamp(input.turn, -1, 1)
    const pump = clamp(input.pump, -1, 1)
    const gap = this.gap
    // Save a short run-up on solid ground, never inside the previous gap.
    if (gap && this.s < gap.start && this.grounded) {
      const station = Math.max(gap.start-66,(this.course.gaps[this.gapIndex-1]?.end ?? 0)+2)
      if (this.approach.station < station && this.s >= station) {
        this.approach = {station:this.s, boosts:this.boosts, pad:this.padIndex, checkpoint:this.checkpoint}
      }
    }
    if (input.jump) this.takeoff()

    // Cut the inside line to shorten a turn. Steering still matters in flight.
    const ahead = this.course.frame(this.s + 1)
    const bend = ahead.heading - here.heading
    const line = 1 + clamp(bend * this.offset * .72, -.14, .14)
    const travel = this.speed * line
    const dt = Math.min(STEP, (this.course.length - this.s) / travel)
    const nextS = Math.min(this.course.length, this.s + travel * dt)
    const next = this.course.frame(nextS)
    const ground = here.y + here.bank*this.offset

    // Grounded riders slide toward the low side. Dive and lift change where
    // they ride that face; steering still takes priority over both assists.
    const low = -here.bank * (this.grounded ? 1 : .22)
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
    const floor = next.y + next.bank*this.offset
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
      this.vertical -= this.gravity*dt
      this.lift += this.vertical*dt
      // The soft ceiling leaves clearance below checkpoint arches.
      if (this.lift>8) this.vertical = Math.min(this.vertical,(9.45-this.lift)*3)
      if (overGap) {
        if (this.lift < -2.35 || (nextS >= gap.end && this.lift < -.55)) {
          this.falling = STEP
          this.falls++
        } else if (nextS >= gap.end) {
          this.gapIndex++
          // A long double jump can skip a very short landing. Always keep a
          // valid return point beyond the gap that was just cleared.
          this.approach = {station:nextS, boosts:this.boosts, pad:this.padIndex, checkpoint:this.checkpoint}
        }
      }
      if (!this.falling && (!overGap || nextS >= gap.end) && this.lift <= 0) {
        this.lift = this.vertical = 0
        this.grounded = true
        this.airJump = false
      }
    }
    this.height = floor + this.lift

    // Contact anywhere on the painted area counts once, including late landings.
    const pad = this.course.boosts[this.padIndex]
    if (pad && nextS >= pad.s - 4) {
      if (nextS > pad.s + 4) {
        this.padIndex++
      } else if (this.grounded && Math.abs(this.offset - pad.side * next.width) <= 2.2) {
        this.boosts++
        this.padIndex++
        this.speed += 10.5
      }
    }

    this.s = nextS
    this.speed = clamp(this.speed, 21, 59)
    this.peak = Math.max(this.peak, this.speed)
    this.elapsed += dt
    if (nextS >= this.course.checkpoints[this.checkpoint]) this.checkpoint++
    this.finished = nextS === this.course.length
  }
}
