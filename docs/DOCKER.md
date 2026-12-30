# Docker

Reference for Docker in this course: what the words mean, the commands you need, and what to do when it goes wrong.
You use Docker from issue 01-10, where MongoDB runs in a container, and build an image of your own server in 10-05.
Almost every command goes through Compose; that has a page of its own, [DOCKER_COMPOSE.md](DOCKER_COMPOSE.md).

## The words

- An **image** is a packed file system with a program and everything it needs, built once from a `Dockerfile`.
  `mongo:7` is an image from Docker Hub; `reserve-server` is the one you build of your server.
- A **container** is an image running. It has its own file system and its own network, so it cannot see your files
  or ports unless you give it them. Many containers can run from one image.
- A **volume** is storage that lives outside the container. A container can be removed and a new one made, and the
  data in the volume is still there. MongoDB keeps its database in the volume `mongo-data`.
- A **port mapping** (`127.0.0.1:27017:27017`) makes a port inside the container reachable on your computer: host
  address and port first, the container's port last. With `127.0.0.1` in front, only your own computer reaches it.

## Useful commands

```bash
docker ps                      # running containers, with their names and ports
docker ps -a                   # also the stopped ones
docker images                  # the images on your computer
docker volume ls               # the volumes, where the data is
docker logs -f <container>     # follow a container's log (Ctrl-C stops following, not the container)
docker exec -it <container> sh # a shell inside a running container
docker stop <container>        # stop it; docker rm removes it
docker system df               # how much disk images, containers and volumes take
```

The names come from Compose: `<project>-<service>-1`, such as `cryptid-reserve-mongo-1`. You seldom need them, since
`docker compose ... logs`/`exec` take the service name instead (see [DOCKER_COMPOSE.md](DOCKER_COMPOSE.md)).

## Your server's image (10-05)

`server/Dockerfile` describes the image; its comments explain it line by line. It is built from the **repo root**,
since the workspaces share one lockfile there:

```bash
docker build -f server/Dockerfile -t reserve-server .   # in the repo root
```

You seldom build by hand: `docker compose -f compose.prod.yaml up -d --build` builds it and starts it with MongoDB.

- **Layers and the cache.** Each instruction makes a layer, and Docker reuses a layer while nothing it depends on has
  changed. That is why the package files are copied before the code: a change in `server/src` rebuilds only the last
  layers, not `npm ci`.
- **`.dockerignore`** keeps `node_modules`, `.git` and `.env` out of what the build sees, so no secret ends up in the
  image.
- **A running container keeps its image.** After a change to the code, build again and start a new container (`up -d
--build` does both); a container started earlier still runs the old code.

## Troubleshooting

- **`docker: command not found`, or `docker compose` is not a command.** Docker or its Compose plugin is missing. See
  issue 01-10; `docker compose version` must print a version.
- **`permission denied ... /var/run/docker.sock`** (Linux). Your user is not in the group `docker`:
  `sudo usermod -aG docker $USER`, then log out and in again (on a server: leave the ssh session and log in again).
- **`port is already allocated`.** Something else has the port, often a container from another project or one you
  started earlier. `docker ps` shows which; stop it, or change the port in `.env` (`MONGO_PORT`, `API_PORT`).
- **The container stops at once.** Its last words are in the log: `docker logs <container>`, or
  `docker compose -f compose.prod.yaml logs server`. For your server it is most often a missing `JWT_SECRET`.
- **The change does not show.** The container runs the image it started from: `up -d --build`.
- **The disk is full.** Old images and build cache add up: `docker system df`, then `docker image prune` and
  `docker builder prune`. Leave `docker volume prune` alone unless you know which data goes with it.

## Further reading

- [Docker overview](https://docs.docker.com/get-started/docker-overview/)
- [Dockerfile reference](https://docs.docker.com/reference/dockerfile/)
- [Docker CLI reference](https://docs.docker.com/reference/cli/docker/)
