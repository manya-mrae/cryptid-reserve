import './dev-clock.js'
import './toast-area.js'
import * as auth from '../auth.js'
import { currentPath } from '../router.js'
import { el } from '../util/el.js'

/** The frame around every view: title, menu, user and a place (<main>) where the router puts the view. */
export class AppShell extends HTMLElement {
  connectedCallback() {
    this.main = el('main', { class: 'page', tabindex: '-1', id: 'view' })
    this.header = el('header', { class: 'page' })
    this.theme = null
    this.footer = el('footer', { class: 'page' }, el('dev-clock'))
    this.replaceChildren(this.header, this.main, this.footer, el('toast-area'))
    this.unsubscribe = auth.onUserChange(() => this.drawHeader())
    window.addEventListener('hashchange', () => this.drawHeader()) // also closes the menu
    this.header.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.header.dataset.menu === 'open') {
        this.setMenu(false)
        this.menuButton.focus()
      }
    })
    this.drawHeader()
  }

  disconnectedCallback() {
    this.unsubscribe?.()
  }

  get outlet() {
    return this.main
  }

  /** On a narrow screen the links are behind a Menu button. The CSS does the hiding; this keeps the state. */
  setMenu(open) {
    this.header.dataset.menu = open ? 'open' : 'closed'
    this.menuButton.setAttribute('aria-expanded', String(open))
  }

  drawHeader() {
    const user = auth.currentUser
    const link = (path, text) =>
      el('a', { href: `#${path}`, 'aria-current': currentPath() === path ? 'page' : false }, text)
    this.menuButton = el(
      'button',
      {
        class: 'secondary menu-toggle',
        'aria-expanded': 'false',
        'aria-controls': 'main-nav',
        onclick: () => this.setMenu(this.header.dataset.menu !== 'open'),
      },
      'Menu'
    )
    this.header.dataset.menu = 'closed'
    this.header.replaceChildren(
      ...[
        el('strong', {}, 'Cryptid Reserve'),
        user ? this.menuButton : null,
        user
          ? el(
              'nav',
              { 'aria-label': 'Main', id: 'main-nav' },
              link('/', 'Overview'),
              link('/habitats', 'Habitats'),
              link('/adopt', 'Adopt'),
              link('/map', 'Map'),
              link('/hub', 'Hub'),
              link('/leaderboard', 'Leaderboard'),
              link('/api', 'API'),
              link('/profile', user.username),
              el('button', { class: 'secondary', onclick: () => auth.logout() }, 'Log out')
            )
          : currentPath() === '/login'
            ? null
            : link('/login', 'Log in'),
        this.theme,
      ].filter(Boolean)
    )
  }
}

customElements.define('app-shell', AppShell)
