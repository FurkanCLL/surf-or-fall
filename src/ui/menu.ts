import type { Course } from '../game/types'
import { courses } from '../game/courses'
import { medal } from '../game/medals'
import { clock, type Profile, type Quality } from '../game/profile'
import type { Sound } from '../sound'
import { icon, paintIcons } from './icons'
import { paletteFor } from '../world/palette'

export const el = (id: string) => document.getElementById(id)!
export const dialog = (id: string) => el(id) as HTMLDialogElement
const field = (id: string) => el(id) as HTMLInputElement
// The double-click edition embeds its thumbnails. Hosted copies load normal URLs.
const embedded = document.getElementById('embedded-maps')
const previews: Record<string,string> = embedded ? JSON.parse(embedded.textContent!) : {}
export const coverFor = (course: Course) => previews[course.id] ?? `${import.meta.env.BASE_URL}maps/${course.id}.jpg`
const grade = (course: Course) =>
  `<i class="grade" data-grade="${course.grade}" aria-hidden="true"><b></b><b></b><b></b></i>${course.grade}`

export function notify(message: string) {
  const box = el('status')
  box.textContent = message
  setTimeout(() => { if (box.textContent === message) box.textContent = '' },4000)
}

function openLibrary(profile: Profile, select: (course?: Course) => void) {
  const grid = el('map-grid')
  const filters = el('filters')
  filters.replaceChildren()
  function filter(level: string) {
    for (const button of filters.querySelectorAll('button')) {
      button.setAttribute('aria-pressed',String(level===button.textContent))
    }
    grid.replaceChildren()
    if (level==='All') {
      // The shuffled choice has its own artwork and is never a scored course.
      const random = document.createElement('button')
      random.id = 'shuffle'
      random.setAttribute('aria-pressed',String(!el('shuffle-off').hidden))
      const slices = [courses[0], courses[3], courses[courses.length-1]]
      random.innerHTML = slices.map(c=>'<img alt="" src="'+coverFor(c)+'">').join('') +
        '<span>'+icon('shuffle')+'Random</span>'
      random.onclick = () => {
        dialog('library').close()
        select(el('shuffle-off').hidden ? undefined : profile.course)
        el('surf').focus()
      }
      const item = document.createElement('li')
      item.append(random)
      grid.append(item)
    }
    for (const course of courses) {
      if (level !== 'All' && level !== course.grade) continue
      const item = document.createElement('li')
      const button = document.createElement('button')
      button.className = 'card'
      const best = profile.records.get(course.id)
      if (course === profile.course) button.setAttribute('aria-current','true')
      // All strings here come from authored courses or formatted numbers.
      const cover = coverFor(course)
      button.innerHTML = `<img src="${cover}" alt="" width="512" height="288">
        <b>${course.name}</b><span>${grade(course)}</span>
        ${best ? '<span class="record" data-rank="'+medal(course.id,best.time).rank+'">'+icon('trophy')+clock(best.time)+'</span>' : ''}`
      if (best) button.setAttribute('aria-label',course.name+', '+medal(course.id,best.time).rank+', '+clock(best.time))
      button.onclick = () => {
        dialog('library').close()
        select(course)
        el('surf').focus()
      }
      item.append(button)
      grid.append(item)
    }
    grid.scrollTop = 0
  }
  for (const label of ['All','Easy','Medium','Hard']) {
    const button = document.createElement('button')
    button.textContent = label
    button.onclick = () => filter(label)
    filters.append(button)
  }
  filter('All')
  dialog('library').showModal()
  grid.scrollTop = 0
}

export function paintSelection(profile: Profile, random: boolean) {
  const {course,records} = profile
  // Carry the current sky's light onto the edges of the title lettering.
  const {light} = paletteFor(course)
  el('home').style.setProperty('--glow','#'+light.toString(16).padStart(6,'0'))
  el('title').textContent = course.name
  el('difficulty').innerHTML = grade(course)
  el('shuffle-off').hidden = !random
  el('index').textContent = String(courses.indexOf(course)+1).padStart(2,'0')
  el('count').textContent = String(courses.length)
  const best = records.get(course.id)
  el('personal').hidden = !best
  el('personal').innerHTML = best ? icon('trophy') + clock(best.time) : ''
  el('personal').dataset.rank = best ? medal(course.id,best.time).rank : ''
  const details = el('title').parentElement!
  details.classList.remove('reveal')
  void details.offsetWidth
  details.classList.add('reveal')
}

