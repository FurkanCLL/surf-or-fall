import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courses } from '../src/game/courses'
import { Ride, STEP, MAX_SPEED, type Mode } from '../src/game/ride'
import { elevation } from '../src/game/types'
import { pilot } from '../src/game/pilot'
import { medal } from '../src/game/medals'
import { buildCourse } from '../src/game/courseBuilder'
import type { Course, Controls } from '../src/game/types'

const idle = { turn: 0, jump: false }
type Policy = (rider: Ride) => Controls
// A simple line: stay in the middle, take off before the striped edge and
// spend the extra jump around one third of the way across a long transfer.
const tap = (rider: Ride, lead = .25) =>
  (rider.grounded && rider.toLip <= lead) ||
  (rider.canDouble && rider.gap?.double && rider.s >= rider.gap.start+26)
const simple: Policy = rider => ({ ...idle, jump:tap(rider) })

function complete(course: Course, controls: Policy, mode: Mode = 'play') {
  const rider = new Ride(course, mode)
  let gap = 0
  for (let tick = 0; !rider.finished && tick < 180 / STEP; tick++) {
    const prev = rider.s
    rider.step(controls(rider))
    const f = course.frame(rider.s)
    const clearance = rider.height - elevation(f,rider.offset)
    assert.ok(rider.s > prev && rider.s <= course.length, course.name)
    assert.ok(Math.abs(rider.offset) <= f.width - .69, course.name)
    assert.ok(clearance > -.56 && clearance <= 9.55, course.name)
    assert.ok(rider.speed >= 21 && rider.speed <= rider.peak && rider.peak <= MAX_SPEED, course.name)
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

test('a fall restarts the entire run, including its initial launch', () => {
  for (const course of courses) {
    const r = new Ride(course)
    // Let the last gap catch a rider who has already earned boosts and splits.
    while (!r.falling && r.elapsed < 180) r.step(r.gap === course.gaps.at(-1) ? idle : pilot(r))
    assert.equal(r.falls,1,course.name)
    assert.ok(r.s >= course.gaps.at(-1)!.start && r.boosts > 0 && r.checkpoint > 0,course.name)
    while (r.falling && r.elapsed < 181) r.step(idle)
    // Compare private integrator fields too. Neither a spent jump nor a late
    // pad index may survive a fall. The results count consecutive attempts.
    const fresh = new Ride(course)
    fresh.falls = 1
    assert.deepEqual(r,fresh,course.name)
  }
})

test('all maps are playable without steering and View collects every boost with real inputs', () => {
  for (const course of courses) {
    const manual = complete(course,simple)
    const fast = complete(course,pilot,'view')
    assert.equal(fast.boosts,course.boosts.length,course.name)
    assert.equal(fast.doubleJumps,course.gaps.filter(g=>g.double).length,course.name)
    assert.ok(fast.elapsed < manual.elapsed,course.name)
    assert.equal(medal(course.id,fast.elapsed).rank,'Gold',course.name)
    const time = fast.elapsed
    fast.step({ turn: 1, jump: true })
    assert.equal(fast.elapsed,time)
  }
})

test('players can take either side of the ramp and vary their launch timing', () => {
  for (const course of courses) {
    const doubles = course.gaps.filter(g=>g.double).length
    for (const turn of [-1,0,1]) for (const lead of [.18,.24,.30]) {
      const rider = complete(course, r => ({turn,jump:tap(r,lead)}))
      assert.equal(rider.jumps, course.gaps.length+doubles, course.name)
    }
  }
})

test('a steady second tap is viable without steering, while button mashing is too early', () => {
  for (const course of courses.filter(c => c.gaps.some(g => g.double))) {
    let press = 0
    const rhythm: Policy = rider => {
      const launch = rider.grounded && rider.toLip<.22
      if (launch) press = rider.elapsed
      const second = rider.canDouble && rider.gap?.double && rider.elapsed-press>=.75
      return { ...idle, jump: launch || second }
    }
    complete(course,rhythm)
    const rushed = new Ride(course)
    while (!rushed.finished && !rushed.falls && rushed.elapsed<180) {
      const launch = rushed.grounded && rushed.toLip<.22
      rushed.step({ ...idle, jump: launch || (rushed.canDouble && rushed.gap?.double) })
    }
    assert.equal(rushed.falls,1,course.name)
  }
})

test('all medals are reachable with discrete, human-scale key inputs', () => {
  for (const course of courses) {
    const jumpOnly = complete(course,simple)
    let silverTurn = 0
    let silverTick = 0
    const steady = complete(course,r => {
      // Aim for every other boost pad with discrete 300 ms steering inputs.
      const idx = course.boosts.findIndex(b => b.s + b.length/2 - 2 >= r.s)
      const pad = idx >= 0 && idx % 2 === 0 ? course.boosts[idx] : undefined
      if (silverTick++ % Math.round(.3 / STEP) === 0) {
        const target = pad && pad.s - r.s < r.speed * 1.4 ? pad.side * course.frame(r.s).width : 0
        const err = target - r.offset
        silverTurn = Math.abs(err) < 1.2 ? 0 : Math.sign(err)
      }
      return { turn: silverTurn, jump:tap(r,.30) }
    })
    let turn = 0
    let tick = 0
    const carve = complete(course,r => {
      // Round the desired steering to left, right or released every 300 ms.
      if (tick++ % Math.round(.3 / STEP) === 0) {
        const steering = pilot(r).turn
        turn = Math.abs(steering)<.38 ? 0 : Math.sign(steering)
      }
      return { ...idle, turn, jump:tap(r,.22) }
    })
    assert.equal(medal(course.id,jumpOnly.elapsed).rank,'Bronze',course.name)
    assert.equal(medal(course.id,steady.elapsed).rank,'Silver',course.name)
    assert.equal(medal(course.id,carve.elapsed).rank,'Gold',course.name)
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
  early.step({...idle,jump:true})
  assert.equal(early.doubleJumps,1)
  assert.equal(early.canDouble,false)
  early.step({...idle,jump:true})
  assert.equal(early.jumps,2)
  while (early.s<180 && !early.falls) early.step(idle)
  assert.equal(early.falls,0)
})

test('Clean takeoffs reward timing', () => {
  const c = courses[0]
  const neutral = complete(c,r=>({...idle,jump:tap(r,.38)}))
  const sweet = complete(c,r=>({...idle,jump:r.grounded && r.toLip<=.22}))
  assert.equal(sweet.perfects,c.gaps.length)
  assert.ok(sweet.elapsed < neutral.elapsed)
  assert.deepEqual(complete(c,pilot,'view'),complete(c,pilot,'view'))
})

test('a single jump cannot skip a wide gap, even at top speed with late grace', () => {
  for (const course of courses) {
    for (const gap of course.gaps.filter(g=>g.double)) {
      for (const late of [false,true]) {
        // Isolate this gap so we can test the absolute fastest approach.
        const sample = new Ride({...course,gaps:[gap]})
        sample.s = gap.start-24
        sample.grounded = true
        sample.speed = MAX_SPEED
        let edge = 0
        while (!sample.falls && sample.elapsed<3 && sample.s<=gap.end) {
          if (sample.s >= gap.start) edge++
          const jump = late ? edge===19 : sample.grounded && sample.toLip < .11
          sample.step({ ...idle,jump })
        }
        assert.equal(sample.jumps,1)
        assert.equal(sample.falls,1, course.id+' at '+gap.start)
      }
    }
  }
})

test('repeated retries cannot farm boosts or skip the first gap', () => {
  const r = new Ride(courses[0])
  for (let tick=0; tick<24/STEP; tick++) {
    r.step({...pilot(r),jump:false})
    assert.ok(r.boosts<=1 && r.checkpoint===0 && r.s<178)
  }
  assert.ok(r.falls>2 && !r.finished)
})

test('long pads reward staying on line and count once despite leaving and returning', () => {
  function cross(length: number, missMiddle: boolean) {
    const course = buildCourse({
      id:'test',name:'Test',theme:'coast',grade:'Easy',seed:1,medals:[10,5],
      keys:[[0,0,20,0,10],[180,0,20,0,10]], gaps:[],pads:[[80,0,length]],splits:[],
    })
    const r = new Ride(course)
    while (r.s<102) {
      // Hold an exact offset through the middle to isolate pad contact from
      // the steering spring. Both paths touch the front and back edges.
      if (missMiddle) r.offset = r.s>=73 && r.s<87 ? 3 : 0
      r.step(idle)
    }
    assert.equal(r.boosts,1)
    return r.speed
  }
  const standard = cross(8,false)
  const full = cross(22,false)
  const partial = cross(22,true)
  assert.ok(full > partial && partial > standard)
})
