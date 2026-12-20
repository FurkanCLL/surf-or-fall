import type { Course } from './types'

// Keep the next choice stable: results, the skip button and autoplay all
// read the same order. Only moving forward consumes a position.
export class CourseOrder {
  private history: Course[] = []
  private upcoming: Course[] = []
  private random = false

  constructor(private readonly courses: Course[], private readonly rng = Math.random) {}

  get shuffled() { return this.random }

  choose(current: Course, fixed?: Course) {
    this.history = []
    this.upcoming = []
    this.random = !fixed
    if (fixed) return fixed
    this.refill(current)
    return this.upcoming.shift()!
  }

  private refill(previous: Course) {
    const pool = this.courses.slice()
    for (let i=pool.length-1; i>0; i--) {
      const j = Math.floor(this.rng()*(i+1))
      const swap = pool[i]
      pool[i] = pool[j]
      pool[j] = swap
    }
    if (pool.length>1 && pool[0]===previous) pool.push(pool.shift()!)
    this.upcoming = pool
  }

  peek(current: Course) {
    if (!this.random) return this.courses[(this.courses.indexOf(current)+1)%this.courses.length]
    if (!this.upcoming.length) this.refill(current)
    return this.upcoming[0]
  }

  move(current: Course, direction: number) {
    if (!this.random) {
      return this.courses[(this.courses.indexOf(current)+direction+this.courses.length)%this.courses.length]
    }
    if (direction<0 && this.history.length) {
      this.upcoming.unshift(current)
      return this.history.pop()!
    }
    if (direction<0) {
      if (!this.upcoming.length) this.refill(current)
      const previous = this.upcoming.pop()!
      this.upcoming.unshift(current)
      return previous
    }
    const next = this.peek(current)
    this.upcoming.shift()
    this.history.push(current)
    if (this.history.length>this.courses.length) this.history.shift()
    return next
  }
}
