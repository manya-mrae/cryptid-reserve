// Boils the output of node's test runner (spec reporter) down to one line per test, shared by the test and progress scripts.
// A failing test gets the first line of its error. With `suites` the suite names are kept as headings.

/** The lines "✔ name" or "✖ name - why" for the tests in `output`. */
export function testLines(output, { suites = false } = {}) {
  const lines = output.split('\n')
  const failing = lines.findIndex((l) => l.startsWith('✖ failing tests'))
  const reasons = new Map()
  for (let n = failing + 1; failing >= 0 && n < lines.length; n++) {
    const found = /^✖ (.*) \([\d.]+ms\)$/.exec(lines[n])
    if (found) {
      const reason = lines.slice(n + 1, n + 4).find((l) => l.trim() && !/^\s+at /.test(l))
      const text = reason
        ?.trim()
        .replace(/^\w*Error( \[[A-Z_]+\])?: /, '')
        .replace(/ Input:$/, '')
      // "Expected values to be strictly equal:" is followed by "0 !== 400" (actual, expected) for simple values.
      const near = lines.slice(n + 1, n + 8)
      const simple = near.map((l) => /^\s+(.+) (?:!==|!=) (.+)$/.exec(l)).find(Boolean)
      reasons.set(
        found[1],
        simple ? `${text.replace(/:$/, '')}: got ${simple[1]}, expected ${simple[2]}` : text
      )
    }
  }
  const tests = []
  const suiteNames = new Set()
  for (const line of failing >= 0 ? lines.slice(0, failing) : lines) {
    const suite = /^▶ (.*)$/.exec(line)
    if (suite) {
      suiteNames.add(suite[1])
    }
    if (suite && suites) {
      tests.push(suite[1])
      continue
    }
    // A test outside any suite (such as "src/theme.js is missing") is not indented; a suite's own result line is skipped.
    const found = /^\s*([✔✖]) (.*) \([\d.]+ms\)$/.exec(line)
    if (found && !suiteNames.has(found[2])) {
      const why = reasons.get(found[2])
      tests.push(
        `${suites && /^\s/.test(line) ? '  ' : ''}${found[1]} ${found[2]}${found[1] === '✖' && why ? ` - ${why}` : ''}`
      )
    }
  }
  return tests
}

/** The counts from the summary at the end: { tests, pass, fail }. */
export function summaryOf(output) {
  const count = (name) => Number(new RegExp(`^ℹ ${name} (\\d+)`, 'm').exec(output)?.[1] ?? 0)
  return { tests: count('tests'), pass: count('pass'), fail: count('fail') }
}