export function bindMenu(profile: Profile, sound: Sound, select: (course?: Course) => void, qualityChanged: () => void) {
  const settings = profile.settings
  paintIcons()
  const home = el('home')
  const brand = home.querySelector<HTMLImageElement>('.brand img')!
  brand.parentElement!.style.setProperty('--art','url("'+brand.src+'")')
  home.classList.toggle('animated',settings.motion)
  home.onpointermove = event => {
    if (!settings.motion || event.pointerType !== 'mouse') return
    const x = event.clientX/innerWidth-.5
    const y = event.clientY/innerHeight-.5
    brand.parentElement!.style.setProperty('--tilt',x*11+'deg')
    brand.parentElement!.style.setProperty('--lift',-y*9+'deg')
    brand.parentElement!.style.setProperty('--light',50+x*84+'%')
  }
  // Let people try the actual keys in the guide without starting a run.
  const keys = Array.from(el('keys').querySelectorAll('kbd'))
  const controls = dialog('controls')
  const aliases: Record<string,string> = { ArrowRight:'D',ArrowLeft:'A',ArrowDown:'S',ArrowUp:'W',Space:'Space' }
  const lightKey = (event: KeyboardEvent) => {
    const code = aliases[event.code] ?? event.code.replace('Key','')
    if (!keys.some(key=>key.textContent===code)) return
    if (event.code==='Space' && event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible')) return
    event.preventDefault()
    for (const key of keys) {
      if (key.textContent===code) key.classList.toggle('pressed',event.type==='keydown')
    }
  }
  controls.onkeydown = controls.onkeyup = lightKey
  controls.onclose = () => keys.forEach(key=>key.classList.remove('pressed'))
  document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(button => {
    button.onclick = () => button.closest('dialog')?.close()
  })
  document.addEventListener('click',event => {
    if (!(event.target instanceof Element) || !event.target.closest('button')) return
    sound.unlock()
    sound.cue('click')
  }, true)
  el('maps').onclick = () => openLibrary(profile,select)
  el('shuffle-off').onclick = () => { select(profile.course); el('maps').focus() }
  el('help').onclick = () => controls.showModal()
  el('options').onclick = el('pause-settings').onclick = () => dialog('settings').showModal()
  el('artist').onclick = async () => {
    dialog('credits').showModal()
    const credits = el('tracks')
    if (credits.textContent) return
    const local = document.getElementById('embedded-credits')
    try {
      credits.textContent = local ? JSON.parse(local.textContent!) : await fetch('./music/CREDITS.txt').then(r=>r.text())
    } catch {
      credits.textContent = 'Music by Nihilore · https://www.nihilore.com · CC BY 4.0'
    }
  }

  function mix() {
    const {muted,volume,music} = settings
    sound.setVolume(muted ? 0 : volume, muted ? 0 : music)
    el('mute').innerHTML = icon(muted ? 'muted' : 'sound')
    el('mute').setAttribute('aria-label', muted ? 'Unmute' : 'Mute')
  }
  mix()
  el('mute').onclick = () => {
    settings.muted = !settings.muted
    profile.saveSettings()
    mix()
  }

  for (const key of ['volume','music','fov'] as const) {
    const input = field(key)
    const factor = key === 'fov' ? 1 : 100
    const output = document.querySelector<HTMLOutputElement>(`output[for="${key}"]`)!
    input.value = String(settings[key]*factor)
    function update() {
      output.value = input.value + (factor===100 ? '%' : '°')
    }
    update()
    input.oninput = () => {
      settings[key] = input.valueAsNumber/factor
      if (key !== 'fov') {
        settings.muted = false
        mix()
      }
      update()
      profile.saveSettings()
    }
  }
  for (const key of ['motion','ghost'] as const) {
    const input = field(key)
    input.checked = settings[key]
    input.onchange = () => {
      settings[key] = input.checked
      if (key==='motion') {
        home.classList.toggle('animated',settings.motion)
        qualityChanged()
        if (!settings.motion) {
          for (const prop of ['--tilt','--lift','--light']) brand.parentElement!.style.removeProperty(prop)
        }
      }
      profile.saveSettings()
    }
  }
  const quality = el('quality') as HTMLSelectElement
  quality.value = settings.quality
  quality.onchange = () => {
    settings.quality = quality.value as Quality
    profile.saveSettings()
    qualityChanged()
  }

  const fullscreen = el('fullscreen')
  fullscreen.hidden = !document.fullscreenEnabled
  fullscreen.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { notify('Fullscreen is unavailable in this browser window.') }
  }
  document.addEventListener('fullscreenchange', () => {
    fullscreen.innerHTML = icon(document.fullscreenElement ? 'shrink':'expand')
    fullscreen.setAttribute('aria-label',document.fullscreenElement ? 'Exit fullscreen':'Enter fullscreen')
  })
}
