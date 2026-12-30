import './api-row.js'
import { filterRows } from '../util/api-model.js'
import { el } from '../util/el.js'
import { capitalize, plural } from '../util/format.js'

/**
 * The operations of the contract in groups, with a filter box. Set `.groups` (see apiGroups in
 * util/api-model.js). The filter works on the rows it was given; nothing is fetched here.
 */
export class ApiTable extends HTMLElement {
  #groups

  set groups(value) {
    this.#groups = value
    this.build()
  }

  build() {
    this.filter = el('input', {
      type: 'search',
      id: 'api-filter',
      oninput: () => this.draw(),
      placeholder: 'for example creatures or POST',
    })
    this.count = el('p', { class: 'muted', role: 'status' })
    this.list = el('div', { class: 'stack' })
    this.replaceChildren(
      el('label', { for: 'api-filter' }, 'Filter ', this.filter),
      this.count,
      this.list
    )
    this.draw()
  }

  draw() {
    const text = this.filter.value
    let total = 0
    const sections = this.#groups
      .map((group) => ({ tag: group.tag, rows: filterRows(group.rows, text) }))
      .filter((group) => group.rows.length > 0)
    this.list.replaceChildren(
      ...sections.map((group) => {
        total += group.rows.length
        return el(
          'section',
          { class: 'stack' },
          el('h2', {}, capitalize(group.tag)),
          group.rows.map((row) => el('api-row', { '.row': row }))
        )
      })
    )
    this.count.textContent = plural(total, 'operation')
  }
}

customElements.define('api-table', ApiTable)
