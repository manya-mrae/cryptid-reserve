import * as http from './services/http.js'
import * as authService from './services/auth.js'

/** Who is logged in, or null. Views read it; only this file changes it. */
export let currentUser = null

const listeners = new Set()

function setUser(user) {
  currentUser = user
  listeners.forEach((listener) => listener(user))
}

export function onUserChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Ask the server who we are (the cookie decides). Call once at start. */
export async function loadUser() {
  try {
    setUser(await authService.me())
  } catch (error) {
    if (error.status !== 401) {
      throw error
    }
    setUser(null)
  }
  return currentUser
}

export async function login(username, password) {
  setUser(await authService.login(username, password))
}

export async function register(username, password, reserveName) {
  setUser(await authService.register(username, password, reserveName))
}

export async function logout() {
  await authService.logout()
  setUser(null)
}

// A 401 from any request means the session ended: forget the user (the router then shows the login page).
http.onUnauthorized(() => {
  if (currentUser) {
    setUser(null)
  }
})
