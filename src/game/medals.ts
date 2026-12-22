import { courses } from './courses'
import type { Course } from './types'

// Clean jumps earn bronze. A committed dive reaches silver, while gold
// asks for lateral steering and several clean boost contacts.
export function medal(idOrCourse: string | Course, elapsed: number) {
  const course = typeof idOrCourse === 'string'
    ? courses.find(c => c.id === idOrCourse)
    : idOrCourse
  if (!course) throw new Error(`Unknown course "${idOrCourse}"`)
  const [silver, gold] = course.medals
  // Use the time on the results screen, rounded to the same millisecond.
  const time = Math.round(elapsed * 1000) / 1000
  if (time <= gold) return { rank: 'Gold' }
  if (time <= silver) return { rank: 'Silver', next: 'Gold', target: gold }
  return { rank: 'Bronze', next: 'Silver', target: silver }
}
