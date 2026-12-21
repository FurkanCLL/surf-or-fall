import { buildCourse, type Layout } from './courseBuilder'
import { cloudLayout } from './cloud'
import { groveLayout } from './grove'
import { goldenFields, meadowCrossings } from './goldenFields'
import { sunsetBayLayout } from '../maps/sunset-bay/course'
import { snowlineLayout } from '../maps/snowline/course'
import { redMesaLayout } from '../maps/red-mesa/course'
import { polarNightLayout } from '../maps/polar-night/course'
import { breakwaterLayout } from '../maps/breakwater/course'
import { avalancheLayout } from '../maps/avalanche/course'
import { dryRiverLayout } from '../maps/dry-river/course'
import { iceShelfLayout } from '../maps/ice-shelf/course'
import { typhoonLayout } from '../maps/typhoon/course'
import { blackDiamondLayout } from '../maps/black-diamond/course'
import { viperCanyonLayout } from '../maps/viper-canyon/course'
import { eventideLayout } from '../maps/eventide/course'
import { venice } from '../maps/venice/course'
import { paperWorld } from '../maps/paper-world/course'
import type { Course } from './types'

// Keys are [distance, heading in degrees, elevation, bank in %, half-width].
// Author gaps, boosts and splits at fixed stations so changes to a bend don't
// silently move the racing line into a gap or change the split distances.
const layouts: Layout[] = [
  sunsetBayLayout,
  snowlineLayout,
  redMesaLayout,
  {
    id: 'skyline', name: 'Downtown', theme: 'city', grade: 'Easy', seed: 104,
    // Aligned boulevards. Pads alternate sides as the rider changes district.
    keys: [
      [0, 0, 60, -55, 11], [89, -37, 45, -72, 12], [166, -37, 41, -62, 11],
      [272, 35, 28, 58, 11], [367, 35, 43, 69, 11], [462, 0, 37, 38, 12],
      [571, 0, 50, -65, 10], [651, -42, 39, -72, 11], [714, -42, 34, -60, 12],
      [840, 41, 46, 65, 12], [929, 41, 39, 56, 11], [1030, -21, 33, -55, 11],
      [1110, -21, 42, -64, 12], [1205, 0, 28, -34, 13],
    ],
    gaps: [[102, 125], [348, 373], [564, 595], [712, 737], [861, 889], [1080, 1112]],
    pads: [[61, -.52], [193, .46, 14], [291, .52], [423, -.5], [512, -.44, 18], [669, .5], [808, .46], [953, -.5, 18], [1034, -.52], [1177, .45]],
    splits: [319, 620, 920],
  },
  {
    id: 'bloom', name: 'Cherry Blossoms', theme: 'sakura', grade: 'Easy', seed: 105,
    // Shallow first half, then two deep bowls around the ridge.
    keys: [
      [0, 0, 44, 58, 13], [97, 37, 35, 63, 13], [198, -33, 30, 45, 12],
      [287, -40, 40, -54, 11], [390, 24, 34, -67, 13], [501, 44, 39, 48, 12],
      [580, 14, 33, 55, 11], [698, -42, 48, -42, 13], [805, 23, 26, -76, 11],
      [930, 45, 52, 52, 12], [1078, -38, 28, 70, 11], [1154, -29, 37, 36, 12],
      [1233, 12, 44, -62, 11], [1330, 0, 30, -32, 13],
    ],
    gaps: [[132, 156], [303, 331], [547, 571], [704, 734], [944, 976], [1221, 1253]],
    pads: [[82, .44], [226, -.48], [390, -.53, 18], [498, .49], [627, .5], [798, -.47], [889, -.54], [1029, .46], [1139, .5, 22], [1292, -.48]],
    splits: [366, 663, 1047],
  },
  polarNightLayout,

  breakwaterLayout,
  avalancheLayout,
  dryRiverLayout,
  {
    id: 'night-shift', name: 'Tokyo', theme: 'city', grade: 'Medium', seed: 204,
    // Four offset rooftops reward short jumps before the long central avenue.
    keys: [
      [0, 0, 65, 66, 11], [72, 16, 52, 75, 10], [150, -31, 41, 55, 9.5],
      [240, 26, 31, -68, 10], [329, -28, 36, -56, 10], [437, 35, 29, 69, 10],
      [530, 0, 44, 75, 9], [673, 0, 50, -75, 10], [790, -55, 27, -57, 11],
      [887, -55, 32, 73, 10], [1036, 51, 53, 78, 10], [1139, 51, 45, -59, 10],
      [1256, -34, 29, -71, 9.5], [1350, -34, 31, 58, 10], [1443, 16, 43, 78, 11],
      [1545, 16, 27, -56, 9], [1660, 0, 35, -68, 11], [1720, 0, 31, -32, 12],
    ],
    gaps: [[86, 115], [187, 217], [291, 321], [407, 440], [687, 727], [903, 938], [1047, 1119, true], [1333, 1369], [1456, 1491], [1622, 1658]],
    pads: [[60, .54], [153, -.49], [253, .57], [369, -.52], [497, .6, 14], [569, .52, 22], [641, -.49], [781, -.5],
      [866, .51], [999, .62], [1167, -.52, 18], [1255, .47], [1422, .56], [1534, -.61], [1593, -.53], [1695, .55]],
    splits: [343, 658, 1024, 1393],
  },
  {
    id: 'torii-pass', name: 'Temples', theme: 'sakura', grade: 'Medium', seed: 205,
    // A winding ascent to the shrine, then a descending slalom on the other side.
    keys: [
      [0, 0, 45, -61, 11], [86, -39, 28, -73, 10], [208, 43, 38, 56, 10],
      [280, 34, 33, 82, 11], [372, -29, 45, 54, 10], [462, -46, 49, -68, 10],
      [554, 20, 42, -73, 10], [659, 55, 55, 46, 9.5], [767, -24, 49, 72, 11],
      [860, -47, 67, -57, 10], [988, 43, 56, -78, 10], [1086, -19, 49, 58, 10],
      [1164, -44, 35, 69, 10], [1270, 35, 43, -68, 11], [1375, -38, 31, -77, 10],
      [1477, 25, 40, 52, 10], [1570, -44, 26, 75, 9.5], [1672, 15, 35, -60, 11],
      [1770, 0, 27, -42, 12],
    ],
    gaps: [[130, 161], [242, 274], [420, 490, true], [671, 706], [874, 914], [1092, 1128], [1285, 1318], [1480, 1513], [1677, 1710]],
    pads: [[70, .52, 14], [211, -.54], [328, .59], [386, -.45], [536, -.51], [620, .62], [765, -.54, 18], [832, -.51],
      [968, .49], [1046, -.58], [1193, -.52], [1244, .48], [1373, .56, 14], [1436, -.58], [1578, -.54], [1635, .57], [1747, .54]],
    splits: [357, 732, 1060, 1403],
  },
  iceShelfLayout,

  typhoonLayout,
  blackDiamondLayout,
  viperCanyonLayout,
  {
    id: 'overdrive', name: 'Metro', theme: 'city', grade: 'Hard', seed: 304,
    // Express lanes come in pairs. A late move between them sets up the next leap.
    keys: [
      [0, 0, 76, -71, 10], [92, -43, 51, -86, 9], [182, -43, 47, -58, 9],
      [301, 44, 32, 82, 9], [397, 44, 45, 72, 8], [511, -42, 28, -85, 9],
      [611, -42, 44, -51, 9], [715, 26, 41, 74, 10], [812, 26, 57, 83, 8],
      [896, -26, 43, 43, 9], [998, -26, 49, -74, 9], [1099, 42, 25, -81, 8.5],
      [1199, 42, 32, 58, 9], [1314, -43, 49, 86, 9], [1409, -43, 61, -58, 9.5],
      [1515, 35, 40, -85, 8], [1618, 35, 33, 48, 9], [1723, -38, 48, 78, 9],
      [1820, -38, 32, 57, 8.5], [1924, 39, 40, -85, 9], [2026, 39, 28, -58, 8.5],
      [2125, 0, 37, 81, 9], [2231, 0, 46, -75, 9.5], [2340, 0, 29, -32, 11],
    ],
    gaps: [[108, 147], [211, 251], [381, 453, true], [612, 655], [797, 871, true], [1002, 1039],
      [1184, 1258, true], [1414, 1458], [1619, 1658], [1727, 1768], [1910, 1984, true], [2130, 2176], [2240, 2284]],
    pads: [[67, -.58], [182, .62], [292, .62, 14], [351, -.56], [494, -.61], [557, .55, 22], [702, .62], [764, -.63],
      [905, -.62], [969, .54], [1081, .61, 18], [1153, -.59], [1290, -.61], [1363, .54, 22], [1501, .63], [1563, -.56],
      [1693, -.62], [1811, .61, 18], [1882, -.56], [2013, -.62], [2084, .57], [2211, -.54], [2320, .61]],
    splits: [321, 681, 1062, 1387, 1790, 2105],
  },
  {
    id: 'ronin', name: 'Kyoto', theme: 'sakura', grade: 'Hard', seed: 305,
    // A rolling descent opens into two terraces. The far side of the pass
    // trades a gentle approach for the steepest banks in the collection.
    keys: [
      [0, 0, 82, 74, 10], [86, 43, 58, 86, 9], [168, -16, 45, -57, 9],
      [244, -57, 31, -83, 8.5], [370, 45, 46, 56, 9], [478, -38, 26, 84, 8],
      [583, 41, 39, -68, 9], [689, -46, 61, -85, 8.5], [794, 32, 48, 52, 9],
      [865, 53, 58, 76, 8], [972, -34, 72, -52, 9], [1078, 45, 51, -87, 8.5],
      [1176, -29, 39, 67, 9], [1266, -59, 49, 89, 8], [1373, 23, 26, -65, 9],
      [1445, 57, 42, -90, 8.5], [1579, -53, 28, 79, 9], [1673, 25, 46, 83, 8],
      [1766, -33, 66, -68, 8.5], [1834, -57, 53, -90, 8], [1960, 48, 39, 72, 9],
      [2064, -39, 26, 84, 8.5], [2167, 42, 47, -86, 8], [2274, -41, 28, -63, 9],
      [2357, 16, 39, 78, 9.5], [2440, 0, 29, 38, 11],
    ],
    gaps: [[115, 156], [256, 298], [367, 409], [589, 628], [688, 758, true], [876, 919],
      [975, 1047, true], [1268, 1314], [1438, 1512, true], [1658, 1702], [1772, 1820], [1962, 2038, true],
      [2171, 2218], [2362, 2407]],
    pads: [[66, -.62], [207, .58, 18], [339, -.57], [452, .61], [504, -.62], [553, -.49], [664, .62, 14],
      [781, -.62], [838, .55], [950, -.48], [1070, .54], [1137, -.61, 22], [1212, .62], [1362, -.59],
      [1412, .61], [1548, .61], [1605, -.57, 18], [1739, .62], [1862, -.61], [1930, .57], [2074, .63],
      [2131, -.52], [2266, -.63, 14], [2320, .57]],
    splits: [315, 646, 931, 1239, 1573, 1839, 2149],
  },
  eventideLayout,
]

const goldenFieldsLayout: Layout = {
  ...goldenFields,
  crossings: meadowCrossings.map(c => ({ s: c.s, span: c.kind === 'bridge' ? 12 : 7, range: 24 })),
}

// One order for the picker, menu arrows, results and spectator playlist.
const rank = { Easy:0, Medium:1, Hard:2 }
export const courses: Course[] = [...layouts,cloudLayout,groveLayout,venice,goldenFieldsLayout,paperWorld]
  .sort((a,b)=>rank[a.grade]-rank[b.grade]).map(buildCourse)
