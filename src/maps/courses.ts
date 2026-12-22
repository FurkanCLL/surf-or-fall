import { buildCourse, type Layout } from '../game/courseBuilder'
import type { Course } from '../game/types'
import { sunsetBayLayout } from './sunset-bay/course'
import { snowlineLayout } from './snowline/course'
import { redMesaLayout } from './red-mesa/course'
import { skylineLayout } from './skyline/course'
import { bloomLayout } from './bloom/course'
import { polarNightLayout } from './polar-night/course'
import { breakwaterLayout } from './breakwater/course'
import { avalancheLayout } from './avalanche/course'
import { dryRiverLayout } from './dry-river/course'
import { nightShiftLayout } from './night-shift/course'
import { toriiPassLayout } from './torii-pass/course'
import { iceShelfLayout } from './ice-shelf/course'
import { cloudspireLayout } from './cloudspire/course'
import { goldenFields } from './golden-fields/course'
import { typhoonLayout } from './typhoon/course'
import { blackDiamondLayout } from './black-diamond/course'
import { viperCanyonLayout } from './viper-canyon/course'
import { overdriveLayout } from './overdrive/course'
import { roninLayout } from './ronin/course'
import { eventideLayout } from './eventide/course'
import { groveLayout } from './moonveil/course'
import { venice } from './venice/course'
import { paperWorld } from './paper-world/course'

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
