# Server architecture

How the server in `server/` is built, and which design patterns it uses. Read this when you want to know
where a piece of code belongs, or why it looks the way it does. The issues link here. It is the server's
counterpart of [`ARCHITECTURE_CLIENT.md`](ARCHITECTURE_CLIENT.md).

The server is plain JavaScript on Node: ES modules, Express 5, the official MongoDB driver. There is no
service layer, no repository layer and no ORM: the route that receives a request does the work, and you can
follow one request from the URL to the database and back in a single file.

## How to read this

You do not need to read it all at once. Each week of the server part has its sections:

| Week | Sections | About |
|---|---|---|
| 4 | the whole system, 1–4, 6, 10, 17 | the programs that run, the parts of the server, the path of a request, `ctx`, errors, login, start-up |
| 5 | 5, 7, 8, 11, 13 | MongoDB, the simulation, requests at the same moment, tests, where new code goes |
| 6 | 9, 12, 14–16, 18 | other servers, the patterns, and the other ways the server could have been built |

Sections 14 to 18 are the "why" sections. Each one names a common alternative, what it gives, and when we would
choose it instead. Read them when the server does not look like the tutorial or the job you know.

## The whole system

The rest of this document is about the inside of `server/`. First, the programs that run when you work, and how a
request travels between them. Four of them run on your own computer:

```mermaid
flowchart LR
  B["browser<br/>the client: views, components, services/"] -->|"localhost:5173<br/>the client's files, and /api/..."| DS["dev server<br/>client/dev-server.js"]
  DS -->|"/api/... passed on as it is"| API["API server<br/>server/ (npm run api), or the mock (npm run mock)"]
  API -->|"the driver, port 27017"| DB[("MongoDB<br/>in Docker (npm run db)")]
  API -.->|"week 6"| SMHI["SMHI"]
  API -.->|"week 6"| HUB["the hub"]
```

| Program | Started with | Port | Its job |
|---|---|---|---|
| Dev server | `npm run dev` | `CLIENT_PORT`, 5173 | serves the files of `client/`, and passes every `/api/...` on to the API server |
| API server | `npm run api` (your server) or `npm run mock` | `API_PORT`, 3000 | the contract: checks, rules, the simulation, the answers |
| MongoDB | `npm run db` (Docker Compose) | `MONGO_PORT`, 27017 | keeps the users, reserves, habitats and creatures |

The ports come from `.env`. Your server and the mock use the same port, so one of them runs at a time, and the client
does not know which one it talks to. That is the point of the contract: it worked against the mock in weeks 1 to 3,
and it works against your own server since week 5 without a change.

**One request, all the way.** You open **Overview**, and the client wants the creatures:

1. The view calls `services/creatures.js`, which calls `request()` in `services/http.js`, the only `fetch` of the
   client: `GET /api/creatures`.
2. The browser sends it to where the page came from, `localhost:5173`, with the `session` cookie, since it is the
   same address.
3. The dev server sees `/api/` and passes the request on to `localhost:3000`, cookie and all.
4. Your server: `/api` in `server.js`, `requireAuth` reads the cookie and sets `req.user`, the route in
   `routes/creatures.js` reads from MongoDB, brings each creature up to date and answers with JSON. Section 2 has this
   part in detail.
5. The answer goes back the same way, and the view draws the cards.

**Why a dev server in between?** For the browser, the client and the API are then at one address. A page may call
another address only if that server allows it (CORS), and the cookie would need more settings to follow. With one
address neither is needed. In assignment 3 Caddy takes the dev server's place: it serves the client's files and passes
`/api` on to your server, at one HTTPS address, so the cookie works in the same way.

SMHI and the hub are not on your computer, and the browser never meets them. From week 6 your server asks them, as
section 9 describes.

## 1. The big picture

```mermaid
flowchart TD
  I["index.js<br/>start-up: config, database, clock, weather, then listen"] --> S["server.js<br/>createApp(ctx): logger, /api, 404, errorHandler"]
  S --> RI["routes/index.js<br/>every route in the order a request meets it"]
  S --> DV["dev.js<br/>the course's own tools: test hooks, mock extras"]
  RI --> M["middleware/<br/>requireAuth, errorHandler"]
  RI --> R["routes/<br/>one file per resource; the work happens here"]
  S --> E["errors.js<br/>HttpError: how a route says no"]
  R --> V["validate.js, creature-rules.js, creature-state.js<br/>rules that more than one route needs"]
  R --> SIM["simulation/<br/>pure functions: hunger and weather effect"]
  R --> W["weather/<br/>the weather service (SMHI, cache)"]
  R --> HB["hub/<br/>the connection to the hub, and the ping"]
  R --> D["db.js, catalog.js, clock.js<br/>database access, the species list, time"]
```

