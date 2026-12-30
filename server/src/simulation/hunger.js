// Hunger rules from contract/SIMULATION.md. Exact hunger is stored in sixtieths (hunger60) so that no
// floating point error can appear; each whole minute adds the rate (3 or 5 per hour) in sixtieths.
export const START_HUNGER60 = 50 * 60
export const MAX_HUNGER60 = 100 * 60
export const FEED_HUNGER60 = 30 * 60

const MINUTE_MS = 60_000

// A minute is "cared for" when the exact hunger at the start of that minute is below 70 (4200 sixtieths).
// careMinutes only grows; strength is derived from it (see "Strength and age" in SIMULATION.md).
const CARED_BELOW60 = 70 * 60

/** How many of the next `minutes` minutes start below 70, when hunger grows by `rate` per minute from hunger60. */
export const caredMinutes = (hunger60, minutes, rate) =>
  hunger60 < CARED_BELOW60 ? Math.min(minutes, Math.ceil((CARED_BELOW60 - hunger60) / rate)) : 0

// Until 05-30 time does not pass: hunger stays where it was stored (50 for a new creature).
export const likesMet = () => false

export const rateFor = () => 0

export function advance({ hunger60, updatedAt, careMinutes = 0 }) {
  return { hunger60, updatedAt, careMinutes }
}

export const strengthOf = (careMinutes = 0) => Math.min(100, Math.floor(careMinutes / 60))

const DAY_MS = 24 * 60 * MINUTE_MS
export const ageDaysOf = (createdAt, now) =>
  Math.max(0, Math.floor((now.getTime() - createdAt.getTime()) / DAY_MS))

export const reportedHunger = (hunger60) => Math.floor(hunger60 / 60)

export function moodOf(hunger) {
  if (hunger < 40) return 'content'
  if (hunger < 70) return 'calm'
  return 'restless'
}

export const afterFeeding = (hunger60) => Math.max(0, hunger60 - FEED_HUNGER60)
