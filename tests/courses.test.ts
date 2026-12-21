import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courses } from '../src/game/courses'
import { medal } from '../src/game/medals'
import { point, incline } from '../src/game/types'

test('each environment has an independent route at every grade', () => {
  const expected = ['alpine', 'aurora', 'city', 'coast', 'desert', 'sakura']
  for (const grade of ['Easy', 'Medium', 'Hard']) {
    const group = courses.filter(c => c.grade === grade && expected.includes(c.theme))
    assert.deepEqual(group.map(c => c.theme).sort(), expected)
  }
  assert.equal(new Set(courses.map(c => c.id)).size, courses.length)
  assert.equal(courses.length,23)
  assert.equal(courses.filter(c=>c.length>=4000).length,2)
  assert.deepEqual(courses.map(c=>c.grade), [...Array(6).fill('Easy'),...Array(8).fill('Medium'),...Array(9).fill('Hard')])
  assert.equal(new Set(courses.map(c => c.seed)).size, courses.length)
  // Renaming a course or changing its scenery alone shouldn't count as a new route.
  const outlines = courses.map(c => [100, 400, 900].map(s => c.frame(s).x.toFixed(2)).join(','))
  assert.equal(new Set(outlines).size, courses.length)
})

test('Venice has four two-sided channels with a low line and opposing wall slopes', () => {
  const city = courses.find(c=>c.id==='venice')!
  for (const s of [226,810,1900,2620]) {
    const f=city.frame(s)
    const edge=f.width*.8
    assert.ok(point(f,-edge).y > f.y && point(f,edge).y > f.y)
    assert.ok(incline(f,-edge)<-.6 && incline(f,edge)>.6)
  }
})

test('course geometry is continuous, navigable and above the water', () => {
  for (const course of courses) {
    const start = course.frame(0)
    assert.equal(start.x, 0)
    assert.equal(start.z, 0)
    assert.equal(start.heading, 0)
    let prev = course.frame(-1)
    // Include the straight extensions used by the preview and finish camera.
    for (let s = 0; s <= course.length + 5; s++) {
      const f = course.frame(s)
      const label = course.name + ' at ' + s
      assert.ok(Math.abs(Math.hypot(f.x - prev.x, f.z - prev.z) - 1) < 1e-8, label)
      assert.ok(f.z < prev.z && f.width >= 7, label)
      // Excessive curvature makes the inside edge fold back onto itself.
      assert.ok(Math.abs(f.heading - prev.heading) * f.width < .25, label)
      for (const side of [-1, 1]) {
        const edge = point(f, side * f.width)
        const oldEdge = point(prev, side * prev.width)
        const clearance = course.minClearance ?? (course.theme === 'venice' ? 3.5 : 14)
        assert.ok(edge.y >= clearance && edge.z < oldEdge.z, label)
        assert.ok(Math.abs(edge.y - oldEdge.y) < .75, label)
      }
      prev = f
    }
  }
})

test('transfer gaps, pads and timing gates leave room for landing', () => {
  for (const course of courses) {
    let last = 0
    for (const { start, end } of course.gaps) {
      assert.ok(start - last >= 35 && end > start && end < course.length, course.name)
      last = end
    }
    for (const points of [course.checkpoints, course.boosts.map(b => b.s)]) {
      last = 0
      for (const s of points) {
        assert.ok(s > last && s < course.length, course.name)
        for (const gap of course.gaps) {
          assert.ok(s <= gap.start - 10 || s >= gap.end + 10, course.name)
        }
        last = s
      }
    }
    for (const [index,pad] of course.boosts.entries()) {
      assert.ok((1 - Math.abs(pad.side)) * course.frame(pad.s).width > 2.2, course.name)
      const start = pad.s - pad.length/2
      const end = pad.s + pad.length/2
      assert.ok(start >= 0 && end <= course.length)
      // Check the whole strip. Its lead-in arrows must not overlap a previous pad.
      const previous = course.boosts[index-1]
      if (previous) assert.ok(start - (previous.s+previous.length/2) > 35, course.name)
      for (const gap of course.gaps) {
        assert.ok(end <= gap.start-8 || start >= gap.end+8, course.name)
      }
    }
  }
})

test('wide transfers favour Hard courses and preserve single jumps for beginners', () => {
  for (const course of courses) {
    for (const gap of course.gaps) {
      const span = gap.end-gap.start
      assert.ok(gap.double ? span >= 70 && span <= 76 : span <= 50, course.name)
    }
    const doubles = course.gaps.filter(g => g.double).length
    const extended = course.boosts.filter(b=>b.length>8).length
    if (course.grade==='Easy') assert.equal(doubles,0)
    if (course.grade==='Hard') assert.ok(doubles>=4 && doubles<course.gaps.length/2)
    assert.ok(extended>0 && extended<course.boosts.length/3,course.name)
  }
})

test('every course resolves valid silver and gold medal targets', () => {
  for (const course of courses) {
    const silver = medal(course, 9999).target
    assert.ok(typeof silver === 'number' && Number.isFinite(silver) && silver > 0, course.id + ' silver')
    const gold = medal(course, silver).target
    assert.ok(typeof gold === 'number' && Number.isFinite(gold) && gold > 0 && gold < silver, course.id + ' gold')
  }
})