Three rules keep it tidy:

1. **A route file knows HTTP and the database.** It reads the request, checks it, talks to MongoDB and
   answers. It does not know how the server was started.
2. **`simulation/` imports nothing from Express or MongoDB.** It takes plain values and returns plain
   values, so it can be tested with a few lines and no server.
3. **Anything a route needs from the outside comes in as `ctx`** (section 3), never through a global.

| What | Where | Example |
|---|---|---|
| Start-up | `index.js`, `config.js` | read `.env`, connect, listen |
| Wiring | `server.js`, `routes/index.js` | `createApp(ctx)`, `apiRoutes(ctx)` |
| Course tools | `dev.js`, `mock.js`, `test-support/` | `/api/__reset`, `/docs` (not part of the API) |
| Cross-cutting | `middleware/` | `requireAuth`, `errorHandler` |
| One resource | `routes/` | `creatures.js`, `habitats.js` |
| Shared rules | `creature-rules.js`, `creature-state.js`, `validate.js` | `checkPlacement()`, `refreshCreature()`, `parseBody()` |
| Pure logic | `simulation/` | `advance()`, `rateFor()` |
| The outside world | `weather/`, `hub/`, `db.js`, `clock.js` | `getWeather()`, `ctx.hub.request()`, `nextId()` |

## 2. The path of a request

`routes/index.js` is the one place that shows the order, and `server.js` puts all of it under `/api`. It matters, because the contract says which error wins
when a request is wrong in several ways:

```mermaid
flowchart TD
  Q["request"] --> P["public routes<br/>/health, /info, /species, login, register"]
  P --> H["test hooks<br/>only with TEST_MODE"]
  H --> A["requireAuth"]
  A -->|"not logged in"| E401["401"]
  A --> J["express.json()"]
  J -->|"body is not JSON"| E400["400"]
  J --> RT["the routes of the resources"]
  RT -->|"not found or not yours / breaks a rule / conflict"| E4["404 / 422 / 409"]
  RT -->|"nothing matched"| N["404"]
  E401 & E400 & E4 & N --> EH["errorHandler<br/>turns every thrown error into the contract's answer"]
```

`requireAuth` sits before the body parser on purpose: someone who is not logged in and sends broken JSON
gets 401, not 400. Reading `routes/index.js` from top to bottom is the quickest way to understand the server. Why the guard
sits where it does, and what the alternatives are, is in section 17.

**Where is my route?** Every URL starts with `/api`: `server.js` mounts everything from `routes/index.js` under it. So
`POST /api/auth/login` is the route in `routes/auth.js`, listed in `routes/index.js` on the line for `publicAuthRoutes`, and
`/health` without the prefix is a 404. The course's own tools (`/api/__reset`, `/docs`, ...) are not in that file; they are
in `dev.js`, and a plain run of your server does not have them.

Inside a route the steps are always the same, in this order:

```js
router.post('/creatures', async (req, res) => {
  const { name, speciesId, habitatId } = parseBody(req, { required: { ... } })  // 1. the shape: 400
  checkName(name, 30)                                                           // 2. the values: 422
  await checkPlacement(db, { reserveId: req.user.id, speciesId, habitatId })    //    the rules: 422
  await creatures.insertOne(creature)                                           // 3. the work
  res.status(201).json(view(creature))                                          // 4. the answer
})
```

## 3. `ctx`: giving the routes what they need

Every route file exports a **function that receives `ctx` and returns a router**:

```js
export function creatureRoutes(ctx) {
  const router = Router()
  const { db } = ctx
  router.get('/creatures', async (req, res) => { /* uses db, ctx.clock, ctx.getWeather */ })
  return router
}
```

`ctx` is a plain object that `index.js` builds once: the database, the configuration, the clock, the
logger, `getWeather`, the list of features. `routes/index.js` hands it to every route file.

This is **dependency injection without a framework**. The route does not fetch its database, clock or
weather itself; it is given them. The point is testing: the contract tests start the server with another
database, the test hooks put a fake clock and fake weather into `ctx`, and the route code never changes.
If you have used Spring, NestJS or Angular you know the idea; there a framework wires things together for
you, here you do it by hand in one place (`routes/index.js`) and can see exactly what happens.

