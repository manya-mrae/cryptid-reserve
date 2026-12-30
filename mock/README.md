# The mock server

A complete, working version of the server, with demo data (the reserve _Valley of Mists_, habitats and creatures)
and the API documentation at <http://localhost:3000/docs>. You use it in weeks 1–3 so that the client has something
to talk to. From week 4 you write your own server in `server/`; the mock stays as the answer key for how the API
should behave.

- Start it with `npm run mock` (needs `npm run db` first). Log in as `owner` / `owner`.
- It keeps its data in its own database (`cryptid_mock`), so it never mixes with your server's data.
- You do not need to read or change the code in this folder. You may read it, but the issues give you what you need.
- Options in `.env`: `MOCK_DELAY` (slow answers, ms), `MOCK_FAIL` (share of requests that fail, 0–1) and
  `MOCK_WEATHER` (`clear`, `rain` ...).
