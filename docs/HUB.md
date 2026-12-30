# The hub

Your reserve lives in your own server. The **hub** is the course's shared server: one for the whole class, run by the
teacher. It puts every connected reserve on one map of Sweden, keeps a wilderness of creatures between them, and
tells everyone what happens. This guide is about the hub as a game and as a system: who owns what, what is stored
where, and which rules are yours and which are the hub's. How the code in your server is built is in section 9 of
[ARCHITECTURE_SERVER.md](ARCHITECTURE_SERVER.md).

Issue `06-30` connects your server. Later issues add to what your server does with the hub, and each of them links
back here.

## 1. The picture

```mermaid
flowchart LR
  B1["your browser"] -->|"/api/..."| S1["your server"]
  S1 --> DB1[("your MongoDB")]
  S1 -->|"ping, atlas, events, wilderness"| H["the hub"]
  H --> HDB[("the hub's MongoDB")]
  S2["another student's server"] --> H
  S3["... about 80 servers"] --> H
```

Three things to notice:

- **The browser never talks to the hub.** It talks to your server, which asks the hub and passes the answer on. The
  key to the hub stays in your server, and your server decides what each of its users may see.
- **Every server is a client of the hub.** The hub does not call your server. It only answers, so your server can be
  on your laptop, behind a home router, and still take part.
- **The hub is not needed for your reserve to work.** If it is down, the hub page says so, and everything else in
  your app works as before.

## 2. Who owns what

| What | Owned by | Stored in |
| ---- | -------- | --------- |
| Users, passwords, sessions | your server | your MongoDB (`users`) |
| Your reserve: name, place, habitats | your server | your MongoDB (`reserves`, `habitats`) |
| Your creatures, their hunger and care | your server | your MongoDB (`creatures`) |
| The rules for adopting, feeding, moving | your server | your code |
| What the map shows of your reserve | your server tells, the hub keeps | the hub, the latest ping only |
| The wilderness and its creatures | the hub | the hub's MongoDB |
| Who caught a wild creature first | the hub | the hub's MongoDB |
| Trophies of the rare creatures | the hub decides, your server keeps a copy | both |
| The news feed (events) | the hub | the hub's MongoDB |

Your server is the truth about your reserve. The hub is the truth about everything that is shared. The hub never
writes to your database: even a creature you catch is stored there by your server, after the hub has said yes.

## 3. The ping: what the hub is told

Every two minutes your server sends the hub a **ping**, `PUT /hub/v1/reserve` with your key:

```json
{
  "name": "Valley of Mists",
  "location": { "lat": 56.9, "lon": 14.8 },
  "creatures": [
    { "name": "Brann", "speciesId": "lindorm", "strength": 8, "mood": "restless", "ageDays": 12 }
  ],
  "weather": { "condition": "overcast", "temperatureC": 10, "windMs": 4 }
}
```

That is all the hub ever learns about your reserve. No usernames, no passwords, no habitats, no hunger values. Each
creature is brought up to date first, with the functions in `simulation/`, so the map shows how it is now. That
is only a calculation for the ping: nothing is written back to your database.

**The ping goes one way.** The hub keeps it and shows it on the map, next to your reserve, and counts a few numbers
from it for the leaderboard (section 5). It never changes your reserve or your creatures. The weather in the ping is
the one your server fetched from SMHI for its own hunger sums; the hub fetches no weather itself and only shows what
your server sends.

The hub keeps only the **latest** ping. A ping is not a log: if a creature is gone from your reserve, it is gone from
the next ping and from the map. The time of the ping is what keeps your reserve on the map:

| Last ping | On the map |
| --------- | ---------- |
| within 10 minutes | active |
| older than 10 minutes | greyed out, "went quiet" in the news |
| older than 14 days | removed, "left the hub" in the news |

A greyed out reserve comes back as soon as your server pings again. Stopping `npm run api` for a night is fine.

## 4. One server, one reserve

Your key belongs to your server, not to a user. Your server can have many users, each with a reserve of their own,
but the hub has one place on its map per key. So the server shows **one** reserve in the hub: the **first user's**,
the one with the lowest user id. In your own repository that is `owner`, the user the server seeds.

The other users of your server see the same hub page, but no reserve is marked "Your reserve", and the page says why.
Their reserves work as usual; they are just not on the shared map. This is a deliberate simplification: a real
service would give each user their own key, which needs an account at the hub per user.

**A known issue.** From the issue that adds catching, every user of your server can catch, spot and let out creatures,
not only the first. The hub sees only the key, so it counts all of it for the reserve on the map: the news says that
the first user's reserve caught the creature, while it lands in another user's reserve. Nothing breaks, and on a
server with one user, as yours, it never shows.

## 5. Your rules and the hub's rules

Your server and the hub each have rules, and it matters whose rules decide what.

**Your rules decide your reserve.** How fast hunger grows, what a habitat holds, which species can live together, how
strength grows with care: all that is your code, checked by the contract tests. You could change a rule and make
your own creatures never hungry. The contract tests would then fail, and your grade depends on them, but the hub would
not stop you: the map shows what your server tells it about your reserve.

