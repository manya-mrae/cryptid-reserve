# Client architecture

How the client in `client/` is built, and which design patterns it uses. Read this when you want to know
where a piece of code belongs, or why it looks the way it does. The issues link here.

The client is plain JavaScript: ES modules, Web Components, no framework and no build step. The browser
loads `src/main.js` and everything else is imported from there.

## 1. The big picture

```mermaid
flowchart TD
  main["main.js<br/>start-up: routes, GET /info, who am I"]
  router["router.js<br/>address → view"]
  views["views/<br/>load data, call the server"]
  components["components/<br/>draw things, send events"]
  services["services/<br/>one file per resource"]
  http["http.js<br/>the only fetch"]
  util["util/, validate.js<br/>small pure functions"]
  facts["auth.js, features.js<br/>who is logged in,<br/>what the server can do"]
  theme["theme.js<br/>day or night"]
  main --> router
  main --> facts
  main --> theme
  router --> views
  views --> components
  views --> services
  views --> util
  views --> facts
  components --> util
  services --> http
```

An arrow means "imports". The picture is as important for the arrows that are _missing_: nothing points from a
component to a view, and nothing but `http.js` calls the server. Written as a tree:

```
main.js ── router.js ── views/ ── components/, services/ ── http.js, util/, validate.js
```

Three rules keep it tidy, and they are easy to check with a search:

1. **A component never imports a view.** It gets data through properties and reports through events.
2. **`fetch` and URLs live in `services/`.** Views and components call `creatureService.feed(id)`; nobody
   else writes `'/creatures/...'`.
3. **`util/` and `validate.js` import nothing that draws or talks to the server.**

There are a few honest exceptions, and they are on purpose: `weather-panel` fetches its own data (section
2), `dev-clock` calls the test hooks, and `app-shell` knows the router and who is logged in because it is
the frame around everything.

| Layer         | Folder                 | Knows about                                | Example                               |
| ------------- | ---------------------- | ------------------------------------------ | ------------------------------------- |
| Entry         | `main.js`              | everything, wires it up                    | routes table                          |
| Views         | `src/views/`           | server, components, router                 | `creature.js`                         |
| Components    | `src/components/`      | only their own props and events            | `move-form.js`                        |
| Server access | `services/`            | HTTP                                       | `creatureService.feed(id)`            |
| Pure helpers  | `util/`, `validate.js` | nothing                                    | `fitReason()`, `validateName()`       |
| Styles        | `styles/`              | design tokens; layout, components, the map | `tokens.css`, `layout.css`, `map.css` |

## 2. Views and components

This is the most important distinction in the client.

- A **view** is a function `(params) => Element` (it may be `async`). It is one page. It _loads_ the data,
  _calls_ the server when something happens, handles errors, and puts components together.
- A **component** is a custom element (`class X extends HTMLElement`) or a small function that returns
  an element. It _shows_ what it is given and _tells_ the outside when something happened. It does not
  fetch, does not navigate, and does not know which page it is on.

```js
// views/creature.js: the view knows the server
const mover = el('move-form', {
  onmove: ({ detail }) => move(detail.habitatId), // event out
})
mover.options = moveOptions(creature, habitats, creatures, byId) // data in, again, when it changes
```

```js
// components/move-form.js: the component knows nothing about the server
this.dispatchEvent(new CustomEvent('move', { detail: { habitatId } }))
```

### Pattern: props down, events up

Data goes **down** into a component through properties (setters such as `set options(value)`) or
attributes. Things that happen go **up** as `CustomEvent`s. The same idea is used by React, Vue and Lit;
here it is plain DOM. The parent listens on the component itself (`onmove`), so the events do not need
to bubble.

Why: a component that only receives data and sends events can be tested without a server (give it data,
click, check the event), and can be reused on another page.

```mermaid
sequenceDiagram
  actor U as User
  participant V as View (adopt.js)
  participant C as Component (adopt-form)
  participant S as creatureService
  V->>C: form.options = lists (data down)
  U->>C: presses Adopt
  C->>C: validateAdoption()
  C-->>V: CustomEvent "adopt" (event up)
  V->>S: adopt(species, habitat, name)
  S-->>V: the new creature, or an error
  V->>C: form.error = message (data down again)
```

Look at `adopt-form.js` for the whole pattern: the form validates, shows errors and sends `adopt`. The view
`adopt.js` sends the request and either navigates to the new creature or gives the form an error message.

### Two kinds of component

| Kind                              | Use when                                                  | Example                           |
| --------------------------------- | --------------------------------------------------------- | --------------------------------- |
| **Function** returning an element | it is drawn once and has no behaviour of its own          | `speciesInfo(species)`            |
| **Custom element**                | it has state, reacts to the user, or must update in place | `editable-name`, `release-button` |

Start with a function. Make it a custom element when it needs its own state (for example "am I editing?").

A custom element normally takes its data in through **setters** and draws in one `render()`; `adopt-form`,
`move-form` and `creature-card` do. Two have a different shape for a reason: `creature-status` builds its
elements once and only updates them (next pattern), and `location-form` has a `show(state)` method
because it gets many related values at once, which is easier to keep consistent in one call.