It is also a **closure**: the functions inside `creatureRoutes` can use `db` and `ctx` because they were
created inside it. Two things to know:

- `ctx` is one bag with everything. That is simple and fine for a server this size; a bigger one would pass
  only what each route needs.
- It is not a service layer. What is injected are tools (database, clock), not a layer of business classes
  between the route and the database.

The client has the same habit in small: `http.js` takes a `fetchFn` that a test can replace.

## 4. Errors: throw, do not answer

A route that must say no **throws an `HttpError`** (`errors.js`) instead of writing the response:

```js
throw notFound('There is no such creature.')
throw unprocessable('habitat_full', 'The habitat is full.')
```

`errorHandler` catches it and sends the contract's answer: `{ "error": { "code": ..., "message": ... } }`
with the right status. The route reads as the happy path, and every error leaves the server in the same
shape. Express 5 passes an error thrown inside an `async` function on to the handler, so no `try/catch` or
`next(error)` is needed. An error that is not an `HttpError` is a bug: it is logged and the client gets a
plain 500.

The status code means one thing each, in the order the contract checks them:

| Status | Meaning | Example |
|---|---|---|
| 401 | not logged in | no cookie, or an old token |
| 400 | the wrong *shape* | not JSON, a missing or unknown field, a number where text was expected |
| 404 | not found, or not yours | `/creatures/999`, someone else's creature, `/creatures/abc` |
| 422 | the right shape, but a rule is broken | name too short, habitat full, species does not fit |
| 409 | a conflict with what exists | the username is taken |

`validate.js` has the checks: `parseBody` is the *shape* (400), and a value rule such as `checkName` is a 422.

## 5. Data: MongoDB without a layer on top

The routes use the MongoDB driver directly:

```js
const creatures = db.collection('creatures')
const creature = await creatures.findOne({ id, reserveId: req.user.id })
await creatures.updateOne({ id }, { $set: { name } })
```

- Collections: `users`, `reserves`, `creatures` and `counters`.
- **Ids are small integers** (the contract says so), made by `nextId(db, 'creatures')` from a `counters`
  collection. MongoDB's own `_id` is never shown to the client.
- A route always asks for the data **in the user's own reserve** (`reserveId: req.user.id`). That is what
  makes someone else's creature a 404.
- A `view()` function in each route file picks the fields that go out. The stored document is not the
  same as the answer (hunger is stored in sixtieths, the client sees a whole number).

## 6. Login: a cookie, a token, and `req.user`

Logging in checks the password with `bcrypt` and sets a **JWT in an httpOnly cookie** (`setSession`).
`requireAuth` reads the cookie, verifies the token, loads the user and sets `req.user`, so the routes
behind it simply use `req.user.id`. The token carries a number (`tokenGeneration`) so that `/__reset` in the
tests can make all earlier sessions invalid. Client and API share one address, so the cookie needs no CORS.

## 7. The simulation: logic without a server

Hunger rises with time, faster or slower depending on the weather. Nothing runs in the background. Instead
a creature is **brought up to date when it is read**: `advance()` in `simulation/hunger.js` takes the
creature, the time now and the rate, and returns the new hunger. It is a pure function: the same input
gives the same answer, and it needs no database or clock of its own. `ctx.clock.now()` supplies the time
and `ctx.getWeather()` the weather, so tests can control both.
`refreshCreature()` in `creature-state.js` does the rest for the routes: it calls `advance()`, stores the
result and answers with the creature as it is now.

```mermaid
sequenceDiagram
  participant C as client
  participant R as route
  participant DB as MongoDB
  participant SIM as advance()
  C->>R: GET /creatures/7
  R->>DB: findOne (hunger60, updatedAt)
  R->>SIM: creature, ctx.clock.now(), rate from ctx.getWeather()
  SIM-->>R: the new hunger
  R->>DB: updateOne, only if updatedAt is unchanged
  R-->>C: view(creature)
```

Keeping rules like this apart from the route is the one place where we separate logic from HTTP, because
it pays off: the rules are the part that is easy to get wrong and easy to test.

## 8. Things that go wrong together

Two requests can arrive at the same moment. Two things protect the data:

