import type { MapWorld } from '../world/types'
import { sunsetBayWorld } from './sunset-bay/world'
import { snowlineWorld } from './snowline/world'
import { redMesaWorld } from './red-mesa/world'
import { skylineWorld } from './skyline/world'
import { bloomWorld } from './bloom/world'
import { polarNightWorld } from './polar-night/world'
import { breakwaterWorld } from './breakwater/world'
import { avalancheWorld } from './avalanche/world'
import { dryRiverWorld } from './dry-river/world'
import { nightShiftWorld } from './night-shift/world'
import { toriiPassWorld } from './torii-pass/world'
import { iceShelfWorld } from './ice-shelf/world'
import { cloudspireWorld } from './cloudspire/world'
import { goldenFieldsWorld } from './golden-fields/world'
import { typhoonWorld } from './typhoon/world'
import { blackDiamondWorld } from './black-diamond/world'
import { viperCanyonWorld } from './viper-canyon/world'
import { overdriveWorld } from './overdrive/world'
import { roninWorld } from './ronin/world'
import { eventideWorld } from './eventide/world'
import { moonveilWorld } from './moonveil/world'
import { veniceWorld } from './venice/world'
import { paperWorldWorld } from './paper-world/world'
import { brickBayWorld } from './brick-bay/world'
import { windvaleWorld } from './windvale/world'
import { clockworkWorld } from './clockwork/world'

export const mapWorlds = new Map<string, MapWorld>()

export function registerMapWorld(id: string, world: MapWorld) {
  mapWorlds.set(id, world)
}

registerMapWorld('sunset-bay', sunsetBayWorld)
registerMapWorld('snowline', snowlineWorld)
registerMapWorld('red-mesa', redMesaWorld)
registerMapWorld('skyline', skylineWorld)
registerMapWorld('bloom', bloomWorld)
registerMapWorld('polar-night', polarNightWorld)
registerMapWorld('brick-bay', brickBayWorld)
registerMapWorld('breakwater', breakwaterWorld)
registerMapWorld('avalanche', avalancheWorld)
registerMapWorld('dry-river', dryRiverWorld)
registerMapWorld('night-shift', nightShiftWorld)
registerMapWorld('torii-pass', toriiPassWorld)
registerMapWorld('ice-shelf', iceShelfWorld)
registerMapWorld('cloudspire', cloudspireWorld)
registerMapWorld('golden-fields', goldenFieldsWorld)
registerMapWorld('windvale', windvaleWorld)
registerMapWorld('typhoon', typhoonWorld)
registerMapWorld('black-diamond', blackDiamondWorld)
registerMapWorld('viper-canyon', viperCanyonWorld)
registerMapWorld('overdrive', overdriveWorld)
registerMapWorld('ronin', roninWorld)
registerMapWorld('eventide', eventideWorld)
registerMapWorld('moonveil', moonveilWorld)
registerMapWorld('venice', veniceWorld)
registerMapWorld('paper-world', paperWorldWorld)
registerMapWorld('clockwork', clockworkWorld)

export function getMapWorld(id: string): MapWorld {
  const registered = mapWorlds.get(id)
  if (registered) return registered
  throw new Error(`No MapWorld registered for course "${id}"`)
}
