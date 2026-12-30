import '../components/location-form.js'
import '../components/map-svg.js'
import { hasFeature } from '../features.js'
import { checkLocation, formatLocation } from '../util/map.js'
import { el } from '../util/el.js'
import * as reserveService from '../services/reserve.js'

/**
 * The map page: where the reserve is, and (with the "relocate" feature) a way to move it by clicking
 * the map or typing a position. The server has the last word on the position (Sweden only, 0.1° steps).
 */
export async function mapView() {
  const reserve = await reserveService.get()
  const where = el('p', { class: 'muted' })
  const map = el('map-svg')
  const section = el('section', { class: 'stack map' }, el('h1', {}, 'Map'), where)

  let saved = reserve.location
  let pick = saved
  const showWhere = () => (where.textContent = `${reserve.name}, saved at ${formatLocation(saved)}`)

  if (!hasFeature('relocate')) {
    map.saved = saved
    showWhere()
    section.append(map)
    return section
  }

  const form = el('location-form')
  map.toggleAttribute('interactive', true)
  const update = (extra = {}) => {
    const changed = pick.lat !== saved.lat || pick.lon !== saved.lon
    map.saved = saved
    map.pick = changed ? pick : null
    form.show({ pick, changed, ...extra })
    showWhere()
  }

  function choose({ detail }) {
    const { location, error } = checkLocation(detail)
    if (error) {
      return update({ error })
    }
    pick = location
    update()
  }

  function save() {
    update({ error: 'Not implemented yet [03-82]: save the picked location.' })
  }

  map.addEventListener('choose', choose)
  form.addEventListener('choose', choose)
  form.addEventListener('save', save)
  section.append(
    el(
      'p',
      { class: 'muted' },
      'Click anywhere in Sweden to place your reserve. The server rounds the position to 0.1° (about 10 km) so nobody can pin the reserve to where they live.'
    ),
    el('div', { class: 'map-wrap' }, map, el('div', { class: 'map-side stack' }, form))
  )
  update()
  return section
}
