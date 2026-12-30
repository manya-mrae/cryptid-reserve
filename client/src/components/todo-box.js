import { findIssue, lockedSeen } from '../data/issues.js'
import { el } from '../util/el.js'

/**
 * A locked card standing where a feature will be: <todo-box issue="03-30" what="Feeding">.
 * It shows which issue builds the feature, in which week, and whether it is required.
 */
export class TodoBox extends HTMLElement {
  connectedCallback() {
    const issue = findIssue(this.getAttribute('issue'))
    const what = this.getAttribute('what') ?? 'This part'
    this.className = 'card todo-box'
    this.setAttribute('role', 'note')
    if (!issue) {
      this.replaceChildren(
        el('p', { class: 'error' }, `Unknown issue "${this.getAttribute('issue')}".`)
      )
      return
    }
    lockedSeen.add(issue.issue)
    this.replaceChildren(
      el('strong', {}, `🔒 ${what} is not built yet`),
      el(
        'p',
        { class: 'muted' },
        `Issue ${issue.issue} “${issue.title}”, week ${issue.week}, ${issue.required ? 'required' : 'optional'}.`
      )
    )
  }
}

customElements.define('todo-box', TodoBox)
