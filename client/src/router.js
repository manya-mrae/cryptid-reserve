import * as auth from './auth.js'
import { el } from './util/el.js'
import { messageFor } from './util/errors.js'

/** What the page shows while a view fetches its data. */
export function loadingView() {
  return el('p', { class: 'muted', role: 'status' }, 'Loading…')
}

/** What the page shows when a view could not be built: what went wrong, and a way to try again. */
export function errorView(error, retry) {
  return el(
    'section',
    { class: 'stack', role: 'alert' },
    el('p', { class: 'error' }, messageFor(error)),
    el('button', { type: 'button', onclick: retry }, 'Try again')
  )
}

/** Exact match only: "/habitats" matches "/habitats". Issue 03-20 adds parameters such as "/creatures/:id". */
/** Match "/creatures/:id" against "/creatures/7". Returns { id: '7' } or null. */
export function matchRoute(pattern, path) {
  const wanted = pattern.split('/').filter(Boolean)
  const actual = path.split('/').filter(Boolean)

  if (wanted.length !== actual.length) {
    return null
  }

  const params = {}

  for (let i = 0; i < wanted.length; i++) {
    if (wanted[i].startsWith(':')) {
      params[wanted[i].slice(1)] = decodeURIComponent(actual[i])
    } else if (wanted[i] !== actual[i]) {
      return null
    }
  }

  return params
}

/** The route table. A view is a function (params) => Element | Promise<Element>. */
const routes = []

export function addRoute(pattern, view, { public: isPublic = false, title = '' } = {}) {
  routes.push({ pattern, view, isPublic, title })
}

export const currentPath = () => location.hash.slice(1) || '/'

export function navigate(path) {
  if (currentPath() === path) {
    return render()
  }
  location.hash = path
}

let outlet = null
let notFoundView = null
let token = 0

export function setNotFound(view) {
  notFoundView = view
}

async function render() {
  const path = currentPath()
  const found = routes
    .map((route) => ({ route, params: matchRoute(route.pattern, path) }))
    .find((x) => x.params)

  // Guard: everything except the public routes needs a logged-in user, also a path that matches no route
  // (the login page itself is public, otherwise a logged-out student could never reach it).
  if (!found?.route.isPublic && !auth.currentUser) {
    return navigate('/login')
  }
  if (found?.route.pattern === '/login' && auth.currentUser) {
    return navigate('/')
  }

  const mine = ++token
  const view = found ? found.route.view : notFoundView
  document.title = found?.route.title ? `${found.route.title} · Cryptid Reserve` : 'Cryptid Reserve'
  outlet.replaceChildren(loadingView())
  let element
  try {
    element = await view(found?.params ?? {})
  } catch (error) {
    element = errorView(error, render)
  }
  if (mine === token) {
    outlet.replaceChildren(element)
    outlet.focus({ preventScroll: true }) // focus for keyboard users, but do not jump past the menu
    window.scrollTo(0, 0)
  }
}

export function start(target) {
  outlet = target
  window.addEventListener('hashchange', render)
  auth.onUserChange(() => render())
  return render()
}

/** Until issue 03-20 there is no real 404 page: this tells where you ended up. */
