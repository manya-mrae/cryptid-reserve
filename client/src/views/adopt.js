import '../components/adopt-form.js'
import { el } from '../util/el.js'
import * as creatureService from '../services/creatures.js'
import * as habitatService from '../services/habitats.js'
import * as speciesService from '../services/species.js'
import { navigate } from '../router.js'
import { messageFor } from '../util/errors.js'

export async function adoptView() {
  const [species, habitats, creatures] = await Promise.all([
    speciesService.list(),
    habitatService.list(),
    creatureService.list(),
  ])

  const form = el('adopt-form', {
    onadopt: async ({ detail }) => {
      try {
        await creatureService.adopt(detail.speciesId, detail.habitatId, detail.name)
        navigate('/')
      } catch (error) {
        form.error = messageFor(error)
      }
    },
  })

  form.options = { species, habitats, creatures }

  return el(
    'section',
    { class: 'stack' },
    el('h1', {}, 'Adopt a creature'),
    el(
      'p',
      {},
      'Adopting means giving a creature a home in your reserve. Choose a species, give it a name and pick a habitat where it will live. ' +
        'Each species thrives in certain habitats, every habitat has room for only a few creatures, and some species do not get along. ' +
        'The server checks these rules when you adopt, and the panels below show what applies.'
    ),
    form
  )
}
