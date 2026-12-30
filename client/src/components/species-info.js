import { el } from '../util/el.js'
import { capitalize } from '../util/format.js'

/** The information panel for one species (from GET /species). */
export function speciesInfo(species, speciesById) {
  const enemies = species.incompatibleWith.map((id) => speciesById[id]?.name ?? id)
  return el(
    'section',
    { class: 'card stack', 'aria-label': `About ${species.name}` },
    el('h3', {}, species.name),
    el('p', {}, species.description),
    el(
      'dl',
      {},
      el('dt', {}, 'Temper'),
      el('dd', {}, capitalize(species.temper)),
      el('dt', {}, 'Eats'),
      el('dd', {}, capitalize(species.food)),
      el('dt', {}, 'Likes'),
      el('dd', {}, capitalize(species.likes)),
      el('dt', {}, 'Thrives in'),
      el('dd', {}, species.habitatTypes.join(', ')),
      el('dt', {}, 'Does not get along with'),
      el('dd', {}, enemies.length ? enemies.join(', ') : 'Nobody')
    )
  )
}
