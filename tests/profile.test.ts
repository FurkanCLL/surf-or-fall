import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courses } from '../src/game/courses'
import { clock, Profile, recordPoint, type RecordTime } from '../src/game/profile'
import { Ride } from '../src/game/ride'
import { pilot } from '../src/game/pilot'
import type { Course } from '../src/game/types'

// Only string values cross this boundary, just as they would in localStorage.
class MemoryStorage implements Storage {
  private readonly data = new Map<string, string>()
  get length() { return this.data.size }
  key(index: number) { return [...this.data.keys()][index] ?? null }
  clear() { this.data.clear() }
  getItem(key: string) { return this.data.get(key) ?? null }
  removeItem(key: string) { this.data.delete(key) }
  setItem(key: string, value: string) { this.data.set(key, value) }
}

// JSON turns a rounded -0 lateral offset into 0. Both mean the centre line.
function saved(record: RecordTime) {
  return { ...record, trail: record.trail.map(n => n === 0 ? 0 : n) }
}

// Capture the same physical run that the browser records, including the launch
// and the last partial simulation tick at the finish.
function run(course: Course, carve = false) {
  const rider = new Ride(course)
  const splits: number[] = []
  const trail: number[] = []
  recordPoint(trail, rider)
  while (!rider.finished && !rider.falls && rider.elapsed < 180) {
    const input = pilot(rider)
    rider.step(carve ? input : { turn: 0, jump: input.jump })
    if (rider.checkpoint > splits.length) splits.push(rider.elapsed)
    recordPoint(trail, rider)
  }
  assert.ok(rider.finished)
  return { rider, splits, trail }
}

test('all courses survive a save and reload with their own time, splits and ghost', () => {
  const storage = new MemoryStorage()
  const profile = new Profile(storage, courses, false)
  for (const course of courses) {
    const { rider, splits, trail } = run(course)
    profile.select(course)
    assert.equal(profile.complete(rider, splits, trail), true)
    assert.equal(trail.length, 2 * (1 + Math.floor(course.length / 4)))
    assert.equal(splits.length, course.checkpoints.length)
    assert.deepEqual(trail.slice(0, 2), [0, Math.round(course.frame(0).y * 10)])
    if (course.length % 4 === 0) {
      assert.deepEqual(trail.slice(-2), [Math.round(rider.offset * 10), Math.round(rider.height * 10)])
    }
  }
  const reopened = new Profile(storage, courses, false)
  assert.equal(reopened.course.id, courses.at(-1)!.id)
  assert.equal(reopened.records.size, courses.length)
  for (const [id, record] of profile.records) {
    assert.deepEqual(reopened.records.get(id), saved(record), id)
  }
})

test('only a faster completed ride replaces a personal best', () => {
  const storage = new MemoryStorage()
  const course = courses[0]
  const profile = new Profile(storage, courses, false)
  const paused = new Ride(course)
  paused.step({ turn: 0, jump: false })
  assert.equal(profile.complete(paused, [], []), false)
  assert.equal(storage.length, 0)

  const first = run(course)
  const faster = run(course, true)
  assert.ok(faster.rider.elapsed < first.rider.elapsed)
  assert.ok(profile.complete(first.rider, first.splits, first.trail))
  assert.ok(profile.complete(faster.rider, faster.splits, faster.trail))
  assert.equal(profile.complete(first.rider, first.splits, first.trail), false)
  assert.equal(profile.complete(faster.rider, faster.splits, faster.trail), false)
  const reopened = new Profile(storage, courses, false)
  assert.deepEqual(reopened.records.get(course.id), saved({
    time: faster.rider.elapsed, splits: faster.splits, trail: faster.trail,
  }))
})

test('View cannot score and old automatic records stay separate', () => {
  const storage = new MemoryStorage()
  const {rider,splits,trail} = run(courses[0])
  storage.setItem('surf-or-fall.v1.sunset-bay',JSON.stringify({time:rider.elapsed,splits,trail}))
  const profile = new Profile(storage,courses,false)
  assert.equal(profile.records.size,0)
  assert.equal(profile.complete({...rider,mode:'view'},splits,trail),false)
  assert.equal(storage.length,1)
  assert.equal(profile.records.size,0)
})

test('a ghost recorded over the old short gaps is preserved outside the new competition', () => {
  const storage = new MemoryStorage()
  const c = courses.find(course=>course.gaps.some(g=>g.double))!
  const {rider,splits,trail} = run(c)
  const key = 'surf-or-fall.v1.play.'+c.id
  const legacy = JSON.stringify({time:rider.elapsed,splits,trail})
  storage.setItem(key,legacy)
  const profile = new Profile(storage,courses,false)
  assert.equal(profile.records.has(c.id),false)
  profile.select(c)
  assert.ok(profile.complete(rider,splits,trail))
  assert.equal(storage.getItem(key),legacy)
})

