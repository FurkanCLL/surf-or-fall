import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courses } from '../src/game/courses'
import { Ride, STEP, type Mode } from '../src/game/ride'
import { pilot } from '../src/game/pilot'
import { medal } from '../src/game/medals'
import type { Course, Controls } from '../src/game/types'

const idle = { turn: 0, pump: 0, jump: false }
type Policy = (rider: Ride) => Controls
const simple: Policy = rider => ({ ...idle, jump:rider.grounded && rider.toLip <= .38 })

function complete(course: Course, controls: Policy, mode: Mode = 'play') {
  const rider = new Ride(course, mode)
  let gap = 0
  for (let tick = 0; !rider.finished && tick < 180 / STEP; tick++) {
    const prev = rider.s
    rider.step(controls(rider))
    const f = course.frame(rider.s)
    const clearance = rider.height - f.y - f.bank * rider.offset
    assert.ok(rider.s > prev && rider.s <= course.length, course.name)
    assert.ok(Math.abs(rider.offset) <= f.width - .69, course.name)
    assert.ok(clearance > -.56 && clearance <= 9.55, course.name)
    assert.ok(rider.speed >= 21 && rider.speed <= rider.peak && rider.peak <= 59, course.name)
    if (rider.grounded) assert.ok(Math.abs(clearance) < 1e-8, course.name)
    const crossing = course.gaps[gap]
    if (crossing && rider.s >= crossing.start) {
      if (rider.s < crossing.end) assert.ok(!rider.grounded, course.name)
      else gap++
    }
  }
  assert.equal(gap, course.gaps.length)
  assert.equal(rider.s, course.length)
  assert.equal(rider.checkpoint, course.checkpoints.length)
  assert.equal(rider.falls,0)
  assert.ok(rider.finished)
  return rider
}

test('Play requires a jump on every map and retries the approach without stopping the clock', () => {
  for (const course of courses) {
    const r = new Ride(course)
    while (!r.falling && r.elapsed < 20) r.step(idle)
    assert.equal(r.falls,1,course.name)
    const before = r.elapsed
    while (r.falling && r.elapsed < 21) r.step(idle)
    assert.ok(r.grounded && r.s < course.gaps[0].start && r.elapsed > before)
    while (!r.finished && r.elapsed<180) r.step(simple(r))
    assert.ok(r.finished && r.falls === 1,course.name)
  }
})

test('All courses are playable with simple jumps and View earns its boosts with real inputs', () => {
  for (const course of courses) {
    const manual = complete(course,simple)
    const fast = complete(course,pilot,'view')
    assert.ok(fast.boosts >= course.boosts.length*.95,course.name)
    assert.ok(fast.elapsed < manual.elapsed,course.name)
    assert.equal(medal(course.id,fast.elapsed).rank,'Gold',course.name)
    const time = fast.elapsed
    fast.step({ turn: 1, pump: 0, jump: true })
    assert.equal(fast.elapsed,time)
  }
})

test('The first jump cue works on both sides of each ramp and under sustained dives', () => {
  for (const course of courses) {
    for (const turn of [-1,0,1]) for (const pump of [-1,0,1]) {
      const rider = complete(course, r => ({turn,pump,jump:r.jumpWindow}))
      assert.equal(rider.jumps, course.gaps.length, course.name)
    }
  }
})

test('A missed lip has a short grace period and an early jump can be rescued once', () => {
  const r = new Ride(courses[0])
  while (r.s<r.gap.start+2) r.step(idle)
  r.step({...idle,jump:true})
  assert.equal(r.jumps,1)
  while (r.s<180 && !r.falls) r.step(idle)
  assert.equal(r.falls,0)
  const early = new Ride(courses[0])
  while (early.toLip>.84) early.step(idle)
  early.step({...idle,jump:true})
  while (early.toLip>0) early.step(idle)
  assert.ok(early.needsRescue)
  early.step({...idle,jump:true})
  assert.equal(early.doubleJumps,1)
  assert.equal(early.canDouble,false)
  early.step({...idle,jump:true})
  assert.equal(early.jumps,2)
  while (early.s<180 && !early.falls) early.step(idle)
  assert.equal(early.falls,0)
})

test('Clean takeoffs and controlled dives reward timing', () => {
  const c = courses[0]
  const neutral = complete(c,simple)
  const sweet = complete(c,r=>({...idle,jump:r.grounded && r.toLip<=.22}))
  const dive = complete(c,r=>({...simple(r),pump:1}))
  assert.equal(sweet.perfects,c.gaps.length)
  assert.ok(sweet.elapsed < neutral.elapsed && dive.elapsed < neutral.elapsed)
  assert.deepEqual(complete(c,pilot,'view'),complete(c,pilot,'view'))
})

test('A quick second tap still clears long transfers', () => {
  for (const c of courses) {
    let remaining = 0
    const r = complete(c, rider => {
      if (rider.grounded && rider.toLip<.27) remaining = 2
      return {...idle,jump:remaining-- > 0}
    })
    assert.equal(r.doubleJumps,c.gaps.length)
  }
})

test('A retry never farms boosts or skips a gap', () => {
  const r = new Ride(courses[0])
  while (r.elapsed < 18) {
    r.step({...pilot(r),jump:false})
    assert.ok(r.boosts<=1 && r.checkpoint===0 && r.s<178)
  }
  assert.ok(r.falls>2 && !r.finished)
})
