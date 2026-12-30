import './components/app-shell.js'
import * as auth from './auth.js'
import { loadInfo } from './features.js'
import { addRoute, setNotFound, start } from './router.js'
import { el } from './util/el.js'
import { apiView } from './views/api.js'
import { adoptView } from './views/adopt.js'
import { creatureView } from './views/creature.js'
import { hubView } from './views/hub.js'
import { leaderboardView } from './views/leaderboard.js'
import { habitatsView } from './views/habitats.js'
import { mapView } from './views/map.js'
import { overviewView } from './views/overview.js'
import { profileView } from './views/profile.js'
import { loginView } from './views/login.js'

// Start-up: theme, route table, then what the server can do (GET /info) and who is logged in,
// and only then the router, so the first view already knows both.

addRoute('/login', loginView, { public: true, title: 'Log in' })
addRoute('/', overviewView, { title: 'Overview' })
addRoute('/habitats', habitatsView, { title: 'Habitats' })
addRoute('/adopt', adoptView, { title: 'Adopt' })
addRoute('/creatures/:id', creatureView, { title: 'Creature' })
addRoute('/map', mapView, { title: 'Map' })
addRoute('/hub', hubView, { title: 'Hub' })
addRoute('/hub/:reserveId', hubView, { title: 'Hub' })
addRoute('/hub/wild/:wildId', hubView, { title: 'Hub' })
addRoute('/leaderboard', leaderboardView, { title: 'Leaderboard' })
addRoute('/api', apiView, { title: 'API', public: true })
addRoute('/profile', profileView, { title: 'Profile' })
setNotFound(() => el('p', {}, 'There is no such page.'))

const shell = document.querySelector('app-shell')
try {
  await loadInfo()
  await auth.loadUser()
} catch (error) {
  shell.outlet.replaceChildren(el('p', { class: 'error', role: 'alert' }, error.message))
  throw error
}
await start(shell.outlet)