- **Conditional writes.** Bringing a creature up to date only writes if nobody changed it since we read it
  (`updateOne` with `updatedAt` in the filter). If someone did, we read again and redo the sum, so no update
  is lost.
- **Write, then check.** Adoption inserts the creature and then counts the habitat. If it is over capacity
  the route undoes its insert and answers `habitat_full`. Two requests for the last place never both
  succeed.

```mermaid
sequenceDiagram
  participant A as request A
  participant B as request B
  participant DB as MongoDB
  A->>DB: insert creature (the last place)
  B->>DB: insert creature (the last place)
  A->>DB: count the habitat: 4, over capacity
  A->>DB: delete its own insert
  A-->>A: 422 habitat_full
  B->>DB: count the habitat: 3, fine
  B-->>B: 201
```

(Both may be refused if their counts happen to overlap. That is accepted: the habitat is never over capacity.)

## 9. The outside world: the weather and the hub

Up to week 6 the server only answers. From then on it also asks: it is a client of two other servers, SMHI for the
weather and the course's hub. The browser talks to neither of them. It talks to our server, and our server talks to
them.

```mermaid
flowchart LR
  B["browser"] -->|"/api/..."| S["our server"]
  S --> DB[("MongoDB")]
  S -->|"the forecast, kept for a while"| SMHI["SMHI"]
  S -->|"a ping every two minutes, the atlas, the wilderness"| H["the hub"]
```

Both connections follow the same rules:

- **One module per outside service, in a folder of its own, given to the routes through `ctx`.** `index.js` puts
  `ctx.getWeather` (`weather/service.js`, which uses `weather/smhi.js`) and `ctx.hub` (`hub/client.js`) there. No route
  calls `fetch` itself. It is the same rule as `services/` in the client.
- **Every call has a timeout.** Another server may never answer, and without a timeout our request would wait with
  it. SMHI gets five seconds, the hub four.
- **A failure has one shape.** A timeout, a network error and a 5xx all become `503` with `weather_unavailable` or
  `hub_unavailable`, and the log says what really happened. An answer that is the hub's own business (404, 409, 422) is
  passed on with its own code, so that the client can say "already caught" and not "the hub is down".
- **Try again only when it is safe.** Reading, and catching, which the hub does only once whatever happens, are tried
  again. Letting a creature out is not: if the answer was lost, a second try could let it out twice.
- **Remember answers.** The forecast is kept for ten minutes per place, and a failure for thirty seconds, so that a
  slow SMHI does not make every request wait for the timeout again.
- **The core never depends on them.** The simulation uses the last weather it knew (`simulation/weather.js`), so
  `GET /creatures` answers when SMHI is down. The hub's routes are mounted only when the server is connected
  (`routes/index.js`), and a failure in the hub never touches the reserve, the habitats or the creatures.
- **Tests replace them through `ctx`.** The test hooks wrap `ctx.getWeather` from the outside, so the weather service
  knows nothing about tests. The hub has a test mode of its own, which the tests start.

**The ping is the server's first work that is not a request.** `hub/ping.js` runs on a timer, now and every two
minutes, and tells the hub the reserve's name, place and weather, and how its creatures are. Nobody waits for the
answer, so a failed ping is logged and tried again at the next tick. To tell how a creature is, the ping needs the
same rules as the routes, and it can use them because they are pure functions: `advance()`, `rateFor()` and `moodOf()`
from `simulation/`. That is the "second user" of section 15.

`routes/hub.js` (a factory like the others) passes the atlas, the events and the wilderness on to the client. Catching
checks *our* rules first (habitat, room, neighbours), then asks the hub to hand over the creature, and then creates it
locally with the hub's strength and age:

```mermaid
sequenceDiagram
  participant C as client
  participant R as routes/hub.js
  participant H as the hub
  participant DB as MongoDB
  C->>R: POST catch
  R->>DB: our rules: habitat, room, neighbours
  R->>H: hand over the creature
  H-->>R: the creature with strength and age
  R->>DB: create it locally
  R-->>C: 201
  Note over R,H: if the hub is down: 503 hub_unavailable, nothing else is affected
```

Spotting a rare creature is also written to our own `trophies` collection, so `GET /trophies` answers even when the
hub is down.

## 10. Start-up and configuration

`index.js` is the only file that starts things: it reads the settings (`config.js`, from `.env`), checks
them and says clearly what is wrong, connects to the database (a few retries, because it may still be
starting), builds `ctx`, creates the app with `createApp(ctx)` and listens. `createApp` does **not**
listen, so a test can create the app without opening a port.

