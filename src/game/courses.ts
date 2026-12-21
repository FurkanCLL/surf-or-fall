import { buildCourse, type Layout } from './courseBuilder'
import { sunsetBayLayout } from '../maps/sunset-bay/course'
import { snowlineLayout } from '../maps/snowline/course'
import { redMesaLayout } from '../maps/red-mesa/course'
import { skylineLayout } from '../maps/skyline/course'
import { bloomLayout } from '../maps/bloom/course'
import { polarNightLayout } from '../maps/polar-night/course'
import { breakwaterLayout } from '../maps/breakwater/course'
import { avalancheLayout } from '../maps/avalanche/course'
import { dryRiverLayout } from '../maps/dry-river/course'
import { nightShiftLayout } from '../maps/night-shift/course'
import { toriiPassLayout } from '../maps/torii-pass/course'
import { iceShelfLayout } from '../maps/ice-shelf/course'
import { cloudspireLayout } from '../maps/cloudspire/course'
import { goldenFields } from '../maps/golden-fields/course'
import { typhoonLayout } from '../maps/typhoon/course'
import { blackDiamondLayout } from '../maps/black-diamond/course'
import { viperCanyonLayout } from '../maps/viper-canyon/course'
import { overdriveLayout } from '../maps/overdrive/course'
import { roninLayout } from '../maps/ronin/course'
import { eventideLayout } from '../maps/eventide/course'
import { groveLayout } from '../maps/moonveil/course'
import { venice } from '../maps/venice/course'
import { paperWorld } from '../maps/paper-world/course'
import type { Course } from './types'

const layouts: Layout[] = [
  sunsetBayLayout,
  snowlineLayout,
  redMesaLayout,
  skylineLayout,
  bloomLayout,
  polarNightLayout,
  breakwaterLayout,
  avalancheLayout,
  dryRiverLayout,
  nightShiftLayout,
  toriiPassLayout,
  iceShelfLayout,
  typhoonLayout,
  blackDiamondLayout,
  viperCanyonLayout,
  overdriveLayout,
  roninLayout,
  eventideLayout,
  cloudspireLayout,
  groveLayout,
  venice,
  goldenFields,
  paperWorld,
]

// One order for the picker, menu arrows, results and spectator playlist.
const rank = { Easy: 0, Medium: 1, Hard: 2 }
export const courses: Course[] = layouts
  .sort((a, b) => rank[a.grade] - rank[b.grade])
  .map(buildCourse)
