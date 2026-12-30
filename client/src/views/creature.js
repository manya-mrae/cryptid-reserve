import '../components/creature-status.js'
import '../components/move-form.js'
import '../components/release-button.js'
import { speciesInfo } from '../components/species-info.js'
import { hasFeature } from '../features.js'
import { navigate } from '../router.js'
import { el } from '../util/el.js'
import { messageFor } from '../util/errors.js'
import { moveOptions, speciesMap } from '../util/fit.js'
import { validateName } from '../validate.js'
import { renamableName } from './renamable-name.js'
import * as creatureService from '../services/creatures.js'
import * as habitatService from '../services/habitats.js'
import * as speciesService from '../services/species.js'

/**
 * One creature: its state and feeding, a name you click to rename, and forms to move and release it.
 * The view loads the data and calls the server; the components only show things and send events.
 */
export async function creatureView({ id }) {
  let creature
  try {
    creature = await creatureService.get(id)
  } catch (error) {
    if (error.status === 404) {
      return el(
        'p',
        {},
        'There is no such creature. ',
        el('a', { href: '#/' }, 'Back to the overview')
      )
    }
    throw error
  }
  const [species, ...lists] = await Promise.all([
    speciesService.list(),
    habitatService.list(),
    creatureService.list(),
  ])
  let [habitats, creatures] = lists
  const byId = speciesMap(species)

  const title = renamableName({
    name: creature.name,
    validate: validateName,
    save: (name) => rename(name),
  })
  const status = el('creature-status', { onfeed: feed })
  const errorBox = el('p', { class: 'error', role: 'alert' })
  const mover = el('move-form', { onmove: ({ detail }) => move(detail.habitatId) })
  const release = el('release-button', { onrelease: letGo })

  /** Run an action; if the server says no, show why (the error box exists from the start, for screen readers). */
  async function attempt(action) {
    errorBox.textContent = ''
    try {
      await action()
    } catch (error) {
      errorBox.textContent = messageFor(error)
    }
  }

  async function feed() {
    status.busy = true
    await attempt(async () => {
      creature = await creatureService.feed(creature.id)
      show()
    })
    status.busy = false
  }

  async function rename(name) {
    creature = await creatureService.rename(creature.id, name)
    release.creatureName = creature.name
    return creature.name
  }

  function letGo() {
    return attempt(async () => {
      await creatureService.release(creature.id)
      navigate('/')
    })
  }

  function move() {
    return attempt(async () => {
      throw new Error('Not implemented yet [03-84]: move the creature')
    })
  }

  /** Show the current creature in every part of the page. */
  function show() {
    title.name = creature.name
    status.species = byId[creature.speciesId]
    status.habitat = habitats.find((h) => h.id === creature.habitatId)
    status.creature = creature
    mover.options = moveOptions(creature, habitats, creatures, byId)
    release.creatureName = creature.name
  }

  const root = el(
    'section',
    { class: 'stack' },
    el('h1', {}, title),
    status,
    errorBox,
    byId[creature.speciesId] ? speciesInfo(byId[creature.speciesId], byId) : null,
    hasFeature('move') ? mover : null,
    release
  )
  show()
  return root
}
