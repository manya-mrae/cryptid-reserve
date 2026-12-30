import { moodOf, reportedHunger, ageDaysOf, strengthOf } from './simulation/hunger.js'

/** A creature as the API shows it. Hunger is stored in sixtieths and strength as minutes of care. */
export function creatureView(creature, now) {
  const hunger = reportedHunger(creature.hunger60)
  return {
    id: creature.id,
    name: creature.name,
    speciesId: creature.speciesId,
    habitatId: creature.habitatId,
    hunger,
    mood: moodOf(hunger),
    strength: strengthOf(creature.careMinutes),
    ageDays: ageDaysOf(creature.createdAt ?? creature.updatedAt, now),
  }
}
