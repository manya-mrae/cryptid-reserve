export const NAME_MIN = 2
export const NAME_MAX = 30

export const HABITAT_NAME_MAX = 40
export const RESERVE_NAME_MAX = 40

/** Check a name the way the server will (creatures 2-30, habitats and the reserve 2-40). Returns an error message or ''. */
export function validateName(name, max = NAME_MAX) {
  const length = String(name ?? '').trim().length
  if (length < NAME_MIN || length > max) {
    return `The name must be ${NAME_MIN} to ${max} characters.`
  }
  return ''
}

export function validateAdoption({ name, speciesId, habitatId }) {
  const errors = {}

  if (!speciesId) {
    errors.speciesId = 'Choose a species.'
  }

  if (!habitatId) {
    errors.habitatId = 'Choose a habitat.'
  }

  const nameError = validateName(name)

  if (nameError) {
    errors.name = nameError
  }

  return errors
}
