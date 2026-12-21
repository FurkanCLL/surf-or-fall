import type { MapWorld } from '../world/types'
import { legacyWorld } from './legacyBridge'
import { sunsetBayWorld } from './sunset-bay/world'
import { snowlineWorld } from './snowline/world'
import { redMesaWorld } from './red-mesa/world'
import { polarNightWorld } from './polar-night/world'
import { breakwaterWorld } from './breakwater/world'
import { avalancheWorld } from './avalanche/world'
import { dryRiverWorld } from './dry-river/world'
import { iceShelfWorld } from './ice-shelf/world'
import { typhoonWorld } from './typhoon/world'
import { blackDiamondWorld } from './black-diamond/world'
import { viperCanyonWorld } from './viper-canyon/world'
import { eventideWorld } from './eventide/world'
import { veniceWorld } from './venice/world'
import { paperWorldWorld } from './paper-world/world'

export const mapWorlds = new Map<string, MapWorld>()

export function registerMapWorld(id: string, world: MapWorld) {
  mapWorlds.set(id, world)
}

registerMapWorld('sunset-bay', sunsetBayWorld)
registerMapWorld('snowline', snowlineWorld)
registerMapWorld('red-mesa', redMesaWorld)
registerMapWorld('polar-night', polarNightWorld)
registerMapWorld('breakwater', breakwaterWorld)
registerMapWorld('avalanche', avalancheWorld)
registerMapWorld('dry-river', dryRiverWorld)
registerMapWorld('ice-shelf', iceShelfWorld)
registerMapWorld('typhoon', typhoonWorld)
registerMapWorld('black-diamond', blackDiamondWorld)
registerMapWorld('viper-canyon', viperCanyonWorld)
registerMapWorld('eventide', eventideWorld)
registerMapWorld('venice', veniceWorld)
registerMapWorld('paper-world', paperWorldWorld)

export function getMapWorld(id: string): MapWorld {
  const registered = mapWorlds.get(id)
  if (registered) return registered
  const legacy = legacyWorld(id)
  if (legacy) return legacy
  throw new Error(`No MapWorld registered for course "${id}"`)
}
