// The silver target rewards some active input. Gold takes a faster line.
// Keep these independent of player records so different runs are comparable.
const targets: Record<string, [silver: number, gold: number]> = {
  'sunset-bay': [35, 32],
  snowline: [36, 33],
  'red-mesa': [40, 37],
  skyline: [36, 31],
  bloom: [42, 39],
  'polar-night': [42, 37],
  breakwater: [41, 37],
  avalanche: [43, 38.5],
  'dry-river': [45, 40],
  'night-shift': [47, 42],
  'torii-pass': [47, 41],
  'ice-shelf': [51, 46],
  typhoon: [51, 46],
  'black-diamond': [51, 45],
  'viper-canyon': [56, 51],
  overdrive: [57, 51],
  ronin: [59, 53],
  eventide: [68, 61],
  cloudspire: [114, 97],
  moonveil: [115, 98],
}

export function medal(id: string, elapsed: number) {
  const [silver,gold] = targets[id]
  // Use the time on the results screen, rounded to the same millisecond.
  const time = Math.round(elapsed*1000)/1000
  if (time <= gold) return { rank:'Gold' }
  if (time <= silver) return { rank:'Silver', next:'Gold', target:gold }
  return { rank:'Bronze', next:'Silver', target:silver }
}
