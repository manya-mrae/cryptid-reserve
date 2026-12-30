import { findHabitatType, findSpecies } from './catalog.js'
import { unprocessable } from './errors.js'

/**
 * The placement rules, shared by adoption and move, in the contract's order (the name is checked by the
 * caller first): unknown_habitat, habitat_full, incompatible_species, wrong_habitat.
 * Returns the species so the caller does not look it up twice.
 */
export async function checkPlacement() {
  throw new Error('Not implemented yet [05-20]: check where the creature may live')
}

export function checkSpecies(speciesId) {
  const species = findSpecies(speciesId)
  if (!species) {
    throw unprocessable('unknown_species', 'That species is not in the catalog.')
  }
  return species
}

/** Count the creatures in the habitat after a write: more than the capacity means someone else was
 * faster. The caller undoes its write. If two requests collide, both may be refused, but the habitat is never overfull. */
export async function isOverCapacity(db, habitatId) {
  const habitat = await db.collection('habitats').findOne({ id: habitatId })
  const count = await db.collection('creatures').countDocuments({ habitatId })
  return count > findHabitatType(habitat.type).capacity
}
