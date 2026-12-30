import * as infoService from './services/info.js'

let info = { features: [], testMode: false }
let loaded
const ready = new Promise((resolve) => {
  loaded = resolve
})

/** Read GET /info once at start: which optional features the server supports, and whether test hooks exist. */
export async function loadInfo() {
  try {
    info = await infoService.get()
  } catch {
    // Before issue 04-10 your server has no /info. The client then works with the core features only.
  }
  loaded()
  return info
}

/** Resolves when loadInfo() is done: for parts of the page that exist before it, such as the footer. */
export const infoLoaded = () => ready

export const hasFeature = (name) => info.features.includes(name)
export const hasTestHooks = () => info.testMode
