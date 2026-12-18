import type { Controls } from '../game/types'
import { el } from './menu'

const clamp = (n: number) => Math.min(1,Math.max(-1,n))

export class Input {
  private keys = new Set<string>()
  private jump = false
  private turn = 0
  private pump = 0
  private pointer: number | null = null

  constructor() {
    const pad = el('pad')
    const hud = el('hud')
    const stick = el('stick')
    let x = 0, y = 0, range = 1

    // Pointer capture keeps a swipe alive beyond the small on-screen pad.
    const move = (event: PointerEvent) => {
      if (event.pointerId !== this.pointer) return
      this.turn = clamp((event.clientX-x)/range)
      this.pump = clamp((y-event.clientY)/range)
      const reach = 31/Math.max(1,Math.hypot(this.turn,this.pump))
      stick.style.transform = `translate(${reach*this.turn}px,${-reach*this.pump}px)`
    }
    hud.onpointerdown = event => {
      if (hud.classList.contains('watching')) return
      if (event.button !== 0 || this.pointer !== null) return
      const target = event.target as Element
      if (target.closest('button')) return
      const touch = event.pointerType !== 'mouse'
      const rect = pad.getBoundingClientRect()
      if (touch && rect.width && !pad.contains(target)) return
      x = touch && rect.width ? rect.left + rect.width/2 : event.clientX
      y = touch && rect.width ? rect.top + rect.height/2 : event.clientY
      range = touch ? 35 : 100
      this.pointer = event.pointerId
      hud.setPointerCapture(event.pointerId)
      move(event)
    }
    hud.onpointermove = move
    // A click without a drag is a jump. Let the player keep steering by
    // holding the mouse down without triggering a jump on release.
    hud.onpointerup = event => {
      if (event.pointerId === this.pointer && event.pointerType === 'mouse' &&
          Math.hypot(event.clientX-x,event.clientY-y) < 6) this.jump = true
    }
    hud.onlostpointercapture = event => {
      if (this.pointer === event.pointerId) this.resetPointer()
    }
    el('jump').onpointerdown = () => { this.jump = true }
    el('jump').onclick = event => { if (!event.detail) this.jump = true }
    window.addEventListener('keyup',event => this.keys.delete(event.code))
  }

  private resetPointer() {
    this.pointer = null
    this.turn = this.pump = 0
    el('stick').style.transform = ''
  }

  clear() {
    this.keys.clear()
    this.jump = false
    this.resetPointer()
  }

  press(code: string) {
    this.keys.add(code)
    if (code === 'Space') this.jump = true
  }

  read(): Controls {
    const pressed = (key: string,arrow: string) => Number(this.keys.has(key) || this.keys.has(arrow))
    const turn = pressed('KeyD','ArrowRight') - pressed('KeyA','ArrowLeft')
    const pump = pressed('KeyW','ArrowUp') - pressed('KeyS','ArrowDown')
    const jump = this.jump
    this.jump = false
    return {turn:turn || this.turn, pump:pump || this.pump, jump}
  }
}
