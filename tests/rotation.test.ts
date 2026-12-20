import { test } from 'node:test'
import assert from 'node:assert/strict'
import { courses } from '../src/game/courses'
import { CourseOrder } from '../src/game/order'
import { mixPlan, setList } from '../src/sound'

test('Random offers complete rotations with stable previews and no immediate repeats',()=>{
  const order = new CourseOrder(courses,()=>.35)
  const first = order.choose(courses[0])
  const previous = order.move(first,-1)
  assert.equal(order.move(previous,1),first)
  order.choose(first,courses[0])
  let current = courses[0]
  assert.equal(order.peek(current),courses[1])
  for (let pass=0;pass<4;pass++) {
    const visited = new Set()
    for (let i=0;i<courses.length;i++) {
      const first = !pass && !i
      const preview = order.peek(current)
      const next = first ? order.choose(current) : order.move(current,1)
      assert.notEqual(current,next)
      if (!first) assert.equal(preview,next)
      visited.add(next.id)
      current = next
    }
    assert.equal(visited.size,courses.length)
  }
  const last = order.move(current,-1)
  assert.equal(order.move(last,1),current)
  assert.equal(order.choose(current,courses[2]),courses[2])
  assert.equal(order.shuffled,false)
  assert.equal(order.peek(courses.at(-1)!),courses[0])
})

test('All nine openers and every transition have a bounded, beat-aligned handoff',()=>{
  const tracks = setList(undefined,()=>0)
  assert.equal(new Set(tracks).size,9)
  for(const [i,from] of tracks.entries()){
    const next = setList(from,()=>i/9)
    assert.notEqual(next[0],from)
    assert.equal(new Set(next).size,9)
    for (const to of tracks) {
      const plan=mixPlan(from,to,100,80)
      assert.ok(plan.start>80 && plan.start+plan.duration<=100.001)
      assert.ok(plan.rate>.94 && plan.rate<1.06)
      const late=mixPlan(from,to,100,105)
      assert.ok(late.start>=105.049 && late.start<106)
    }
  }
})