`/health` answers 503 if the database is down; `/info` lists the features the server has, so the client
can adapt.

## 11. How it is tested

| Layer | What you test | How |
|---|---|---|
| Pure functions | input and output | `node:test`, no server (`simulation/`, the SMHI mapping) |
| The whole API | the contract, over HTTP | the contract tests start your server with `TEST_MODE=1` and call it |

Tests for the code you write in an issue carry its number in the name (`[05-40]`), so `npm run progress` can
tell which issues are done. The test hooks (`/__reset`, `/__time`, `/__weather`) exist only with
`TEST_MODE=1`; in production they are 404.

## 12. Pattern summary

| Pattern | Where | Idea |
|---|---|---|
| Middleware chain | `routes/index.js`, `middleware/` | each step handles one concern and passes on |
| Dependency injection (by hand) | `ctx` into `creatureRoutes(ctx)` | give the route what it needs; tests give something else |
| Factory function / closure | `xxxRoutes(ctx)`, `requireAuth(ctx)` | the inner functions keep what the outer one received |
| Throw to answer | `errors.js`, `errorHandler` | one place turns errors into responses |
| Pure core | `simulation/` | rules without side effects |
| Lazy update | `advance()` on read | no background job; compute when asked |
| Optimistic concurrency | conditional `updateOne` | write only if nobody else did |
| View function | `view()` in each route | what is stored is not what is sent |
| Feature flags | `ctx.features`, `GET /info` | optional parts exist only when built |
| Timeout, retry, fallback | `weather/`, `hub/client.js` | another server may be slow or down; the core goes on |
| Background job | `hub/ping.js` | work on a timer, which nobody waits for |

## 13. Where does new code go?

Ask in this order:

1. Is it a **rule** that needs no request or database (a calculation, a decision)? A pure function in
   `simulation/` or a small module, with a test.
2. Is it a **check that several routes need** (is this name valid, does this species fit)? A function in
   `validate.js` or `creature-rules.js`.
3. Is it something that **happens for many routes** (logging in, a header)? Middleware, and think about
   where in the order of `routes/index.js` it belongs.
4. Is it a **new operation on a resource**? A route in the file of that resource, using the four steps of
   section 2.
5. Does it **talk to something outside** (another server)? Its own folder like `weather/`, put into
   `ctx` so a test can replace it.

A new feature usually touches several of these. Feeding a creature is an example: the rule for how much
hunger drops is in `simulation/hunger.js`, the route in `routes/creatures.js` checks that you own the creature
and writes with a conditional update, and the answer goes through `view()`.

## 14. "Why not classes?"

If you come from Java, C# or Python you may expect `CreatureController`, `CreatureService` and
`CreatureRepository`. The server has none of them, on purpose. This is a choice for this course, not a law
of JavaScript, and the other way works too.

**What classes are for.** A class bundles *data that lives for a while* with the *functions that work on it*.
Look at what our server holds in memory between requests: almost nothing. The state is in MongoDB, and each
request starts from scratch: read the request, read the database, answer. A `CreatureService` would have no
data of its own, only methods. A class without state is a bag of functions with extra syntax.

**What we use instead:**

| In an OO language | Here | Why it is enough |
|---|---|---|
| Controller class with methods | a route file: `creatureRoutes(ctx)` | one function per request already fits Express |
| Constructor injection | the argument `ctx`, a closure | same idea (section 3), no `this` to track |
| Service / repository layer | the route and the MongoDB driver | the logic is a few lines; a layer would only forward calls |
| Model class with methods | a plain object and `view()` | a stored document is data, and rules are functions (`advance()`) |
| Static helper class | a module with exported functions | the module *is* the namespace |
| Exception hierarchy | one `HttpError` with a status and a code | see below |

**Where we do use a class:** `HttpError`, because `instanceof` and a stack trace are what `errorHandler`
needs, and a custom element on the client (`class X extends HTMLElement`), because the browser requires it.
A class is the right tool when the language or the platform asks for one, or when something really has
state and identity that lives for a while.

**What you give up.** There is no interface that says what a "service" must offer, so the shape is held
together by names and tests. Nothing stops a route from reaching for too much of `ctx`. In a large team or
a large codebase those guardrails matter, and that is when many JavaScript teams choose classes or
TypeScript (NestJS is built that way, with decorators and a DI container). The code you write here maps
directly onto it: a route file becomes a controller, `ctx` becomes injected services.

