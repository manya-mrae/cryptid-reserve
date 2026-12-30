// Shared by the adopt tests: sample data and a mounted <adopt-form>.
import './dom.js'
import '../src/components/adopt-form.js'

export const species = [
  {
    id: 'nacken',
    name: 'Näcken',
    temper: 'dreamy',
    food: 'fish',
    likes: 'rain',
    habitatTypes: ['lake', 'bog'],
    incompatibleWith: ['lindorm'],
    description: 'A river spirit.',
  },
  {
    id: 'lindorm',
    name: 'Lindormen',
    temper: 'proud',
    food: 'meat',
    likes: 'warmth',
    habitatTypes: ['bog'],
    incompatibleWith: ['nacken'],
    description: 'A serpent.',
  },
  {
    id: 'backahast',
    name: 'Bäckahästen',
    temper: 'shy',
    food: 'grass',
    likes: 'cold',
    habitatTypes: ['lake', 'forest'],
    incompatibleWith: [],
    description: 'A white horse.',
  },
]
export const habitats = [
  { id: 1, name: 'Mossmyren', type: 'bog', description: 'Bog.', capacity: 4, creatureCount: 1 },
  { id: 2, name: 'Fjällsjön', type: 'lake', description: 'Lake.', capacity: 3, creatureCount: 0 },
  {
    id: 3,
    name: 'Granskogen',
    type: 'forest',
    description: 'Forest.',
    capacity: 5,
    creatureCount: 0,
  },
]
export const creatures = [{ id: 7, name: 'Brann', speciesId: 'lindorm', habitatId: 1 }]

export function mount() {
  const form = document.createElement('adopt-form')
  form.options = { species, habitats, creatures }
  document.body.replaceChildren(form)
  const heard = []
  form.addEventListener('adopt', (event) => heard.push(event.detail))
  return { form, heard, f: form.querySelector('form').elements }
}

export function choose(f, field, value) {
  f[field].value = value
  f[field].dispatchEvent(new Event('change'))
}

export const habitatNames = (f) => [...f.habitatId.options].map((o) => o.textContent)
