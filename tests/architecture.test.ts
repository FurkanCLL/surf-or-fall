import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { DataTexture, Mesh, RedFormat } from 'three'
import { courses } from '../src/maps/courses'
import { getMapWorld, mapWorlds } from '../src/maps/worlds'
import { Landscape } from '../src/world/env/kit'
import { makeScenery } from '../src/world/scenery'

const root = resolve(import.meta.dirname, '..')

function listTsFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) out.push(...listTsFiles(full))
    else if (entry.endsWith('.ts')) out.push(full)
  }
  return out
}

function rel(file: string) {
  return file.slice(root.length + 1).replaceAll('\\', '/')
}

test('courses and mapWorlds have an exact 1:1 registration', () => {
  const courseIds = new Set(courses.map(c => c.id))
  const worldIds = new Set(mapWorlds.keys())
  assert.equal(courseIds.size, courses.length, 'duplicate course IDs')
  for (const id of courseIds) {
    assert.ok(worldIds.has(id), `missing MapWorld for course "${id}"`)
  }
  for (const id of worldIds) {
    assert.ok(courseIds.has(id), `orphan MapWorld "${id}" has no Course`)
  }
})

test('every course declares valid medals, glow, and scenery budget', () => {
  for (const course of courses) {
    const world = getMapWorld(course.id)
    assert.ok(Array.isArray(course.medals) && course.medals.length === 2, `${course.id} medals`)
    const [silver, gold] = course.medals
    assert.ok(Number.isFinite(silver) && Number.isFinite(gold) && gold > 0 && gold < silver,
      `${course.id} invalid medals [${silver}, ${gold}]`)
    assert.equal(typeof course.glow, 'number', `${course.id} missing glow`)
    assert.equal(course.glow, world.palette.light, `${course.id} glow must match palette.light`)
    assert.ok(course.budget, `${course.id} missing budget`)
    assert.ok(Number.isInteger(course.budget.triangles) && course.budget.triangles > 0, `${course.id} budget.triangles`)
    assert.ok(Number.isInteger(course.budget.batches) && course.budget.batches > 0, `${course.id} budget.batches`)
  }
})

