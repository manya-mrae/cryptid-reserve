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

/** Is the species' preference met by this weather? */
export function likesMet(likes, weather) {
  switch (likes) {
    case 'rain':
      return weather.condition === 'rain'
    case 'mist':
      return weather.condition === 'mist'
    case 'warmth':
      return weather.temperatureC >= 15
    case 'cold':
      return weather.temperatureC <= 0
    default:
      return false
  }
}

/** The hunger rate, added to hunger60 each minute (per hour in shown hunger): 3 when the preference is met, else 5. */
export const rateFor = (species, weather) => (likesMet(species.likes, weather) ? 3 : 5)

/** Bring hunger up to date: count whole minutes only and move updatedAt by exactly those minutes. */
export function advance({ hunger60, updatedAt, careMinutes = 0 }, now, rate) {
  const minutes = Math.floor((now.getTime() - updatedAt.getTime()) / MINUTE_MS)
  if (minutes < 1) {
    return { hunger60, updatedAt, careMinutes }
  }
  return {
    hunger60: Math.min(MAX_HUNGER60, hunger60 + minutes * rate),
    updatedAt: new Date(updatedAt.getTime() + minutes * MINUTE_MS),
    careMinutes: careMinutes + caredMinutes(hunger60, minutes, rate),
  }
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
