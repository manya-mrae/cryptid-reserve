# Our client and the frameworks

You have probably heard of React, Vue, Angular and Svelte, and you may wonder why this client uses none of
them. This article shows the same pieces of our client next to how they look in two frameworks: **React**
(the big one) and **Lit** (a small one that is a thin layer over the Web Components you already use here).
The point is not to pick a winner. It is to show that **the ideas you learn in this course are the ideas
the frameworks are built on**, so you can move to any of them quickly.

Read [`ARCHITECTURE_CLIENT.md`](ARCHITECTURE_CLIENT.md) first. The React and Lit snippets are
sketches written for comparison, not code in this repository.

## 1. What a framework gives you

Three things, in this order of importance:

1. **Rendering from data.** You describe what the page looks like *for the current data*. When the data
   changes, the framework updates the page. In our client you do this by hand (`render()`, setters,
   "update in place").
2. **A component model.** A standard way to make a reusable piece with inputs and outputs. We use custom
   elements; React uses functions; Lit uses custom elements with a template.
3. **An ecosystem and conventions.** Routers, state libraries, test tools, tutorials, and developers who
   already know the pattern.

What the framework does *not* change: the server, the contract, `fetch`, HTML, CSS, and your own rules
(`fitReason()`, `validateName()`). Those files would be copied over unchanged, which is why we keep them
pure and separate.

## 2. Props down, events up

The rule is the same everywhere; only the syntax changes. Here is the move form on the creature page.

**Our client**

```js
const mover = el('move-form', { onmove: ({ detail }) => move(detail.habitatId) })
mover.options = moveOptions(creature, habitats, creatures, byId)   // data in
// inside the component:
this.dispatchEvent(new CustomEvent('move', { detail: { habitatId } })) // event out
```

**React**

```jsx
<MoveForm
  options={moveOptions(creature, habitats, creatures, byId)}   // props down
  onMove={(habitatId) => move(habitatId)}                      // a function prop up
/>

function MoveForm({ options, onMove }) {
  const [choice, setChoice] = useState(options.find((o) => o.current)?.id)
  return (
    <form onSubmit={(e) => { e.preventDefault(); onMove(choice) }}>
      <label>Move to
        <select value={choice} onChange={(e) => setChoice(Number(e.target.value))}>
          {options.map((o) => (
            <option key={o.id} value={o.id} disabled={!o.fits}>{o.name}</option>
          ))}
        </select>
      </label>
      <button>Move</button>
    </form>
  )
}
```

**Lit**

```js
class MoveForm extends LitElement {
  static properties = { options: { type: Array }, _choice: { state: true } }
  render() {
    return html`
      <form @submit=${this._submit}>
        <label>Move to
          <select @change=${(e) => (this._choice = Number(e.target.value))}>
            ${this.options.map((o) => html`<option value=${o.id} ?disabled=${!o.fits}>${o.name}</option>`)}
          </select>
        </label>
        <button>Move</button>
      </form>`
  }
  _submit(e) {
    e.preventDefault()
    this.dispatchEvent(new CustomEvent('move', { detail: { habitatId: this._choice } }))
  }
}
```

What to notice:

- Data goes in as `options` in all three. Our version sets a property on an element, React passes a prop,
  Lit declares a reactive property.
- The difference is in how *events* go out. We and Lit use DOM `CustomEvent`s, so a component can be used
  from any page, even one without a framework. React passes a **function** as a prop (`onMove`) and calls
  it. Same idea, different transport.
- In ours, the form's `render()` builds the elements. In React and Lit, you write a template of what it
  should look like and the framework works out what to change.

## 3. Update in place

In `creature-status` the first `render()` builds the elements and later calls only change text and
attributes, so the Feed button keeps its focus and the picture keeps animating. We wrote that by hand:

```js
this.mood.textContent = `${capitalize(c.mood)}, hunger ${c.hunger}`
this.meter.value = c.hunger
```

In a framework **this is the main thing you stop doing**:

```jsx
function CreatureStatus({ creature, species, habitat, onFeed, busy }) {
  return (
    <div className="row">
      <CreatureArt species={creature.speciesId} mood={creature.mood} />
      <div>
        <p>{species.name} in {habitat.name}</p>
        <p>{capitalize(creature.mood)}, hunger {creature.hunger}</p>
        <meter min="0" max="100" value={creature.hunger} aria-label={`Hunger ${creature.hunger} of 100`} />
        <button onClick={onFeed} aria-disabled={busy}>Feed</button>
      </div>
    </div>
  )
}
```

There is no "build" step and no "update" step: you write one description and React compares it with the
previous one and changes only the parts that differ (the button stays the same element, so focus stays).
Lit does the same for its `html` templates. This is the real gain, and it is why larger apps use them: the
more state a page has, the more by-hand updates you would need.

