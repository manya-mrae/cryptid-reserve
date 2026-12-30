import issues from './issues.json' with { type: 'json' }

export const allIssues = issues
export const findIssue = (id) => issues.find((issue) => issue.issue === id)

/** Issue ids whose locked cards have been drawn on screen. The progress page reads this. */
export const lockedSeen = new Set()
