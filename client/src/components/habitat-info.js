import { suits } from '../util/fit.js'
import { el } from '../util/el.js'

/** "About this habitat", collapsible. The species that thrive come from the species catalog. */
export function habitatInfo(habitat, speciesList) {
  const suited = speciesList.filter((s) => suits(s, habitat)).map((s) => s.name)
  return el(
    'details',
    {},
    el('summary', {}, 'About this habitat'),
    el('p', {}, habitat.description),
    el(
      'p',
      { class: 'muted' },
      `Type ${habitat.type}, room for ${habitat.capacity}. Suits: ${suited.join(', ')}.`
    )
  )
}
