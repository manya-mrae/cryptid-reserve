/**
 * Can a species live in a habitat? Pure, so it can be tested.
 * residents: the creatures in the habitat; speciesById: { id: species }.
 * Returns { fits, reason } where reason is '' when it fits.
 */
export function fitReason(species, habitat, residents, speciesById) {
  if (habitat.creatureCount >= habitat.capacity) {
    return { fits: false, reason: 'The habitat is full.' }
  }
  const incompatible = residents.find((c) => species.incompatibleWith.includes(c.speciesId))
  if (incompatible) {
    const other = speciesById[incompatible.speciesId]?.name ?? incompatible.speciesId
    return {
      fits: false,
      reason: `${species.name} cannot share with ${other} (${incompatible.name}).`,
    }
  }
  if (!suits(species, habitat)) {
    return { fits: false, reason: `${species.name} does not thrive in this kind of habitat.` }
  }
  return { fits: true, reason: '' }
}

/** The creatures that live in a habitat. */
export const residentsOf = (creatures, habitatId) =>
  creatures.filter((c) => c.habitatId === habitatId)

/** Does the species thrive in this kind of habitat? (Only the type; room and neighbours are `fitReason`.) */
export const suits = (species, habitat) => species.habitatTypes.includes(habitat.type)

/** The habitats of a kind the species thrives in. */
export const suitableHabitats = (species, habitats) => habitats.filter((h) => suits(species, h))

export const speciesMap = (list) => Object.fromEntries(list.map((s) => [s.id, s]))

/**
 * The habitats a creature can be moved to, for a list. Pure, so it can be tested.
 * Returns [{ id, name, current, fits, reason }]; the creature's own habitat is marked `current`.
 */
export function moveOptions(creature, habitats, creatures, speciesById) {
  const species = speciesById[creature.speciesId]
  return habitats.map((habitat) => {
    const current = habitat.id === creature.habitatId
    const residents = residentsOf(creatures, habitat.id)
    const { fits, reason } =
      current || !species
        ? { fits: true, reason: '' }
        : fitReason(species, habitat, residents, speciesById)
    return { id: habitat.id, name: habitat.name, current, fits, reason }
  })
}
