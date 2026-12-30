# Reference server (teacher only, never shipped)

The complete server that fulfils `teacher/contract/`. The mock is this same code started with extras; the student's
starter server is this code scaled down. Built together with `teacher/contract-tests/`.

```sh
cd teacher/reference/server
docker compose up -d              # MongoDB 7 on 127.0.0.1:27017
npm install
npm run dev                       # development, pretty logs
npm run start:test                # TEST_MODE=1 (test hooks open, clock frozen, works on a copy: <db>_test)
npm run test:contract             # starts a TEST_MODE server on :3077, runs the contract tests, stops it
npm run mock                      # the mock on :3000 (MOCK_MODE=1): demo seed, real time plus offset, API docs on /docs, the contract on /api/openapi.json|yaml, /api/__coverage
npm run docs                      # dist/api-docs.html: the API docs as one file (Swagger UI + contract), no server needed
npm test                         # unit tests: SMHI mapping and the weather service against a test double
# Live SMHI instead of the fixed weather: WEATHER_SOURCE=smhi (never in TEST_MODE)
```

Configuration is read from `.env` (see `.env.example`): `API_PORT`, `MONGODB_URI`, `JWT_SECRET`, `LOG_LEVEL`,
`TEST_MODE`, `NODE_ENV`.

## Status

| Part | Content                                                                                                  | State                                                   |
| ---- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 1-2  | skeleton, test hooks, `/health`, `/info`, auth, reserve, habitats, species, `relocate`, `habitat-rename` | done, tests `[04-10]`..`[04-70]`                        |
| 3    | creatures, feed, rename, release, move, hunger simulation (fixed weather), demo seed                     | done, tests `[05-10]`..`[05-60]`                        |
| 4    | `GET /weather`, SMHI client, 10-minute cache per location, 503 and last known weather in the simulation  | done, tests `[06-10]` and `npm test` (SMHI test double) |
| 5    | the mock: `npm run mock` (demo data, real time, `/docs`, `MOCK_WEATHER`, `MOCK_DELAY`, `MOCK_FAIL`)      | done, tested by hand and `npm test`                     |

`GET /info` lists only the features that are complete (`src/index.js`, `FEATURES`).
