// Counts the words a student has written in report/weekNN.md, leaving out what the template already contains.
// Used by progress.js. The report is a personal record, so the check is only about "is it filled in": no grading.
import { existsSync, readFileSync } from 'node:fs'

export const MIN_TOTAL = 100

/** Words in a text, not counting markdown marks. */
function words(text) {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
}

/** The student's own words: the template's comment and the title (the first line starting with "# ") are left out. */
export function ownWords(markdown) {
  const text = markdown.replace(/<!--[\s\S]*?-->/g, '').replace(/^#\s.*$/m, '')
  return words(text)
}

/** { ok, total, message } for one report; `file` is a path that may not exist. */
export function reportStatus(file) {
  if (!existsSync(file)) {
    return { ok: false, total: 0, message: 'missing' }
  }
  const total = ownWords(readFileSync(file, 'utf8'))
  const ok = total >= MIN_TOTAL
  const message = ok ? `${total} words` : `${total} words, needs at least ${MIN_TOTAL}`
  return { ok, total, message }
}
