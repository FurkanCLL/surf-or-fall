// Share the same strokes between touch controls, dialogs and the HUD.
const paths = {
  play: '<path fill="currentColor" d="M5 4.7A1.7 1.7 0 0 1 7.6 3.2l12.1 7.3a1.75 1.75 0 0 1 0 3L7.6 20.8A1.7 1.7 0 0 1 5 19.3Z"/>',
  pause: '<path d="M8.5 5v14m7-14v14" stroke-width="4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  next: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
  shrink:'<path d="M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5"/>',
  sound:'<path d="M3 9h3l5-4v14l-5-4H3Zm12-.5q3 3.5 0 7m3-10q6 6.5 0 13"/>',
  muted:'<path d="M3 9h3l5-4v14l-5-4H3Zm12 0 6 6m-6 0 6-6"/>',
  settings:'<circle cx="12" cy="12" r="3.3"/><path d="m9.9 2-.7 2.4-1.6.9-2.4-.5-2.1 3.6 1.7 1.9v3.4l-1.7 1.9 2.1 3.6 2.4-.5 1.6.9.7 2.4h4.2l.7-2.4 1.6-.9 2.4.5 2.1-3.6-1.7-1.9v-3.4l1.7-1.9-2.1-3.6-2.4.5-1.6-.9-.7-2.4Z"/>',
  keyboard:'<rect x="1.5" y="5" width="21" height="14" rx="2.5"/><path d="M5.5 9h.1M9.8 9h.1M14 9h.1M18.3 9h.1m-13 3h.1M9.8 12h.1M14 12h.1M18.3 12h.1M8 15.3h8"/>',
  close:'<path d="M6 6l12 12M6 18 18 6"/>',
  restart:'<path d="M3 5v6h6m-6 0a9 9 0 1 1 2.2 7"/>',
  jump:'<path d="M5 12l7-7 7 7m-14 7 7-7 7 7"/>',
  route:'<circle cx="6" cy="17.5" r="2.6"/><circle cx="18" cy="6.5" r="2.6"/><path d="M9 17.5h8.5a2.75 2.75 0 0 0 0-5.5h-11a2.75 2.75 0 0 1 0-5.5H15"/>',
  home:'<path d="m3 10 9-7 9 7v11h-7v-7h-4v7H3z"/>',
  trophy:'<path d="M7 3h10v6a5 5 0 0 1-10 0Zm0 2H2q0 7 5.5 7m9-7H22q0 7-5.5 7M12 14v6m-5 1h10"/>',
  flag:'<path d="M5 21V4C8 0 16 8 20 4v10c-4 4-12-4-15 0"/>',
}

export function icon(name: keyof typeof paths) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`
}

export function paintIcons() {
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach(button => {
    button.insertAdjacentHTML('afterbegin',icon(button.dataset.icon as keyof typeof paths))
  })
}