test('a legacy 0.8.0 Paper World ghost is preserved outside the revised 0.8.1 route', () => {
  const storage = new MemoryStorage()
  const c = courses.find(course => course.id === 'paper-world')!
  const { rider, splits, trail } = run(c)
  const legacyKey = 'surf-or-fall.v1.wide.paper-world'
  const legacy = JSON.stringify({ time: rider.elapsed, splits, trail })
  storage.setItem(legacyKey, legacy)
  const profile = new Profile(storage, courses, false)
  assert.equal(profile.records.has(c.id), false)
  profile.select(c)
  assert.ok(profile.complete(rider, splits, trail))
  assert.equal(storage.getItem(legacyKey), legacy)
  assert.ok(storage.getItem('surf-or-fall.v1.wide2.paper-world'))
})

test('touch devices get a wider default without losing customised FOV', () => {
  const storage = new MemoryStorage()
  assert.equal(new Profile(storage,courses,false).settings.fov,78)
  assert.equal(new Profile(storage,courses,false,true).settings.fov,88)
  for (const [old,expected] of [[78,88],[84,84],[97,88]]) {
    storage.setItem('surf-or-fall.v1.settings',JSON.stringify({fov:old}))
    const profile = new Profile(storage,courses,false,true)
    assert.equal(profile.settings.fov,expected)
    profile.settings.fov = 78
    profile.saveSettings()
    assert.equal(new Profile(storage,courses,false,true).settings.fov,78)
  }
})

test('settings round-trip and reduced motion overrides saved camera motion', () => {
  const storage = new MemoryStorage()
  const profile = new Profile(storage, courses, false)
  const settings = { volume: 0, music: 1, motion: true, ghost: true, fps: true, quality: 'Low', fov: 95 } as const
  Object.assign(profile.settings, settings)
  profile.saveSettings()
  assert.deepEqual(new Profile(storage, courses, false).settings, settings)
  assert.deepEqual(new Profile(storage, courses, true).settings, { ...settings, motion: false })
})

test('corrupt values are skipped without losing valid neighbouring records', () => {
  const storage = new MemoryStorage()
  const defaults = new Profile(storage, courses, false)
  const valid = run(courses[0])
  defaults.complete(valid.rider, valid.splits, valid.trail)
  const second = run(courses[1])
  const time = second.rider.elapsed
  const { splits, trail } = second
  const key = 'surf-or-fall.v1.play.' + courses[1].id
  storage.setItem('surf-or-fall.v1.selected', '"removed-map"')
  storage.setItem('surf-or-fall.v1.settings', JSON.stringify({
    volume: -1, music: 2, motion: null, ghost: 'yes', fps: 'yes', quality: 'Ultra', fov: '70',
  }))
  for (const payload of [
    '{',
    JSON.stringify({ time: -1, splits, trail }),
    JSON.stringify({ time, splits: splits.slice(1), trail }),
    JSON.stringify({ time, splits: [time, ...splits.slice(1)], trail }),
    JSON.stringify({ time, splits, trail: trail.slice(2) }),
    JSON.stringify({ time, splits, trail: [null, ...trail.slice(1)] }),
    JSON.stringify({ time, splits, trail: [1e9, ...trail.slice(1)] }),
  ]) {
    storage.setItem(key, payload)
    const restored = new Profile(storage, courses, false)
    assert.equal(restored.course, courses[0])
    assert.deepEqual(restored.settings, defaults.settings)
    assert.equal(restored.records.size, 1)
    assert.deepEqual(restored.records.get(courses[0].id), saved(defaults.records.get(courses[0].id)!))
  }
})

test('disabled storage and quota failures keep results available in memory', () => {
  const blocked = new MemoryStorage()
  blocked.getItem = () => { throw new Error('Storage disabled') }
  blocked.setItem = () => { throw new Error('Quota exceeded') }
  const result = run(courses[1])
  for (const storage of [null, blocked]) {
    const profile = new Profile(storage, courses, false)
    profile.saveSettings()
    profile.select(courses[1])
    assert.ok(profile.complete(result.rider, result.splits, result.trail))
    assert.equal(profile.persistent, false)
    assert.equal(profile.records.get(courses[1].id)?.time, result.rider.elapsed)
  }
})

test('run times round across the minute boundary without showing 60 seconds', () => {
  assert.equal(clock(0), '00:00.000')
  assert.equal(clock(59.9994), '00:59.999')
  assert.equal(clock(59.9998), '01:00.000')
  assert.equal(clock(68.052), '01:08.052')
})