### Pattern: update in place

`creatureView` builds its components **once** and later only sets new values on them (`status.creature =
creature`). It does not draw the page again. That keeps the keyboard focus where it was and lets a screen
reader hear changes in an element that was already on the page (the `role="alert"` error box). The
strictest example is `creature-status.js`: the first `render()` builds the elements, later calls only change
their text and attributes, so the Feed button keeps its focus and the picture keeps animating. Other
components (`move-form`, `editable-name`) rebuild their few children when set; that is fine when the
focus is handled on purpose, as `editable-name` does.

### Pattern: a component that fetches its own data (the exception)

`weather-panel` loads its own data. This is on purpose: the weather can be unavailable (`503`), and that
must never stop the page around it. Most components should not do this.

## 3. Talking to the server

Two small layers, each with one job:

1. **`services/http.js`: the only `fetch`.** JSON in and out, cookie, timeout, and every error becomes an
   `ApiError` with `status` and `code`. A `401` anywhere tells the app that the session ended.
2. **`services/<resource>.js`: one file per resource, one function per call** (`creatures.js` has `list`,
   `get`, `adopt`, `feed`, `rename`, `moveTo`, `release`). A view reads like a story and never builds a URL:

   ```js
   import * as creatureService from '../services/creatures.js'
   creature = await creatureService.feed(creature.id)
   ```

   A new feature adds functions to the file of its resource and does not change the old ones. Names such as
   _service_ are what React, Angular and Vue projects use for the same idea, so the habit follows you.

Wording for errors lives in **`util/errors.js`**: `messageFor(error)` turns an error code (`not_hungry`) into a
friendly text ("It is not hungry right now.") and falls back to the server's own message. The server decides the
rules; the client only decides the wording.

A call from a view to the server passes through both layers, and a failure comes back as one kind of error:

```mermaid
sequenceDiagram
  participant V as View
  participant S as creatureService.feed
  participant H as http.js request()
  participant A as Server (/api)
  V->>S: feed(7)
  S->>H: http.post('/creatures/7/feed')
  H->>A: fetch (JSON, cookie, timeout)
  alt the server says yes
    A-->>H: 200 and JSON
    H-->>S: the data
    S-->>V: the creature
  else the server says no
    A-->>H: 422 and { error: { code, message } }
    H-->>S: throws ApiError (status, code)
    S-->>V: the error is not caught here
    V->>V: messageFor(error) and show it
  end
```

This is the **facade** pattern: a simple interface in front of something messier. If an address or the
shape of a request changes, you change one service function and not every view that uses it.

The client also checks input before sending it (`validate.js`), but only to give quick feedback. The
server checks again and always has the last word; its answer is shown with `messageFor(error)`.

## 4. Routing: one table, one place to look

`router.js` keeps a table of address patterns and views (`addRoute('/creatures/:id', creatureView)`).
When the part after `#` changes it finds the matching view, runs it and puts the result in `<main>`.

```mermaid
flowchart TD
  A["the address changes: #/creatures/7"] --> B["matchRoute against each route in the table"]
  B --> G{"a public route,<br/>or someone is logged in?"}
  G -- no --> L["navigate to /login"]
  G -- yes --> F{"a route matched?"}
  F -- no --> NF["the not-found view"]
  F -- yes --> V["run the view with its params"]
  NF --> M
  V --> M{"still the latest navigation?"}
  M -- no --> X["throw the answer away"]
  M -- yes --> P["put the element in main,<br/>move focus to main"]
```

- `matchRoute(pattern, path)` is a pure function and is tested on its own.
- Guards live in the router: a route that is not public sends you to `/login` when nobody is logged in.
- Views can be `async`. A counter makes sure that a slow answer for an old address is thrown away if you
  already navigated somewhere else.
- After each navigation the focus moves to `<main>`, so a keyboard or screen reader user starts at the
  new page.

This is a small **front controller**: one entry point decides what handles each request.

## 5. Shared facts: observer and capabilities

- **`auth.js` holds who is logged in** and offers `onUserChange(listener)`. The menu subscribes, so it
  changes when you log in or out. That is the **observer** pattern: the one who changes does not know who
  is listening. Only `auth.js` changes the value; everyone else reads it.
- **`features.js` asks the server what it can do** (`GET /info`) once at start. `hasFeature('move')`
  decides whether a view shows the move form. The client adapts to the server instead of assuming it, so
  the same client works with a server that is only partly finished. Parts that are not available yet are
  left out of the view. (In the starter project the parts you have not built yet are shown as locked
  cards, `todo-box`.)

## 6. Small building blocks

- **`el(tag, props, ...children)`** (`util/el.js`) builds an element. A name that starts with `on` adds an
  event listener, a name that starts with a dot sets a property (`'.options': list`), everything else is an
  attribute. It makes the DOM code read like the HTML it creates, and it never builds HTML from strings,
  which avoids the cross-site-scripting traps of `innerHTML`. (The only `innerHTML` is in `creature-art` and `habitat-art`, which draw fixed SVG text that the server never touches.)
