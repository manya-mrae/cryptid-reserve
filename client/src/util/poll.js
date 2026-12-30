/**
 * Call `task` now and then every `ms` milliseconds, but not while the tab is hidden (it runs once when the tab
 * comes back). `alive` is asked before each round; when it says false the polling ends by itself.
 * Returns a function that stops it. A task that throws is ignored here: the task shows its own errors.
 */
export function poll(task, ms, { alive = () => true, immediate = true } = {}) {
  let timer = null
  const run = async () => {
    if (!alive()) {
      return stop()
    }
    try {
      await task()
    } catch {
      // the task has already shown what went wrong
    }
  }
  const onVisible = () => {
    if (!document.hidden) {
      run()
    }
  }
  function stop() {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
  timer = setInterval(() => !document.hidden && run(), ms)
  timer.unref?.() // Node (tests) may exit while it runs; in a browser the timer is a number
  document.addEventListener('visibilitychange', onVisible)
  if (immediate) {
    run()
  }
  return stop
}