**The rule of thumb we follow:** start with functions and plain data. Reach for a class when you have state
that lives for a while, several things that must be kept consistent, or a platform that requires it.


## 15. "Why not more layers?"

Many backend tutorials, and many jobs, use a layered structure: **controller** (talks HTTP), **service** (the
business rules), **repository** (talks to the database), sometimes also a **model** layer, as in MVC. Here all of
that sits in the route functions, and the few rules that are worth sharing are small modules next to them. This is
chosen, not forgotten.

```mermaid
flowchart LR
  subgraph L["A layered server"]
    direction TB
    C1["controller<br/>reads the request"] --> S1["service<br/>the rules"] --> R1["repository<br/>the database calls"]
  end
  subgraph H["This server"]
    direction TB
    RT["route function<br/>reads the request, checks the rules, calls the database, answers"]
    RT -.-> F["pure functions where a rule is shared:<br/>validate.js, creature-rules.js, simulation/"]
  end
```

**What a layer is worth.** A layer is a place where you can change one thing without touching the rest: swap the
database behind a repository, call the same service from a web route and from a queue worker, test the rules
without HTTP. That is worth the extra files when you really do those things.

**Why it does not pay here:**

- **A layer must have something to hide.** Our "service" for feeding a creature would be: find it, call
  `advance()`, subtract thirty, write it back. That is the route. A `CreatureService.feed()` that the route calls
  with the same arguments only moves the lines to another file, and a reader has to open two files to follow one
  request.
- **There is one way in.** The only caller is an HTTP route. The day something else needs the same rule, move that
  rule to a function. That is exactly what happened with `checkPlacement` and `advance()`.
- **We never swap the database.** A repository is sold as "change MongoDB for PostgreSQL later". In practice the
  query style leaks through (conditional updates, `$set`, counters), so the swap is never as clean as the diagram.
- **The tests do not need them.** `ctx` (section 3) already lets a test replace the database, the clock and the
  weather, so a route can be tested whole.
- **You are learning the request.** The point of weeks 4–6 is to follow a request from the cookie to the database
  and back. With three layers you would spend the time on the pipes between them.

**What we do instead of layers:** the question in section 13. A rule that no request is needed for becomes a pure
function (`simulation/`, `creature-rules.js`), a check that several routes share goes in `validate.js`, and
everything that is about one request stays in its route. The code is split by *what it is*, not by *which layer*.

**When layers do pay off.** When many people work on one codebase, when the same rules are used from several entry
points (HTTP, a message queue, a scheduled job), or when the database really does vary (tests against an in-memory
one, several customers on different systems). Then the route functions get thick, you move the rules into services
and the queries into repositories, and the code you wrote here moves with them: it is the same code, in more files.
If you meet MVC, NestJS, Spring or ASP.NET at work, you will recognize all of it. A route file is a controller,
`creature-rules.js` is a service in small, `ctx.db` is where a repository would sit.

**The rule of thumb we follow:** add a layer when you can name the second user of it, not before.

## 16. "Why not Mongoose?"

If you have used MongoDB from Node before you may know **Mongoose**, a library that adds schemas, models and
validation on top of the driver. We use the plain **MongoDB driver** (`mongodb`) and write the checks ourselves.

- **You see what MongoDB sees.** `findOne`, `updateOne`, `$set` and a conditional update are MongoDB. With Mongoose
  you mostly meet `Creature.findById()` and `creature.save()`, and the database becomes a detail you learn only
  when something breaks. Here the database is part of the lesson.
- **We already validate, in the right place.** The contract says what a request may contain, and the `400` and
  `422` answers come from `validate.js` (section 2 and 4). A Mongoose schema would validate a second time, with
  its own error format that we would have to translate back into the contract's.
- **Conditional writes are the point.** Section 7 and 8 rely on `updateOne` with a condition. In Mongoose it works,
  but a model's `save()` is the easy path and it overwrites, which is the bug we want you to avoid.
- **Fewer concepts.** Schemas, models, middleware hooks, `populate` and lean documents are a whole library to learn
  in a course that is about the server.

Mongoose is common and a fine choice, especially when a team wants the schema in the code and does not want to
write validation by hand. What you learn here (collections, queries, indexes, updates) is what Mongoose is built
on, so it carries over.