The cost is that you must learn how the framework decides *when* to redraw (React's rules for state and
effects are the most common source of beginner bugs), and your page now depends on the framework's code.

## 4. Talking to the server

Our `services/` files stay as they are in any framework. What changes is *who calls them and when*.

**Our client**: the view is an async function that loads, then builds.

```js
export async function habitatsView() {
  const [habitats, creatures, species] = await Promise.all([
    habitatService.list(), creatureService.list(), speciesService.list(),
  ])
  return el('section', {}, /* ... */)
}
```

**React**: the component draws what it has now and asks to load when it first appears. It needs a state
for the three situations (loading, failed, loaded).

```jsx
function Habitats() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    Promise.all([habitatService.list(), creatureService.list(), speciesService.list()])
      .then(setData, setError)
  }, [])
  if (error) return <p role="alert">{messageFor(error)}</p>
  if (!data) return <p>Loading…</p>
  return <section>{/* ... */}</section>
}
```

In practice, React projects hide this behind a library (TanStack Query, SWR) or the framework's own loading
feature. Those exist because the code above gets repeated on every page. Our views avoid the repetition
because the **router** waits for the view's promise and shows the result.

## 5. Routing

| | Our client | React | Lit |
|---|---|---|---|
| Table | `addRoute('/creatures/:id', creatureView)` | `<Route path="/creatures/:id" element={<Creature />} />` (React Router) | not included; use a small router library or your own, like ours |
| Parameters | passed to the view: `creatureView({ id })` | `const { id } = useParams()` | depends on the router |
| Guard | `{ public: true }` flag in the router | a wrapper component that redirects | depends on the router |

React and Lit do **not** include routing. In React you add a library; the shape is the same as our table
because it is the same idea: *one place that maps an address to the thing that draws the page*.

## 6. Shared state: our `auth.js` and React's Context

`auth.js` keeps who is logged in, offers `onUserChange(listener)`, and the menu subscribes. That is the
observer pattern. React's version is called **Context**:

```jsx
const AuthContext = createContext(null)

function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  useEffect(() => { authService.me().then(setUser, () => setUser(null)) }, [])
  return <AuthContext value={{ user, setUser }}>{children}</AuthContext>
}

function Menu() {
  const { user } = useContext(AuthContext)     // re-draws when the user changes
  return user ? <span>{user.username}</span> : <a href="#/login">Log in</a>
}
```

Ours: a module-level variable plus a list of listeners. React: a provider plus a hook. Both mean "many
components need this, and when it changes they all update". In Lit you would use a small controller or a
store library. For a few facts like this, a plain module (ours) is fine; frameworks add structure for
when there are dozens.

## 7. Forms

Our `adopt-form` reads values from the inputs when you submit and validates with `validate.js`. React
usually keeps each field's value in state (a *controlled* input) so the page can show errors while you type.
Lit works like ours unless you choose to bind values. In all three the **rules stay in `validate.js`**; only
how the values get there differs. This is the practical benefit of keeping rules as plain functions.

## 8. What a framework removes, and what it costs

| It removes | It costs |
|---|---|
| The hand-written "update in place" code | A build step and a toolchain (Vite, a compiler, a lot of `node_modules`) |
| Having to invent your own structure (you follow theirs) | You must learn their rules (hooks, templates, lifecycle) |
| Writing a router, state sharing and data loading again | Dependencies that change; upgrades and security fixes become your job |
| Mistakes with focus and stale DOM when state grows | Your code only runs with the framework; debugging goes through its layer |
| | Less insight into what the browser is doing |

Our choice for this course is plain JavaScript and Web Components, for a teaching reason: when you write
the update-in-place code, the focus handling and the event flow once by hand, you see what a framework
does for you. You will use a framework with much better judgement after having been without one.

## 9. If you want to try Lit

The optional issue `02-60` rewrites one component with Lit. It is a good first step because Lit
components **are** custom elements: `<move-form>` in our pages would not change, whether it is written by
hand or in Lit. You cannot get that smooth a path from our client to React, but the ideas (props down,
events up, state in one place, render from data) carry over directly.

Do not mix the two styles inside one component; pick one for each element and keep the rest as it is.

## 10. Summary

| Our client | React | Lit | The idea |
|---|---|---|---|
| `el.prop = value` | props | reactive properties | data goes down |
| `CustomEvent` | function props (`onMove`) | `CustomEvent` | events go up |
| `render()` by hand, update in place | re-run the function, the framework compares | template re-render | draw from data |
| `services/` | the same, or a data-loading library | the same | server calls in one place |
| `router.js` | React Router | a router library | address to view |
| `auth.js` + `onUserChange` | Context + hook | controller or store | shared facts |
| `validate.js`, `util/fit.js` | the same files | the same files | rules are plain functions |
