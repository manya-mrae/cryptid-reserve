export const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)

/** plural(1, 'creature') is "1 creature", plural(2, 'creature') is "2 creatures". */
export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

/** "2026-10-10T12:00:00Z" as a short local date and time. */
export const formatTime = (iso) =>
  new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

/** "Strength 6 of 100, 3 days old": strength grows while the creature is cared for, age with the clock. */
export function growthText({ strength = 0, ageDays = 0 }) {
  return `Strength ${strength} of 100, ${ageDays === 1 ? '1 day' : `${ageDays} days`} old`
}