- **Pure functions for the rules** (`util/fit.js`, `validate.js`, `matchRoute`). Input in, answer out, no
  DOM and no server. `moveOptions()` decides which habitats a creature can move to; the component only
  draws the answer. Pure functions are the easiest code to test and to understand.
- **Design tokens** (`styles/tokens.css`). Colours, spacing and radii are CSS variables. Light and dark
  themes change the variables and nothing else, and the pictures of creatures and habitats follow along.

## 7. Accessibility is part of the structure

These choices were made for the keyboard and screen reader user and cost almost nothing:

- Real elements: links for navigation (`<a href>`), buttons for actions, `<label>` on every field.
- Errors in an element with `role="alert"` that exists _before_ the text is set.
- Focus is moved on purpose (after a route change, after Cancel) and never lost by redrawing.
- `aria-disabled` instead of `disabled` on a button that the user just pressed (Feed, Adopt, Log in),
  because a disabled button loses the focus. The button then ignores clicks while the request runs.
- Movement stops with `prefers-reduced-motion`.

## 8. How it is tested

Tests use Node's built-in runner (`node --test`) and `happy-dom`, a browser simulated in Node.

| Layer          | What you test                                      | Example                                     |
| -------------- | -------------------------------------------------- | ------------------------------------------- |
| Pure functions | input and output                                   | `validateName`, `matchRoute`, `moveOptions` |
| Components     | give props, click, check the event                 | `editable-name.test.js`                     |
| Views          | a fake server (`fakeFetch`), then look at the page | `creature-view.test.js`                     |

Tests for the code that a student writes in an issue carry its number in the name (`[02-50]`), so
`npm run progress` can tell which issues are done. Tests for finished code (`creature-view`, `profile-view`)
have no number.

## 9. Pattern summary

| Pattern                        | Where                    | Idea                                            |
| ------------------------------ | ------------------------ | ----------------------------------------------- |
| Props down, events up          | views and components     | data flows down, events flow up                 |
| Facade                         | `services/`              | one simple interface in front of HTTP           |
| Observer                       | `auth.js`, `CustomEvent` | the sender does not know who listens            |
| Front controller / route table | `router.js`              | one place decides which view handles an address |
| Builder helper                 | `el()`                   | create DOM in code that reads like markup       |
| Pure core                      | `fit.js`, `validate.js`  | rules without side effects                      |
| Capability detection           | `features.js`            | adapt to what the server says it can do         |
| Update in place                | `creature-status.js`     | change the parts that changed, keep focus       |

## 10. And the frameworks?

Every pattern above exists in React, Vue and Lit under other names. [`FRAMEWORKS.md`](FRAMEWORKS.md) shows
our code next to React and Lit, and what a framework removes and what it costs.

## 11. Where does new code go?

Ask in this order:

1. Is it a **rule** (can this fit, is this name valid)? A pure function in `util/` or `validate.js`, with a test.
2. Is it a **server call**? A function in the `services/` file of that resource.
3. Does it only **show something or collect input**? A component, with props in and events out.
4. Does it **load data, call the server or navigate**? A view.
5. Is it something every page needs to know? `auth.js` or `features.js`, and think twice.

A feature usually touches several places. The map is an example: the geometry is a pure function in
`util/map.js`, the towns and the outline of Sweden are static data in `data/`, the SVG is drawn by the
component `map-svg.js`, saving the position is `reserveService.relocate()`, and `views/map.js` ties them
together. Its styles are in `styles/map.css`.

The API page (`#/api`) is a second small example. `util/api-model.js` turns the contract into rows (pure, tested),
`services/openapi.js` fetches it, `api-table` and `api-row` draw it, and `views/api.js` ties them together.

The hub page (`#/hub`) is a third example, with a live feed. `util/hub-view.js` holds the rules (zoom and pan of the map, how a creature looks at a given zoom (`creatureLook`: a dot from afar, rare ones hidden until close) and zooming to a reserve (`focusOn`),
the list that stands in for the map, which habitats a caught creature may go to), `services/hub.js` talks to _our own
server_, which proxies the hub (the browser never meets the hub), `hub-map` and `wild-panel` draw and report, and
`views/hub.js` polls (`util/poll.js`: atlas every 30 s, wilderness and events every 10 s, paused while the tab is hidden,
stopped when the view leaves the page). A `503 hub_unavailable` is shown as a calm notice and the page keeps what it had.
The map is finished code; you write the connection, the polling, the info panel and the catching.

## 12. "Why not classes?"

Custom elements are classes, because the browser requires `class X extends HTMLElement`. Everything else
is functions and plain data: views, services, `el()`, `matchRoute()`, `validateName()`. The reason is the
same as on the server: a class bundles state with the functions that use it, and most of our code has no
state of its own (the data comes from the server and is handed down as properties). A `CreatureService`
class would be a bag of functions, so `services/creatures.js` is a module instead, and `import * as
creatureService` gives the same `creatureService.feed(id)` call you know from OO code. The longer
reasoning, and what you give up, is in section 14 of [`ARCHITECTURE_SERVER.md`](ARCHITECTURE_SERVER.md).
