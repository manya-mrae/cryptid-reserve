import { el } from '../util/el.js'

/**
 * One operation of the contract, as an expandable row: method, path, summary and badges on top; the
 * request sample, the answers and the error codes inside. Set `.row` (see util/api-model.js).
 */
export class ApiRow extends HTMLElement {
  #row

  set row(value) {
    this.#row = value
    this.render()
  }

  connectedCallback() {
    this.render()
  }

  render() {
    const r = this.#row
    if (!r || !this.isConnected) {
      return
    }
    this.replaceChildren(
      el(
        'details',
        { class: `api-op${r.locked ? ' locked' : ''}` },
        el(
          'summary',
          {},
          el('span', { class: `method method-${r.method.toLowerCase()}` }, r.method),
          el('code', { class: 'path' }, r.path),
          el('span', { class: 'summary-text' }, r.summary),
          r.feature && el('span', { class: 'badge' }, r.feature),
          r.locked && el('span', { class: 'badge badge-locked' }, 'Locked'),
          r.used !== null &&
            el(
              'span',
              { class: `badge ${r.used ? 'badge-used' : ''}` },
              r.used ? 'Used' : 'Not yet'
            )
        ),
        el(
          'div',
          { class: 'api-detail stack' },
          r.locked && el('p', { class: 'muted' }, `Your server does not list "${r.feature}" yet.`),
          r.description && el('p', { class: 'api-description' }, r.description),
          r.request !== undefined && el('div', {}, el('h4', {}, 'Request body'), sample(r.request)),
          el(
            'div',
            {},
            el('h4', {}, 'Answers'),
            r.responses.map((answer) =>
              el(
                'div',
                { class: 'api-answer' },
                el('strong', {}, answer.status),
                ` ${answer.description}`,
                answer.example !== undefined && sample(answer.example)
              )
            )
          ),
          r.errorCodes.length > 0 &&
            el(
              'p',
              {},
              'Error codes: ',
              r.errorCodes.map((code, i) => [i > 0 && ', ', el('code', {}, code)])
            )
        )
      )
    )
  }
}

const sample = (value) => el('pre', {}, el('code', {}, JSON.stringify(value, null, 2)))

customElements.define('api-row', ApiRow)
