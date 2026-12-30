import '../components/habitat-art.js'
import { creatureCards } from '../components/creature-card.js'
import { habitatInfo } from '../components/habitat-info.js'
import { residentsOf, speciesMap } from '../util/fit.js'
import { el } from '../util/el.js'
import * as creatureService from '../services/creatures.js'
import * as habitatService from '../services/habitats.js'
import * as speciesService from '../services/species.js'
import '../components/habitat-panel.js'

export async function habitatsView() {
  const [habitats, creatures, species] = await Promise.all([
    habitatService.list(),
    creatureService.list(),
    speciesService.list(),
  ])

  const byId = speciesMap(species)

  const cards = habitats.map((habitat) => {
    const content = [
      el('habitat-art', { type: habitat.type }),
      habitatInfo(habitat, species),
      creatureCards(residentsOf(creatures, habitat.id), byId),
    ]

    return el(
      'habitat-panel',
      {
        'data-type': habitat.type,
        count: habitat.creatureCount,
        capacity: habitat.capacity,
      },
      el('h2', { slot: 'title' }, habitatName(habitat)),
      content
    )
  })

  const root = el('section', { class: 'stack' }, el('h1', {}, 'Habitats'), cards)

  const types = ['all', ...new Set(habitats.map((habitat) => habitat.type))]

  const bar = el(
    'div',
    {
      class: 'filter',
      role: 'group',
      'aria-label': 'Show habitats of type',
    },
    types.map((type) => el('button', { type: 'button', 'data-type': type }, type))
  )

  root.querySelector('h1').after(bar)

  function showType(type) {
    for (const card of cards) {
      card.hidden = type !== 'all' && card.dataset.type !== type
    }

    for (const button of bar.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.type === type))
    }
  }

  bar.addEventListener('click', (event) => {
    const button = event.target.closest('button')

    if (button) {
      showType(button.dataset.type)
    }
  })

  showType('all')

  return root
}

/** The habitat name. */
function habitatName(habitat) {
  // TODO [02-80]: with the "habitat-rename" feature, return a name the user can click to rename
  return habitat.name
}
