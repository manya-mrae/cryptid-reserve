# Deployment

Reference for your reserve in production: the parts on the machine, how a tag becomes a release, where to look when
something is wrong, and how to go back. The issues build it step by step: 10-05 (the image and the stack), 10-10 (the
machine, Caddy, the pipeline) and 10-15 (the real database, closed registration). This page is the map to come back to
afterwards; it does not replace their steps. The course site's
[Deployment](https://coursepress.lnu.se/courses/web-development/deployment/) page has the facts about the machine.

## What runs where

```mermaid
flowchart LR
  B["browser"] -->|"https://hostname"| C["Caddy :443 (on the machine)"]
  C -->|"/api/*"| S["server container, 127.0.0.1:3000"]
  C -->|"the rest"| F["client files in /srv/reserve/client"]
  S --> M[("mongo container, volume reserve-prod_mongo-data")]
  G["GitLab: tag v*"] -->|"ssh: rsync, compose up --build"| S
```

| Part            | Where                                              | Look at it with                 |
| --------------- | -------------------------------------------------- | ------------------------------- |
| The machine     | LNU's OpenStack, `ssh reserve` (eduVPN off campus) | `ss -ltn`, `df -h`, `free -h`   |
| Caddy           | a system service, `/etc/caddy/Caddyfile`           | `journalctl -u caddy`           |
| The certificate | LNU's Campus CA, fetched by Caddy                  | the lock, Caddy's log           |
| The code        | `/srv/reserve`, the repo without `.git`            | `cat /srv/reserve/version.env`  |
| The secrets     | `/srv/reserve/.env`, by hand, `chmod 600`          | never in a log or a job         |
| Server, MongoDB | the stack of `compose.prod.yaml`                   | `docker compose ... ps`, `logs` |
| The pipeline    | `.gitlab/ci/deploy.yml`: `test`, `deploy`          | **Build → Pipelines**           |

Only Caddy is reachable from outside. The server listens on `127.0.0.1` of the machine, and MongoDB has no port.

## A release

1. Push `main` as usual: only `quality` runs, and nothing changes on the machine.
2. Tag and push the tag: `git tag v10.0.4 && git push origin v10.0.4`.
3. The tag's pipeline runs `quality` and `test`; `deploy` runs only when both are green, and only if `DEPLOY_HOST` is
   set. It copies the repo to `/srv/reserve`, writes `version.env`, and runs `docker compose -f compose.prod.yaml up -d
--build` over ssh.
4. Check: `https://<hostname>/api/health` shows the new tag.

The variables, under **Settings → CI/CD → Variables**: `SSH_PRIVATE_KEY` (the deploy key, a key for nothing else) and
`DEPLOY_HOST` (your hostname), both **Protected**, which is why `v*` must be a protected tag. The `test` job checks the
required issues you have done, listed after `npm run progress --`; add each one as you do it.

## Everyday commands on the machine

```bash
ssh reserve
cd /srv/reserve
docker compose -f compose.prod.yaml ps               # both running? since when?
docker compose -f compose.prod.yaml logs -f server   # your server's log (pino, one JSON line per event)
docker compose -f compose.prod.yaml restart server   # after a change to .env
curl -s localhost:3000/api/health                    # the server itself, past Caddy
sudo systemctl reload caddy                           # after a change to the Caddyfile
journalctl -u caddy -f                                # Caddy's log
```

The database is in [MONGODB.md](MONGODB.md), the compose commands in [DOCKER_COMPOSE.md](DOCKER_COMPOSE.md).

## Going back

A release that turns out bad can be undone without new code: in GitLab, open the pipeline of the last good tag and run
its `deploy` job again. It copies that tag's files and rebuilds the stack, and `/api/health` shows the old tag. Then
fix the fault and release a new tag. The database is not rolled back: a release that changed data cannot be undone
this way, so copy the database first (`mongodump`, as in 10-15) before a release that changes what is stored.

## Troubleshooting

Start from what you see, and work inwards: the browser, Caddy, the server, the database.

- **The browser cannot reach the site at all.** Off campus, eduVPN must be on. On the machine, `systemctl status caddy`
  and `sudo ss -ltnp` must show caddy on 80 and 443.
- **A certificate warning.** The Campus CA is not trusted by browsers by default: on your own computer, import its root
  certificate (10-10). If Caddy has no certificate at all, `journalctl -u caddy` says why, most often a hostname that
  does not match the machine's.
- **`502 Bad Gateway` on `/api`.** Caddy works, but nothing answers behind it: the server container is down or
  restarting. `docker compose -f compose.prod.yaml ps`, then its `logs server`; the last lines say why (a missing
  `JWT_SECRET`, for example).
- **The page is blank, or a file is `404`.** A `root` in the Caddyfile points at the wrong folder: the Network tab says
  which request failed.
- **Logging in works, but you are logged out at once.** The cookie is `Secure` and needs https: check that you use
  `https://`, and that Caddy passes on `X-Forwarded-Proto` (it does by default).
- **`deploy` is red.** Its log says which line failed. The first time it is almost always the key (`Permission denied
(publickey)`: the public half is not in `~/.ssh/authorized_keys` on the machine) or a path.
- **`deploy` does not run.** The tag must start with `v` and a digit, `test` must be green, and `DEPLOY_HOST`
  must be set and reach protected tags.
- **`/api/health` shows an old tag.** The deploy did not finish, or the stack was not rebuilt: look at the job's log.
- **The disk is full.** Every release builds a new image: `docker image prune` removes the old ones.

## Further reading

- [Caddy: reverse proxy quick start](https://caddyserver.com/docs/quick-starts/reverse-proxy)
- [GitLab CI/CD variables](https://docs.gitlab.com/ci/variables/)
- [ca.camp.lnu.se](https://ca.camp.lnu.se/), LNU's Campus CA
