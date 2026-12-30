// SMHI SNOW1gv1 point forecast: the client, the symbol mapping and the choice of forecast entry.
// The forecast is SMHI's open data under CC BY 4.0: https://opendata.smhi.se/metfcst/snow1gv1/parameters

// SMHI's value for "no value" in a parameter.
export const MISSING = 9999

/**
 * symbol_code (1-27) to our five conditions; null for a code we do not know. SMHI's codes:
 * 1-4 clear to half clear sky, 5-6 cloudy and overcast, 7 fog, 8-10 rain showers, 11 thunderstorm, 12-14 sleet
 * showers, 15-17 snow showers, 18-20 rain, 21 thunder, 22-24 sleet, 25-27 snowfall. Sleet counts as rain here.
 */
export function conditionOf(symbol) {
  if (symbol >= 1 && symbol <= 4) return 'clear'
  if (symbol === 5 || symbol === 6) return 'overcast'
  if (symbol === 7) return 'mist'
  if ((symbol >= 8 && symbol <= 14) || (symbol >= 18 && symbol <= 24)) return 'rain'
  if ((symbol >= 15 && symbol <= 17) || (symbol >= 25 && symbol <= 27)) return 'snow'
  return null
}

const todo = () => {
  throw new Error("Not implemented yet [06-10]: fetch SMHI and map it to the contract's weather")
}

/** The first forecast entry at or after `now`. */
export const pickEntry = todo

/** Our weather from one forecast entry, or null when something we need is missing. */
export const toWeather = todo

/** The forecast's entries for a location. Throws when SMHI cannot be reached or answers with an error. */
export const fetchForecast = todo
