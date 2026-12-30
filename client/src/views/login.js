import * as auth from '../auth.js'
import { el } from '../util/el.js'

/** Login and registration in one view. Finished code: students do not write it. */
export function loginView() {
  let registering = false
  const root = el('section', { class: 'card stack auth' })

  let alertBox, submitButton

  /** Build the form for the current mode. Errors later go into the same alert box, so focus is not lost. */
  function draw() {
    alertBox = el('p', { class: 'error', role: 'alert' })
    submitButton = el('button', { type: 'submit' }, registering ? 'Register' : 'Log in')
    const form = el(
      'form',
      { class: 'stack', onsubmit: submit },
      el('h1', {}, registering ? 'Create an account' : 'Log in'),
      field('username', 'Username', 'text', 'username'),
      field('password', 'Password', 'password', registering ? 'new-password' : 'current-password'),
      registering ? field('reserveName', 'Name of your reserve', 'text', 'off') : null,
      alertBox,
      submitButton,
      el(
        'button',
        {
          type: 'button',
          class: 'secondary',
          onclick: () => {
            registering = !registering
            draw()
          },
        },
        registering ? 'I already have an account' : 'Create an account'
      ),
      registering ? null : el('p', { class: 'muted' }, 'Demo account: owner / owner')
    )
    root.replaceChildren(form)
  }

  async function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.target))
    if (submitButton.getAttribute('aria-disabled') === 'true') {
      return
    }
    alertBox.textContent = ''
    submitButton.setAttribute('aria-disabled', 'true')
    try {
      if (registering) {
        await auth.register(data.username, data.password, data.reserveName)
      } else {
        await auth.login(data.username, data.password)
      }
    } catch (error) {
      alertBox.textContent = error.message
      submitButton.setAttribute('aria-disabled', 'false')
    }
  }

  draw()
  return root
}

function field(name, label, type, autocomplete) {
  return el('label', {}, label, el('input', { name, type, autocomplete, required: true }))
}
