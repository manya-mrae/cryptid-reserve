import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { need } from './dom.js'

const ready = await need('01-80', '../src/theme.js')
const theme = ready?.[0]
const run = ready ? describe : describe.skip
// The button comes in a later step of the issue, so its file is checked inside its own test.
const hasButton = await import('../src/components/theme-toggle.js').then(
  () => true,
  (error) => {
    if (error.code !== 'ERR_MODULE_NOT_FOUND' || !error.message.includes('theme-toggle.js')) {
      throw error
    }
    return false
  }
)

beforeEach(() => {
  delete document.documentElement.dataset.theme
  localStorage.clear()
})

run('[01-80] day and night theme', () => {
  it('src/theme.js exists and can be loaded', () => {
    assert.ok(theme)
  })

  it('currentTheme gives the choice on <html>', () => {
    document.documentElement.dataset.theme = 'dark'
    assert.equal(theme.currentTheme(), 'dark')
    document.documentElement.dataset.theme = 'light'
    assert.equal(theme.currentTheme(), 'light')
  })

  it('setTheme puts the choice on <html> and remembers it', () => {
    theme.setTheme('dark')
    assert.equal(document.documentElement.dataset.theme, 'dark')
    assert.equal(localStorage.getItem('theme'), 'dark')
  })

  it('toggleTheme switches to the other theme and returns it', () => {
    theme.setTheme('light')
    assert.equal(theme.toggleTheme(), 'dark')
    assert.equal(theme.currentTheme(), 'dark')
    assert.equal(theme.toggleTheme(), 'light')
    assert.equal(localStorage.getItem('theme'), 'light')
  })

  it('applies a remembered choice at start, and ignores nonsense', () => {
    localStorage.setItem('theme', 'dark')
    theme.applyStoredTheme()
    assert.equal(document.documentElement.dataset.theme, 'dark')
    delete document.documentElement.dataset.theme
    localStorage.setItem('theme', 'purple')
    theme.applyStoredTheme()
    assert.equal(document.documentElement.dataset.theme, undefined)
  })

  it('still works when storage is blocked', () => {
    const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('blocked')
      },
    })
    try {
      theme.applyStoredTheme()
      assert.doesNotThrow(() => theme.setTheme('dark'))
      assert.equal(theme.currentTheme(), 'dark')
    } finally {
      Object.defineProperty(globalThis, 'localStorage', real)
    }
  })

  it('has a button that shows and flips the state', () => {
    assert.ok(hasButton, 'Create src/components/theme-toggle.js')
    theme.setTheme('light')
    const toggle = document.createElement('theme-toggle')
    document.body.replaceChildren(toggle)
    const button = () => toggle.querySelector('button')
    assert.equal(button().getAttribute('aria-pressed'), 'false')
    button().click()
    assert.equal(button().getAttribute('aria-pressed'), 'true')
    assert.match(button().textContent, /Night/)
    assert.equal(document.documentElement.dataset.theme, 'dark')
  })
})
