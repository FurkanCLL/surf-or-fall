import click from './assets/sound_effects/click-sound.wav?inline'
import launch from './assets/sound_effects/start-run.wav?inline'
import './ui/styles.css'
import { Ride, STEP } from './game/ride'
import { Profile, recordPoint } from './game/profile'
import { courses } from './game/courses'
import { pilot } from './game/pilot'
import { CourseOrder } from './game/order'
import { revealPlayer, showResult, startHud, updateHud } from './ui/race'
import type { Course } from './game/types'
import { Sound } from './sound'
import { Input } from './ui/input'
import { bindMenu, dialog, el, notify, paintSelection } from './ui/menu'
import { View } from './world/view'

function storage() {
  try { return window.localStorage } catch { return null }
}

const canvas = el('world') as HTMLCanvasElement
const profile = new Profile(storage(),courses,matchMedia('(prefers-reduced-motion: reduce)').matches,
  matchMedia('(pointer:coarse)').matches)
const sound = new Sound({click,launch})
const order = new CourseOrder(courses)
const input = new Input()
const paused = dialog('paused')
const results = dialog('results')
const watching = el('view') as HTMLInputElement
const fpsMeter = el('fps-meter')
let view: View
let state: 'menu' | 'riding' | 'paused' | 'finished' = 'menu'
let ride: Ride
let splits: number[] = []
let trail: number[] = []
let accumulator = 0
let lastTime = 0
let frame = 0
let previewTimer = 0
let previewTime = 0
let fpsFrames = 0
let fpsStart = 0

function resetFps(now = performance.now()) {
  fpsFrames = 0
  fpsStart = now
  fpsMeter.textContent = ''
  fpsMeter.hidden = true
}

function syncFps() {
  if (!profile.settings.fps || state !== 'riding') fpsMeter.hidden = true
  else if (fpsMeter.textContent) fpsMeter.hidden = false
}

// The idle scene has a much lower frame budget than a run. Skip hidden
// windows and dialogs. No unattended render loop in reduced-motion mode.
function preview() {
  clearTimeout(previewTimer)
  if (state !== 'menu' || document.hidden || document.querySelector('dialog[open]')) return
  const moving = profile.settings.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches
  view.draw(moving ? previewTime : 0)
  if (moving) {
    const interval = profile.settings.quality==='Low' ? 100 : 66
    previewTimer = window.setTimeout(() => {
      previewTime += interval/1000
      preview()
    },interval)
  }
}

function nextCourse(dir: number) {
  return order.move(profile.course,dir)
}

function load(course: Course) {
  profile.select(course)
  view.load(course,profile.records.get(course.id)?.trail)
}

function home(course = profile.course) {
  cancelAnimationFrame(frame)
  if (state!=='menu') sound.stop()
  state = 'menu'
  paused.close()
  results.close()
  if (course !== profile.course) load(course)
  el('home').hidden = false
  el('hud').hidden = true
  resetFps()
  paintSelection(profile,order.shuffled)
  if (!document.hidden) sound.menu()
  preview()
}

function begin(course = profile.course) {
  cancelAnimationFrame(frame)
  clearTimeout(previewTimer)
  state = 'riding'
  paused.close()
  results.close()
  sound.unlock()
  if (course !== profile.course) load(course)
  ride = new Ride(course, watching.checked ? 'view' : 'play')
  input.clear()
  view.jumpIn()
  sound.start()
  trail = []
  if (ride.mode==='play') recordPoint(trail,ride)
  splits = []
  accumulator = 0
  el('home').hidden = true
  startHud(ride)
  el('hud').focus()
  view.draw(0,ride)
  lastTime = performance.now()
  resetFps(lastTime)
  frame = requestAnimationFrame(loop)
}

function pause() {
  if (state !== 'riding') return
  state = 'paused'
  cancelAnimationFrame(frame)
  input.clear()
  sound.pause()
  revealPlayer()
  fpsMeter.hidden = true
  paused.showModal()
}

function resume() {
  if (state !== 'paused') return
  state = 'riding'
  paused.close()
  // The dialog may restore focus to Pause. Space should jump on return.
  el('hud').focus()
  sound.unlock()
  sound.resume()
  revealPlayer()
  lastTime = performance.now()
  resetFps(lastTime)
  frame = requestAnimationFrame(loop)
}

function finish() {
  // Spectators never enter the results or persistence path. The playlist
  // wraps to the first course with the same automatic controls.
  if (ride.mode==='view') {
    begin(nextCourse(1))
    return
  }
  state = 'finished'
  input.clear()
  sound.cue('finish')
  sound.stop()
  const previous = profile.records.get(ride.course.id)
  if (profile.complete(ride,splits,trail)) view.setTrail(trail)
  el('hud').hidden = true
  resetFps()
  showResult(ride,order.peek(ride.course),profile,previous?.time)
}

function tick() {
  const { grounded, boosts, falling } = ride
  const auto = ride.mode === 'view'
  ride.step(auto ? pilot(ride) : input.read())
  if (!falling && ride.falling) sound.cue('fall')
  if (falling && !ride.falling) {
    // The failed attempt has no place in a saved line. Leave music running
    // through the reset so the opening bars don't repeat on every miss.
    trail = []
    splits = []
    input.clear()
    view.jumpIn()
  } else if (!grounded && ride.grounded) sound.cue('land')
  if (ride.boosts > boosts) {
    sound.cue('boost')
    view.kick()
  }
  if (!auto && !ride.falling) {
    if (ride.checkpoint > splits.length) splits.push(ride.elapsed)
    recordPoint(trail,ride)
  }
}

