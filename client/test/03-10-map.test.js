import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

// The right file for each question, and a hint for the typical wrong answer.
const questions = [
  {
    title: 'where the app starts',
    files: ['src/main.js'],
    hint: 'Look at the `script` tag in public/index.html.',
  },
  { title: 'the router', files: ['src/router.js'], hint: 'It has `matchRoute` and `navigate`.' },
  {
    title: 'where fetch is called',
    files: ['src/services/http.js'],
    hint: 'Search: grep -rn "fetch(" client/src. Services call this file instead of fetch.',
  },
  {
    title: 'the creature service',
    files: ['src/services/creatures.js'],
    hint: 'Services are in src/services, one file per resource.',
  },
  { title: 'the creature view', files: ['src/views/creature.js'], hint: 'Views are in src/views.' },
  {
    title: 'the component that sends adopt',
    files: ['src/components/adopt-form.js'],
    hint: 'Search: grep -rn "\'adopt\'" client/src. Components are in src/components.',
  },
  {
    title: 'the name check',
    files: ['src/validate.js'],
    hint: 'It is a file of pure functions, directly in src.',
  },
  {
    title: 'the design tokens',
    files: ['src/styles/tokens.css'],
    hint: 'Styles are in src/styles; tokens are the CSS variables.',
  },
]

/** The answer after "Answer:" for each question, as written in MY-MAP.md (null if the line is missing). */
function readAnswers() {
  const text = readFileSync(new URL('../MY-MAP.md', import.meta.url), 'utf8')
  const parts = text.split(/^## \d+\. /m).slice(1)
  return parts.map((part) => {
    const line = /^Answer:(.*)$/m.exec(part)
    return line ? line[1].trim().replace(/^`|`$/g, '') : null
  })
}

describe('[03-10] MY-MAP.md', () => {
  const answers = readAnswers()

  it('has all the questions', () => {
    assert.equal(
      answers.length,
      questions.length,
      'MY-MAP.md must keep its eight questions and their "Answer:" lines'
    )
  })

  for (const [index, question] of questions.entries()) {
    it(`${index + 1}. ${question.title}`, () => {
      const answer = answers[index]
      assert.ok(answer, `Question ${index + 1} has no answer yet. Write the path after "Answer:".`)
      assert.ok(
        existsSync(new URL(`../${answer}`, import.meta.url)),
        `There is no file ${answer} in the client folder. Check the spelling.`
      )
      assert.ok(
        question.files.includes(answer),
        `${answer} exists, but it is not the one asked for. ${question.hint}`
      )
    })
  }
})
