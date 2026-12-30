const style = `
  :host { display: block; padding: var(--space-m); border: 1px solid var(--border);
    border-radius: var(--radius); background: var(--surface); }
  :host([hidden]) { display: none; }
  header { display: flex; justify-content: space-between; align-items: baseline; gap: var(--gap); }
  ::slotted([slot='title']) { margin: 0; }
  .count { color: var(--muted); font-size: 1.5em; }
  .body { display: grid; gap: var(--gap); margin-block-start: var(--space-s); }
`

const markup = `
  <style>${style}</style>
  <header><slot name="title"></slot><span class="count"></span></header>
  <div class="body"><slot></slot></div>
`

export class HabitatPanel extends HTMLElement {
  static observedAttributes = ['count', 'capacity']

  connectedCallback() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' }).innerHTML = markup
    }
    this.update()
  }

  attributeChangedCallback() {
    this.update()
  }

  update() {
    const count = this.shadowRoot?.querySelector('.count')
    if (count) {
      count.textContent = `${this.getAttribute('count') ?? 0}/${this.getAttribute('capacity') ?? '?'}`
    }
  }
}

customElements.define('habitat-panel', HabitatPanel)