**The hub's rules decide what is shared.** The hub checks every ping (the shape, the place within Sweden, at most 50
creatures, a strength from 0 to 100) and refuses what is wrong with `400` or `422`. And everything that more than one
reserve takes part in is decided by the hub alone:

- **The wilderness.** The hub keeps it alive by itself: it lets new creatures wander in, about 40 at a time and never
  more than 60, and each stays three to seven days before it wanders off.
- **Catching.** Two students may try to catch the same creature in the same second. The hub hands it to exactly one;
  the other gets `409 already_caught`. Your server checks _your_ rules first (a habitat with room and good neighbours),
  and only then asks the hub. The creature arrives with the strength and age the hub gives it.
- **Letting out.** At most five of your creatures can be in the wilderness at once (`422 release_limit`).
- **The rare creatures.** The Aurora Wolf, the Star Owl and the Prism Pike exist only in the hub. One of each appears
  now and then for a few hours, a day or two apart. They cannot be caught, only spotted, and a spotting is a trophy.
- **The news.** Every event in the shared world comes from the hub: a reserve joins or goes quiet, a creature
  wanders in or off, is let out or caught, a trophy is claimed.

So a change to your own rules only changes your own reserve. You cannot make a creature in the wilderness yours
without the hub saying so, and you cannot take another student's catch.

**The leaderboard** ranks every reserve in ten columns. Five columns are **verified**: what the hub has
seen or decided itself, which are when the reserve first pinged, its uptime over the last week, and what it has
caught, let out and spotted. The other five are **reported**: the number of creatures, their strength, the species,
the care and the oldest creature come from the pings, and are your server's word. The hub checks only that they are
in range, so the page marks them apart. Each reserve gets two places of its own, one by the mean of its verified
places and one by the mean of its reported places (care counts twice), and never one over all ten. The hub computes
the leaderboard at each call; your server keeps one answer for thirty seconds for all its users (issue `06-40`).

## 6. Connecting

The connection is two lines in `.env`, in the top folder of your repository:

```bash
HUB_URL=https://...
HUB_TOKEN=...
```

`HUB_URL` is the address of the course's hub, and `HUB_TOKEN` is your key: it says which reserve on the map is yours.
Both are handed out by the teacher. Keep the key out of git, as everything else in `.env`. Without the two lines your
server has no hub at all: `/info` does not list `hub`, and the hub page is a locked card. With them, `/info` lists
`hub`, the server pings, and the page opens.

Your server reads them at start (`server/src/config.js`). One without the other is an error, so that a typo does not
silently leave you unconnected.

## 7. When something goes wrong

| What you see | Why, and what to do |
| ------------ | ------------------- |
| The hub page is a locked card | `/info` does not list `hub`: the two lines are missing from `.env`, or the server was not restarted |
| `Ping to the hub failed` in the log | The hub did not answer, or refused the ping. The log says why. The server tries again in two minutes |
| `Ping to the hub failed` with `429` | At most one ping per thirty seconds per key; two quick restarts both pinged. The next ping gets through |
| `The hub cannot be reached right now` on the page | Your server got no answer from the hub (`503 hub_unavailable`). The page keeps what it had |
| Your reserve is not on the map | No ping has arrived yet (wait two minutes, or restart), or you are logged in as another user than the first |
| The page shows another reserve as yours | Two servers use the same key. Each key is for one server |

## 8. The calls

Your server uses these calls to the hub, all with `Authorization: Bearer <HUB_TOKEN>`. The browser reaches the read
calls through your server's routes of the same name under `/api`.

| Call to the hub | Used for | Through your server |
| --------------- | -------- | ------------------- |
| `PUT /hub/v1/reserve` | the ping | none, the server's own timer |
| `GET /hub/v1/atlas` | all reserves, and which one is yours | `GET /api/atlas` |
| `GET /hub/v1/leaderboard` | every reserve's numbers and places | `GET /api/leaderboard` |
| `GET /hub/v1/events?since=` | the news after a given event id | `GET /api/events` |
| `GET /hub/v1/wilderness` | the wild creatures and where they are | `GET /api/wilderness` |
| `POST /hub/v1/wilderness` | let a creature out | `POST /api/wilderness` |
| `POST /hub/v1/wilderness/{id}/catch` | catch one | `POST /api/wilderness/{id}/catch` |
| `POST /hub/v1/wilderness/{id}/spot` | spot a rare one | `POST /api/wilderness/{id}/spot` |

The whole hub contract is `server/contract/hub.yaml`. With `npm run dev` running, open <http://localhost:5173/docs>,
then pick **The hub** in the list at the top to read it as a page. "Try it out" does not work there: the calls need
your key, and they are meant to come from your server, not from the browser.

The last three, and `GET /api/trophies`, belong to the feature `wilderness` and come in a later issue. Until your
server lists `wilderness` in `/info`, the hub page shows the creatures but no buttons to catch or spot them.
