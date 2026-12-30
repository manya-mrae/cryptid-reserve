# MongoDB

Reference for the database: how to look into it with `mongosh`, what your server stores, which databases the tests and
the mock use, and how to start over. MongoDB runs in Docker from issue 01-10 ([DOCKER_COMPOSE.md](DOCKER_COMPOSE.md));
your server uses it from 04-30. How the code talks to it is in [ARCHITECTURE_SERVER.md](ARCHITECTURE_SERVER.md),
"Data: MongoDB without a layer on top".

## Open the shell

The container has the MongoDB shell, `mongosh`. In the repo root:

```bash
docker compose exec mongo mongosh cryptid                              # your development database
docker compose exec mongo mongosh cryptid --quiet --eval 'db.users.find()'   # one command, no prompt
```

On your machine (10-10 and later) it is the production stack's MongoDB:

```bash
cd /srv/reserve
docker compose -f compose.prod.yaml exec mongo mongosh cryptid
```

`exit` or Ctrl-D leaves the shell. MongoDB Compass or the MongoDB extension for VS Code work too, against
`mongodb://127.0.0.1:27017` (your `MONGO_PORT`), on your computer only.

## What your server stores

One database, `cryptid` (the name at the end of `MONGODB_URI`), with one collection per kind of thing. Each document
has MongoDB's own `_id`, and the server's own integer `id`, which is what the API shows.

| Collection  | One per                    | Fields to know                                         |
| ----------- | -------------------------- | ------------------------------------------------------ |
| `users`     | user                       | `id`, `username` (unique), `passwordHash`              |
| `reserves`  | user                       | `userId`, `name`, `location`                           |
| `habitats`  | habitat, three per reserve | `id`, `reserveId` (the user's `id`), `type`, `name`    |
| `creatures` | creature                   | `id`, `reserveId`, `habitatId`, `speciesId`, `name`    |
| `counters`  | kind of id                 | `_id` such as `creatures`, `seq` the last id given out |
| `trophies`  | species spotted (10-20)    | `reserveId`, `speciesId`, `near`, `at`                 |

When your server starts on an empty database, it creates the user `owner` / `owner` with a reserve, so that there is
always someone to log in as. In production (`NODE_ENV=production`, as in `compose.prod.yaml`) it does not.

## Useful commands

In `mongosh`, with `cryptid` open:

```js
show collections
db.users.find()                                   // every user (find() shows 20; type `it` for more)
db.users.findOne({ username: 'owner' })
db.creatures.find({ reserveId: 1 })               // the creatures of user 1
db.creatures.countDocuments()
db.habitats.find({ reserveId: 1 }, { name: 1, type: 1, _id: 0 })   // only some fields
db.reserves.updateOne({ userId: 1 }, { $set: { name: 'Misty Valley' } })
db.creatures.deleteOne({ id: 7 })
db.users.getIndexes()
db.counters.find()
```

Types matter: `{ reserveId: 1 }` and `{ reserveId: '1' }` are different queries, and a number from the URL is a string
until your code turns it into a number.

## The other databases

The same MongoDB holds more databases than yours, so that nothing else touches your data. `show dbs` lists them.

| Database                    | Used by                                                               |
| --------------------------- | --------------------------------------------------------------------- |
| `cryptid`                   | your server (`npm run api`)                                           |
| `cryptid_test`              | your server with `TEST_MODE=1`: a new copy of `cryptid` at each start |
| `cryptid_mock`              | the mock server (`npm run mock`)                                      |
| `cryptid_unit_tests...`     | the server's unit tests                                               |
| `cryptid_contract_tests...` | the contract tests ([TESTING.md](TESTING.md))                         |

All but `cryptid` are thrown away and rebuilt by what uses them; you can drop them whenever you like.

## Start over

```js
db.creatures.deleteMany({}) // in mongosh: empty one collection
db.dropDatabase() // drop the database you have open; owner comes back at the server's next start
```

```bash
docker compose down -v          # in the repo root: remove the volume, every database with it
npm run db
```

Never do either on your machine after 10-15: the database there is your users'. Moving data between two MongoDBs
(`mongodump`/`mongorestore`) is shown in 10-15.

## Troubleshooting

- **`Cannot reach the database` in the server's log, or tests stop at `before`.** MongoDB is not running, or not on the
  port in `MONGODB_URI`: `npm run db`, then `docker compose ps`. The server tries again for a while before it gives up.
- **`E11000 duplicate key error`.** The unique index on `users.username`: that name is taken. That is the index
  doing its job, and your server turns it into `409`.
- **The data you see in `mongosh` is not what the client shows.** Check which database you opened (`db` prints its
  name), and which one your server uses: in `TEST_MODE`, and as the mock, it uses another one.
- **`mongosh: not found`.** Run it inside the container (`docker compose exec mongo mongosh`), not on your computer.

## Further reading

- [mongosh: CRUD operations](https://www.mongodb.com/docs/mongodb-shell/crud/)
- [Query and projection operators](https://www.mongodb.com/docs/manual/reference/operator/query/)
- [The Node.js driver](https://www.mongodb.com/docs/drivers/node/current/)
