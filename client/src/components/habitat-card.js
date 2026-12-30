import './habitat-art.js'
import { fitReason } from '../util/fit.js'
import { el } from '../util/el.js'

/** Card for the chosen habitat in the adoption form: places left, residents, and whether the species fits. */
export function habitatCard(habitat, residents, species, speciesById) {
  const free = habitat.capacity - habitat.creatureCount
  const fit = species ? fitReason(species, habitat, residents, speciesById) : null
  return el(
    'section',
    { class: 'card stack', 'aria-label': `Habitat ${habitat.name}` },
    el('habitat-art', { type: habitat.type }),
    el('h3', {}, habitat.name),
    el('p', {}, habitat.description),
    el('p', {}, `${free} of ${habitat.capacity} places free.`),
    el(
      'p',
      {},
      residents.length
        ? `Lives here: ${residents.map((c) => `${c.name} (${speciesById[c.speciesId]?.name ?? c.speciesId})`).join(', ')}.`
        : 'Nobody lives here yet.'
    ),
    fit
      ? el(
          'p',
          { class: fit.fits ? 'fit-ok' : 'error' },
          fit.fits ? `${species.name} fits here.` : fit.reason
        )
      : null
  )
}
