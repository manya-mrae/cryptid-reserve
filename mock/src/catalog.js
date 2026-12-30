import { readFileSync } from 'node:fs'

// Reads the contract's catalog once, at start-up.
const file = new URL('../contract/catalog.json', import.meta.url)
const catalog = JSON.parse(readFileSync(file, 'utf8'))

export const species = catalog.species
export const habitatTypes = catalog.habitatTypes

export const findSpecies = (id) => species.find((s) => s.id === id)
export const findHabitatType = (id) => habitatTypes.find((t) => t.id === id)
