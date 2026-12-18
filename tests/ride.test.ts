import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courses } from '../src/game/courses'
import { Ride, STEP } from '../src/game/ride'
import { medal } from '../src/game/medals'
import type { Course, Controls } from '../src/game/types'

const idle = { turn: 0, pump: 0, jump: false }
type Policy = (rider: Ride, tick: number) => Controls

// Check the whole trajectory rather than only testing the end state. A skipped
// transfer or a single frame under the mesh can be hard to catch on a video.
function complete(course: Course, controls: Policy) {
  const rider = new Ride(course)
  let gap = 0
  for (let tick = 0; !rider.finished && tick < 140 / STEP; tick++) {
    const prev = rider.s
    rider.step(controls(rider, tick))
    const f = course.frame(rider.s)
    const clearance = rider.height - f.y - f.bank * rider.offset
    assert.ok(rider.s > prev && rider.s <= course.length, course.name)
    assert.ok(Math.abs(rider.offset) <= f.width - .69, course.name)
    assert.ok(clearance > -1e-8 && clearance <= 9.5, course.name)
    assert.ok(rider.speed >= 21 && rider.speed <= rider.peak && rider.peak <= 55, course.name)
    if (rider.grounded) assert.ok(Math.abs(clearance) < 1e-8, course.name)
    const crossing = course.gaps[gap]
    if (crossing && rider.s >= crossing.start) {
      if (rider.s < crossing.end) assert.ok(!rider.grounded && clearance > 0, course.name)
      else gap++
    }
  }
  assert.equal(gap, course.gaps.length)
  assert.equal(rider.s, course.length)
  assert.equal(rider.checkpoint, course.checkpoints.length)
  assert.ok(rider.finished)
  return rider
}

test('one launch completes every course without further input', () => {
  for (const course of courses) {
    const rider = complete(course, () => idle)
    assert.ok(rider.elapsed > 30 && rider.elapsed < 90, course.name)
    const time = rider.elapsed
    rider.step({ turn: 1, pump: -1, jump: true })
    assert.equal(rider.elapsed, time)
  }
})

test('even held steering and repeated jumps cannot strand the rider', () => {
  for (const course of courses) {
    for (const turn of [-1, 1]) {
      complete(course, (_, tick) => ({ turn, pump: -turn, jump: tick % 117 === 0 }))
    }
    complete(course, (_, tick) => ({
      turn: Math.sin(tick * .047),
      pump: Math.cos(tick * .031),
      jump: tick % 161 === 0,
    }))
  }
})

test('a dive helps, but steering into pads is consistently faster', () => {
  for (const course of courses) {
    const neutral = complete(course, () => idle)
    const dive = complete(course, () => ({ ...idle, pump: 1 }))
    // Use only inputs a player has. Aim for the next pad and brake the
    // lateral motion as it approaches, without adjusting speed directly.
    const carve = complete(course, rider => {
      const pad = course.boosts.find(b => b.s + 4 >= rider.s)
      const f = course.frame(rider.s)
      const target = pad?.side ?? 0
      const error = target * f.width - rider.offset
      const turn = Math.tanh(error * .62 - rider.lateral * .185 + target * .55 + f.bank * .24)
      return { ...idle, turn }
    })
    assert.ok(dive.elapsed < neutral.elapsed, course.name)
    assert.ok(carve.elapsed < dive.elapsed, course.name)
    assert.equal(medal(course.id,neutral.elapsed).rank,'Bronze',course.name)
    assert.equal(medal(course.id,dive.elapsed).rank,'Silver',course.name)
    assert.equal(medal(course.id,carve.elapsed).rank,'Gold',course.name)
    assert.ok(carve.boosts >= course.boosts.length * .85 && carve.boosts <= course.boosts.length, course.name)
  }
})

test('a timed jump at the first lip earns speed and cannot repeat in mid-air', () => {
  const course = courses[0]
  const glide = new Ride(course)
  const jump = new Ride(course)
  while (glide.s < course.gaps[0].start - 8) {
    glide.step(idle)
    jump.step(idle)
  }
  assert.ok(jump.grounded && glide.grounded)
  glide.step(idle)
  jump.step({ ...idle, jump: true })
  assert.ok(!jump.grounded && jump.speed > glide.speed + 3)
  jump.step({ ...idle, jump: true })
  assert.ok(jump.speed < glide.speed + 4)
})

test('fixed-timestep runs are reproducible and stop at a fractional finish tick', () => {
  const drive: Policy = (_, tick) => ({
    turn: tick % 240 < 120 ? 1 : -1,
    pump: Math.sin(tick * .02),
    jump: tick % 277 === 0,
  })
  const first = complete(courses[0], drive)
  const second = complete(courses[0], drive)
  assert.deepEqual(first, second)
  assert.ok(Math.abs(first.elapsed / STEP - Math.round(first.elapsed / STEP)) > .0001)
})
