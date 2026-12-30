// Only codes where we have better wording than the server. For the others (like invalid_name, whose
// limit differs between creatures, habitats and the reserve) the server's own message is shown.
const MESSAGES = {
  unknown_species: 'The server does not know that species.',
  unknown_habitat: 'There is no such habitat.',
  habitat_full: 'That habitat is full.',
  incompatible_species: 'That species cannot live with one of the creatures already there.',
  wrong_habitat: 'That species does not thrive in that kind of habitat.',
  not_hungry: 'It is not hungry right now.',
  outside_bounds: 'That spot is outside Sweden.',
  hub_unavailable:
    'The hub cannot be reached right now. Your reserve works as usual; try again soon.',
  release_limit: 'You have already let out as many creatures as the hub allows for now.',
  already_caught: 'Someone else caught it first.',
  not_catchable: 'That creature cannot be caught, only spotted.',
  not_spottable: 'Only the rare creatures can be spotted.',
  unavailable: 'That is not available right now. Try again later.',
}

/** A friendly text for a contract error code, or the server's own message. */
export const messageFor = (error) => MESSAGES[error.code] ?? error.message
