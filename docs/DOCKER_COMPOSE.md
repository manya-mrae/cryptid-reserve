# Docker Compose

Reference for Compose: one file describes the containers, their ports and volumes, and one command starts them all.
The repo has two such files, both in the repo root. The words (image, container, volume) are in [DOCKER.md](DOCKER.md).

| File                | Used from | What it starts                                                                   |
| ------------------- | --------- | -------------------------------------------------------------------------------- |
| `compose.yaml`      | 01-10     | MongoDB only, for development; your server runs on your computer (`npm run api`) |
| `compose.prod.yaml` | 10-05     | your server built as an image, and a MongoDB of its own: the production stack    |

## Development: `compose.yaml`

`npm run db` runs `docker compose up -d mongo`. Compose reads `compose.yaml` and `.env` in the folder you are in, so
run these in the repo root:

```bash
npm run db                       # start MongoDB in the background
docker compose ps                # is mongo running, and on which port?
docker compose logs -f mongo     # its log
docker compose exec mongo mongosh cryptid   # the MongoDB shell, see MONGODB.md
docker compose stop              # stop it, keep the container and the data
docker compose down              # remove the container and network, keep the data
docker compose down -v           # remove the data too: an empty database next time
```

The port on your computer is `MONGO_PORT` from `.env` (27017 if not set), on `127.0.0.1` only. The data is in a volume
named after the folder, `<folder>_mongo-data`; `docker volume ls` lists it.

## Production: `compose.prod.yaml` (10-05)

The same commands with `-f compose.prod.yaml`, on your computer to try it, and on your machine (10-10) for real:

```bash
docker compose -f compose.prod.yaml up -d --build   # build the server's image, start server and mongo
docker compose -f compose.prod.yaml ps
docker compose -f compose.prod.yaml logs -f server
docker compose -f compose.prod.yaml restart server
docker compose -f compose.prod.yaml down            # never -v on the machine: that is your users' data
```

Read the file's comments; in short:

- **`name: reserve-prod`.** Without a name of its own the stack would be named after the folder, like the development
  one, and the two would share one `mongo` container and one volume. Its volume is `reserve-prod_mongo-data`.
- **Names, not addresses.** Inside the stack the server reaches the database as `mongo` (`mongodb://mongo:27017/...`),
  not `127.0.0.1`, which inside a container is the container itself.
- **Ports.** The server is published on `127.0.0.1:${API_PORT}` only, so on the machine only Caddy reaches it; `mongo`
  has no port at all.
- **Secrets** come from `.env` (`env_file`), and `environment` overrides the values that must differ in production.
  `version.env`, written by the deploy job, gives `/api/health` the release tag.
- **`restart: unless-stopped`** starts the containers again after a crash or a reboot.

On your computer both stacks want `API_PORT`: stop the production stack (`down`) before you go back to `npm run api`.

## Troubleshooting

- **`port is already allocated` for 27017.** Another MongoDB has the port: another project's container, or a MongoDB
  installed on your computer. Stop it, or set another `MONGO_PORT` in `.env` and change the port in `MONGODB_URI`
  to match.
- **`EADDRINUSE` from `npm run api` on port 3000.** The production stack, or an old server, has the port:
  `docker compose -f compose.prod.yaml down`, or set another `API_PORT`.
- **A change to a compose file does not take effect.** `up -d` recreates a container only when its own settings
  changed; `down` and then `up -d` starts clean (and keeps the data).
- **The server in the stack cannot reach the database.** `MONGODB_URI` must use the name `mongo`, and
  `compose.prod.yaml` sets it; a `MONGODB_URI` with `127.0.0.1` in `environment` would point the server at its own
  container.
- **`docker-compose` (with a hyphen) not found.** That is the old tool. Every command here is `docker compose`, two
  words, the plugin that ships with Docker.
- **`no configuration file provided`.** You are not in the repo root (or, on the machine, not in `/srv/reserve`).

## Further reading

- [Compose CLI reference](https://docs.docker.com/reference/cli/docker/compose/)
- [Compose file reference](https://docs.docker.com/reference/compose-file/)