function loop(now: number) {
  if (state !== 'riding') return
  const dt = Math.max(0,Math.min((now-lastTime)/1000,.25))
  lastTime = now
  accumulator += dt
  while (accumulator >= STEP && !ride.finished) {
    tick()
    accumulator -= STEP
  }
  sound.tick(ride)
  updateHud(ride)
  if (profile.settings.fps) {
    fpsFrames++
    const span = now - fpsStart
    if (span >= 250) {
      fpsMeter.textContent = Math.round(fpsFrames * 1000 / span) + ' FPS'
      fpsMeter.hidden = false
      fpsFrames = 0
      fpsStart = now
    }
  } else if (!fpsMeter.hidden) {
    fpsMeter.hidden = true
  }
  view.draw(ride.elapsed,ride,dt)
  if (ride.finished) finish()
  else frame = requestAnimationFrame(loop)
}

function controls() {
  bindMenu(profile,sound,choice => home(order.choose(profile.course,choice)),() => {
    syncFps()
    view.refreshQuality()
    redraw()
  })
  // A mode change only sets up the next launch. Native radio buttons keep
  // the arrow-key behaviour predictable for keyboard users.
  document.querySelectorAll('dialog').forEach(box=>box.addEventListener('close',preview))
  const mode = el('mode')
  const syncMode = () => {
    el('launch').textContent = watching.checked ? 'Watch' : 'Surf'
    el('home').classList.toggle('view-selected',watching.checked)
  }
  mode.onchange = syncMode
  syncMode()
  el('hud').addEventListener('pointermove',revealPlayer)
  el('hud').addEventListener('pointerdown',revealPlayer)
  el('skip').onclick = () => begin(nextCourse(1))
  el('surf').onclick = () => begin()
  el('prev').onclick = () => home(nextCourse(-1))
  el('next').onclick = () => home(nextCourse(1))
  el('pause').onclick = pause
  el('resume').onclick = resume
  el('restart').onclick = el('again').onclick = () => begin()
  el('quit').onclick = el('leave').onclick = () => { home(); el('surf').focus() }
  el('advance').onclick = () => begin(nextCourse(1))
  paused.onclose = () => { if (state==='paused' && !paused.open) resume() }
  results.onclose = () => { if (state==='finished' && !results.open) home() }

  window.addEventListener('keydown',event => {
    if (event.ctrlKey || event.altKey || event.metaKey || document.querySelector('dialog[open]')) return
    const key = event.code
    if (state==='menu') {
      if (event.repeat) return
      if (mode.contains(event.target as Node) && key.startsWith('Arrow')) return
      if (key==='Enter' && mode.contains(event.target as Node)) el('surf').click()
      if (key==='ArrowLeft' || key==='ArrowRight') home(nextCourse(key==='ArrowRight'?1:-1))
      if (key==='Space' && !(event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible'))) {
        event.preventDefault()
        el('surf').click()
      }
    } else if (state==='riding') {
      if (key==='Escape' || key==='KeyP') {
        event.preventDefault()
        if (!event.repeat) pause()
      } else if (ride.mode==='view' && key==='ArrowRight' && !event.repeat) begin(nextCourse(1))
      else if (key==='KeyR' && !event.repeat) begin()
      else if (ride.mode==='play' && (key==='Space' || key==='ArrowLeft' || key==='ArrowRight' || key==='KeyA' || key==='KeyD')) {
        if (key==='Space' && event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible')) return
        event.preventDefault()
        if (!event.repeat) input.press(key)
      }
    }
  })
  // A visible View window can keep playing beside another app. Suspend
  // background tabs without asking a spectator to resume on every return.
  window.addEventListener('blur',() => { if (ride?.mode==='play') pause() })
  document.addEventListener('visibilitychange',() => {
    sound.visibility(document.hidden)
    if (state==='riding' && ride.mode==='view') {
      if (document.hidden) {
        cancelAnimationFrame(frame)
        sound.pause()
      } else {
        sound.resume()
        lastTime = performance.now()
        frame = requestAnimationFrame(loop)
      }
    } else if (document.hidden) pause()
    if (state==='menu') {
      if (document.hidden) sound.stop()
      else sound.menu()
      preview()
    }
  })
  // Browsers may keep the audio context suspended until the first gesture.
  for (const kind of ['pointerdown','keydown'] as const) {
    document.addEventListener(kind,() => sound.unlock(),{capture:true})
  }
  window.addEventListener('resize',() => { view.resize(); redraw() })
}

function redraw() {
  if (state==='menu') preview()
  else view.draw(ride.elapsed,ride)
}

el('reload').onclick = () => window.location.reload()
canvas.addEventListener('webglcontextlost',event => {
  event.preventDefault()
  pause()
  notify('Graphics interrupted. Waiting for the browser to reconnect.')
})
canvas.addEventListener('webglcontextrestored',() => requestAnimationFrame(redraw))

if (canvas.getContext('webgl2',{antialias:false,powerPreference:'high-performance'})) {
  view = new View(canvas,profile.settings)
  controls()
  load(profile.course)
  home()
} else el('failure').hidden = false
