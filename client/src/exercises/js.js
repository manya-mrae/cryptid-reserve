export function summarize({ name, speciesId, hunger = 0 }) {
  return { name, speciesId, hunger }
}

export function hungriest(creatures, n) {
  return [...creatures].sort((a, b) => b.hunger - a.hunger).slice(0, n)
}

export function countBy(items, key) {
  return items.reduce((counts, item) => {
    const value = item[key]
    counts[value] = (counts[value] ?? 0) + 1
    return counts
  }, {})
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function runAll(tasks) {
  return Promise.all(tasks.map((task) => task()))
}

export async function retry(task, times) {
  let lastError

  for (let attempt = 0; attempt < times; attempt++) {
    try {
      return await task()
    } catch (error) {
      lastError = error
    }
  }

  throw lastError
}
