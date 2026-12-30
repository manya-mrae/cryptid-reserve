import '../components/editable-name.js'
import { el } from '../util/el.js'
import { messageFor } from '../util/errors.js'

/**
 * A name that can be clicked and renamed, wired to the server. `save(newName)` makes the request and
 * returns the saved name; if it fails, the server's message is shown next to the input.
 * This is the view-side glue for <editable-name>, which itself knows nothing about the server.
 */
export function renamableName({ name, validate, save }) {
  const element = el('editable-name', {
    '.validate': validate,
    onrename: async ({ detail }) => {
      try {
        element.name = await save(detail.name)
      } catch (error) {
        element.error = messageFor(error)
      }
    },
  })
  element.name = name
  return element
}
