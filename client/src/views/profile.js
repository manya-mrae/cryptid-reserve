import * as auth from '../auth.js'
import { el } from '../util/el.js'
import { plural } from '../util/format.js'
import { RESERVE_NAME_MAX, validateName } from '../validate.js'
import { renamableName } from './renamable-name.js'
import * as creatureService from '../services/creatures.js'
import * as habitatService from '../services/habitats.js'
import * as reserveService from '../services/reserve.js'

/** Who you are and your reserve: click the reserve's name to rename it. */
export async function profileView() {
  // The counts are a detail: if the lists cannot be loaded (before issue 01-40, or the server is troubled) the rest of the page still works.
  const [reserve, habitats, creatures] = await Promise.all([
    reserveService.get(),
    habitatService.list().catch(() => null),
    creatureService.list().catch(() => null),
  ])
  const name = renamableName({
    name: reserve.name,
    validate: (value) => validateName(value, RESERVE_NAME_MAX),
    save: async (value) => (await reserveService.rename(value)).name,
  })

  const { lat, lon } = reserve.location
  return el(
    'section',
    { class: 'stack' },
    el('h1', {}, 'Your profile'),
    el(
      'dl',
      {},
      el('dt', {}, 'Logged in as'),
      el('dd', {}, auth.currentUser.username),
      el('dt', {}, 'Reserve'),
      el('dd', {}, name),
      el('dt', {}, 'Location'),
      el('dd', {}, `${lat}° N, ${lon}° E `, el('a', { href: '#/map' }, 'Show on the map')),
      el('dt', {}, 'Living in the reserve'),
      el(
        'dd',
        {},
        habitats && creatures
          ? `${plural(creatures.length, 'creature')} in ${plural(habitats.length, 'habitat')}`
          : 'Could not be loaded'
      )
    ),
    el('p', {}, el('button', { class: 'secondary', onclick: () => auth.logout() }, 'Log out'))
  )
}
