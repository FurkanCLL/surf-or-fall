import type { MapWorld } from '../world/types'
import { legacyWorld } from './legacyBridge'
import { snowlineWorld } from './snowline/world'
import { veniceWorld } from './venice/world'
import { paperWorldWorld } from './paper-world/world'

export const mapWorlds = new Map<string, MapWorld>()

export function registerMapWorld(id: string, world: MapWorld) {
  mapWorlds.set(id, world)
}

registerMapWorld('snowline', snowlineWorld)
registerMapWorld('venice', veniceWorld)
registerMapWorld('paper-world', paperWorldWorld)

export function getMapWorld(id: string): MapWorld {
  const registered = mapWorlds.get(id)
  if (registered) return registered
  const legacy = legacyWorld(id)
  if (legacy) return legacy
  throw new Error(`No MapWorld registered for course "${id}"`)
}
