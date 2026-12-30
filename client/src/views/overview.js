import '../components/weather-panel.js'
import { el } from '../util/el.js'
import { plural } from '../util/format.js'
import { residentsOf, speciesMap } from '../util/fit.js'
import { creatureCards } from '../components/creature-card.js'
import * as creatureService from '../services/creatures.js'
import * as habitatService from '../services/habitats.js'
import * as reserveService from '../services/reserve.js'
import * as speciesService from '../services/species.js'

export async function overviewView() {
  const [reserve, habitats, creatures, species] = await Promise.all([
    reserveService.get(),
    habitatService.list(),
    creatureService.list(),
    speciesService.list(),
  ])

  const speciesById = speciesMap(species)

  const adopt = creatures.length === 0 ? 'Adopt your first creature' : 'Adopt another'

  return el(
    'section',
    { class: 'stack' },
    el('h1', {}, reserve.name),
    el('weather-panel'),
    el(
      'p',
      {},
      `${plural(creatures.length, 'creature')} in ${plural(habitats.length, 'habitat')}. `,
      el('a', { href: '#/adopt' }, adopt)
    ),
    habitats.map((habitat) => {
      const residents = residentsOf(creatures, habitat.id)

      return el(
        'section',
        { class: 'stack' },
        el(
          'h2',
          {},
          `${habitat.name} `,
          el('small', { class: 'muted' }, `${residents.length}/${habitat.capacity}`)
        ),
        creatureCards(residents, speciesById)
      )
    })
  )
}