## 17. "Where does `requireAuth` go?"

In `routes/index.js` the guard is mounted **once**, in the middle of the chain: the public routes come before it, and every
route of the resources comes after it. Express reads the chain from top to bottom, so a route that is mounted after
`requireAuth` can only be reached by someone who is logged in, and a route mounted before it is open to everyone.

```mermaid
flowchart TD
  A["public routes<br/>/health, /info, /species, login, register"] --> G["requireAuth"]
  G -->|"no valid cookie"| E["401"]
  G --> B["protected routes<br/>reserve, habitats, creatures, weather, hub"]
  B --> N["notFoundHandler"]
```

**What it gives.** A new route in `creatures.js` is protected without anyone remembering to protect it. The mistake
you can make is the opposite one, to open something, and that takes a decision about where to mount it. This is called
failing closed. A side effect is that every path that is not public answers `401` to a visitor who is not logged in,
also a path that does not exist (the contract's rule in section 2: 401 comes before 404). A stranger cannot find out
which paths exist.

**What it costs.**

- The mounting order is the security. A route mounted a few lines too high is open, and nothing in the route file says so.
- The guard is not where you read the route. You have to know `routes/index.js`.
- It suits one kind of protection ("logged in"). It does not fit well when the rules differ per route.

**Guard on each route.** The other common way is to put the guard on the route that needs it:

```js
router.get('/creatures', requireAuth, listCreatures)
router.delete('/users/:id', requireAuth, requireRole('admin'), removeUser)
```

Express takes several functions in a row, and each one can stop the request. It is easy to read, and it is the right
choice when the rules differ. The price is the opposite mistake: a new route without its guard is open, and nothing
fails. You can combine the two ways, as is usual: one guard for a whole router with `router.use(requireRole('admin'))`
in that router's file, and a single guard on one route.

**More guards.** They are added at the level where they apply, not all at the top. "Everything needs a login" stays in
`routes/index.js`. "Only the owner of the reserve" is already checked in the routes, by filtering on `req.user.id`. A role
check that covers one router goes first in that router, and one that covers a single route goes on that route.

**Why this server mounts one guard.** Almost everything is protected, there is one kind of protection, and there are only
a handful of public routes. With more roles or more kinds of protection we would guard per router or per route.

**The safety net.** Because the order decides everything, there is a test that does not trust it: `[04-10] every
operation that is not public answers 401 without a login` goes through all operations in `openapi.yaml` that do not
say `security: []`, calls each one without a cookie and expects `401`. A route mounted on the wrong side of the guard
fails it. The test is a good idea whichever of the two ways you choose.

## 18. How servers talk to each other: the choices

Section 9 is one way to let servers work together. It is a common one, but each part of it is a choice, and you will
meet the others:

| What we do | The alternative | When the alternative pays off |
|---|---|---|
| The browser asks our server, which asks SMHI and the hub | The browser calls the other server itself | An open API with no key, when nothing has to be combined or remembered. Through a server the key and the hub's token stay secret, one cache serves every visitor, and the client sees one API in one format. A server that exists for its client like this is often called a *backend for frontend*. |
| We ask: a ping every two minutes, and the client asks again now and then | **Push**: the other server calls us (a *webhook*), or keeps a connection open (*server-sent events*, *WebSockets*) | When news must arrive at once. Asking is simpler and survives a restart on either side, but the news is late and most requests bring nothing. Push needs an address the other side can reach, and a check of who is calling. |
| We call now, inside the request or on the timer | A **message queue** (RabbitMQ, Kafka, Redis streams): one side puts a message down, the other picks it up when it can | When the other side may be down for a while, or the work is slow. The queue keeps the message, but it is one more server to run, and the answer comes later. |
| A timeout, two tries, and a failure remembered for thirty seconds | A **circuit breaker**: after a number of failures, stop calling for a while and fail at once | When many requests depend on a service that is down. Our remembered failure is a small one. |
| A few calls written by hand with `fetch` | A **client generated** from the other server's OpenAPI description, or its own SDK | When the other API is large. The hub has one (`hub.yaml`); by hand you see every request. |
| One server, and the hub beside it | **Microservices**: the server split further, a weather service of its own | When teams or load differ between the parts. Every split turns a function call into a network call, with everything in this section. |

**The rule of thumb:** a call to another server can be slow, fail, or happen twice, and the server must be able to
live with each of them. Every choice in the table is a way to do that, at a different price.
