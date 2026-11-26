import { weekdayNames } from '@/lib/core/labels'

/** Monday to Sunday as dropdown options: value is the ISO weekday (1 to 7). */
export const WEEKDAY_OPTIONS = weekdayNames.map((label, index) => ({ value: String(index + 1), label }))
