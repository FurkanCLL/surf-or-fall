import type { Course } from '../game/types'
import type { Ride } from '../game/ride'
import { clock, type Profile } from '../game/profile'
import { medal } from '../game/medals'
import { icon } from './icons'
import { coverFor, dialog, el } from './menu'

const hud = el('hud')
const timer = el('timer')
const progress = el('progress')
const speed = el('speed')
const wipe = el('wipe')
const attempt = el('attempt')
const runName = el('run-name')
const skipBtn = el('skip')
let watchUntil = 0
let lastTimer = ''
let lastSpeed = ''
let lastFraction = ''
let lastPercent = ''
let lastCinema = false
let lastFalling = false

export function revealPlayer() {
  // Reveal controls on a touch or mouse movement, then leave the view clear.
  watchUntil = performance.now()+3000
  if (lastCinema) {
    hud.classList.remove('cinema')
    lastCinema = false
  }
}

export function startHud(ride: Ride) {
  hud.hidden = false
  lastTimer = ''
  lastSpeed = ''
  lastFraction = ''
  lastPercent = ''
  lastCinema = false
  lastFalling = false
  hud.classList.remove('falling', 'cinema')
  wipe.hidden = true
  hud.classList.toggle('watching',ride.mode==='view')
  skipBtn.hidden = ride.mode!=='view'
  revealPlayer()
  runName.textContent = ride.course.name
  updateHud(ride)
}

export function updateHud(ride: Ride) {
  if (ride.mode === 'view') {
    const cinema = performance.now() > watchUntil
    if (cinema !== lastCinema) {
      lastCinema = cinema
      hud.classList.toggle('cinema', cinema)
    }
    return
  }
  const timeText = clock(ride.elapsed)
  if (timeText !== lastTimer) {
    lastTimer = timeText
    timer.textContent = timeText
  }
  const speedText = String(Math.round(ride.speed*3.6))
  if (speedText !== lastSpeed) {
    lastSpeed = speedText
    speed.textContent = speedText
  }
  const fraction = ride.s / ride.course.length
  const fractionText = String(fraction)
  if (fractionText !== lastFraction) {
    lastFraction = fractionText
    progress.style.setProperty('--fraction', fractionText)
  }
  const percent = String(Math.floor(fraction*100))
  if (percent !== lastPercent) {
    lastPercent = percent
    progress.setAttribute('aria-valuenow', percent)
  }
  // Freeze the attempt time on impact. View never enters this state.
  const falling = Boolean(ride.falling)
  if (falling !== lastFalling) {
    lastFalling = falling
    hud.classList.toggle('falling', falling)
    wipe.hidden = !falling
    if (ride.falling) attempt.textContent = clock(ride.elapsed-ride.falling)
  }
}

export function showResult(ride: Ride, next: Course, profile: Profile, previous?: number) {
  const {course, elapsed} = ride
  const score = medal(course,elapsed)
  const best = profile.records.get(course.id)!
  const improved = previous !== undefined && elapsed < previous
  const art = el('result-art') as HTMLImageElement
  art.src = coverFor(course)
  el('result-name').textContent = course.name
  el('award').dataset.rank = score.rank
  el('medal').innerHTML = icon('trophy')+'<b>'+score.rank+'</b>'
  el('target').textContent = score.target ? score.next+' at '+clock(score.target) : ''
  el('total').textContent = clock(elapsed)
  el('record').textContent = !profile.persistent ? 'Saved for this session only' :
    improved ? 'New best · '+(previous-elapsed).toFixed(3)+'s faster' :
    previous === undefined ? 'First personal best' : 'Personal best  '+clock(best.time)
  el('peak').textContent = Math.round(ride.peak*3.6)+' km/h'
  el('boosts').textContent = ride.boosts+' / '+course.boosts.length
  el('falls').textContent = String(ride.falls)
  el('next-name').innerHTML = next.name+icon('next')
  dialog('results').showModal()
}