test('simulation, course definitions, and UI stay free of three and src/world imports', () => {
  const pureFiles = [
    ...listTsFiles(join(root, 'src', 'game')),
    ...listTsFiles(join(root, 'src', 'ui')),
    join(root, 'src', 'maps', 'courses.ts'),
    ...readdirSync(join(root, 'src', 'maps'))
      .filter(name => statSync(join(root, 'src', 'maps', name)).isDirectory())
      .map(name => join(root, 'src', 'maps', name, 'course.ts')),
  ]
  const forbidden = /(?:from|import)\s+['"](?:three(?:\/[^'"]*)?|[^'"]*\/world(?:\/[^'"]*)?)['"]/
  for (const file of pureFiles) {
    const text = readFileSync(file, 'utf8')
    assert.ok(!forbidden.test(text), `${rel(file)} must not import three or src/world`)
  }
})

test('core world, game, UI and env systems contain no hardcoded course IDs or theme switches', () => {
  const coreFiles = [
    ...listTsFiles(join(root, 'src', 'game')),
    ...listTsFiles(join(root, 'src', 'ui')),
    ...listTsFiles(join(root, 'src', 'world')),
    join(root, 'src', 'main.ts'),
    join(root, 'src', 'sound.ts'),
  ]
  const ids = courses.map(c => c.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  const quotedId = new RegExp(`['"\`](?:${ids})['"\`]`)
  for (const file of coreFiles) {
    const text = readFileSync(file, 'utf8')
    assert.ok(!quotedId.test(text), `${rel(file)} contains a hardcoded course ID literal`)
    assert.ok(!/course\.theme\b/.test(text), `${rel(file)} references course.theme`)
  }
})

test('map modules do not import sibling map modules', () => {
  const mapRoot = join(root, 'src', 'maps')
  const mapDirs = readdirSync(mapRoot).filter(name => statSync(join(mapRoot, name)).isDirectory())
  const siblingRef = new RegExp(`from\\s+['"]\\.\\.\\/(?:${mapDirs.map(d => d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?:\\/[^'"]*)?['"]`)
  for (const dir of mapDirs) {
    for (const file of listTsFiles(join(mapRoot, dir))) {
      const text = readFileSync(file, 'utf8')
      assert.ok(!siblingRef.test(text), `${rel(file)} imports a sibling map module`)
    }
  }
})

test('source files contain no legacy variant references', () => {
  const files = listTsFiles(join(root, 'src'))
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    assert.ok(!/\.variant\b/.test(text), `${rel(file)} references .variant`)
    assert.ok(!/\breadonly\s+variant\b/.test(text), `${rel(file)} declares readonly variant`)
  }
})

test('Landscape.onDispose and functional SurfaceFinishSpec onDispose are collected and invoked', () => {
  const sample = courses[0]
  const grain = new DataTexture(new Uint8Array(4), 2, 2, RedFormat)
  let sceneryDisposed = 0
  let finishDisposed = 0
  const group = makeScenery(sample, grain, {
    palette: getMapWorld(sample.id).palette,
    surfaceFinish(_mat, _course, _grain, onDispose) {
      onDispose?.(() => { finishDisposed++ })
    },
    buildScenery(b) {
      b.onDispose(() => { sceneryDisposed++ })
      b.box([0, 0, 0], 1, 1, 1, 0xffffff)
    },
  })
  const disposers = group.userData.disposers as Array<() => void>
  assert.ok(Array.isArray(disposers) && disposers.length === 2)
  assert.equal(finishDisposed, 0)
  assert.equal(sceneryDisposed, 0)
  for (const fn of disposers) fn()
  assert.equal(finishDisposed, 1)
  assert.equal(sceneryDisposed, 1)
  grain.dispose()
})

test('TypeScript sources and tests contain no em dashes', () => {
  const dirs = ['src/maps', 'src/world', 'src/game', 'src/ui', 'tests']
  for (const dir of dirs) {
    for (const file of listTsFiles(join(root, dir))) {
      const text = readFileSync(file, 'utf8')
      assert.ok(!text.includes('\u2014'), `${rel(file)} contains an em dash (U+2014)`)
    }
  }
})

test('custom onBeforeCompile from functional surfaceFinish is preserved', () => {
  const sample = courses[0]
  const grain = new DataTexture(new Uint8Array(4), 2, 2, RedFormat)
  const customHook = () => {}
  const group = makeScenery(sample, grain, {
    palette: getMapWorld(sample.id).palette,
    surfaceFinish(mat) {
      mat.onBeforeCompile = customHook
    },
    buildScenery(b) {
      b.box([0, 0, 0], 1, 1, 1, 0xffffff)
    },
  })
  const mesh = group.children[0] as Mesh
  const mat = mesh.material as { onBeforeCompile: unknown }
  assert.equal(mat.onBeforeCompile, customHook)
  grain.dispose()
})

test('soft geometry helpers produce finite vertices without advancing rand()', () => {
  const sample = courses[0]
  const ref = new Landscape(sample)
  const expectedRand = [ref.rand(), ref.rand(), ref.rand()]

  const b = new Landscape(sample)
  b.bevelBox([0, 0, 0], 4, 3, 4, 0xffffff)
  b.dome([8, 0, 0], 3, 2, 0xffcc88)
  b.canopy([16, 0, 0], 3, 4, 0x44aa55)
  b.terrace([26, 0, 0], 5, 4, 2, 0x66bb55, 0x887755)
  b.arch([38, 0, 0], 4, 6, 1, 2, 0.3, 0xdddddd)
  assert.deepEqual([b.rand(), b.rand(), b.rand()], expectedRand)

  b.section()
  assert.equal(b.group.children.length, 1)
  const pos = (b.group.children[0] as Mesh).geometry.getAttribute('position')
  assert.ok(pos.count > 0)
  for (let i = 0; i < pos.count; i++) {
    assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)))
  }
})
