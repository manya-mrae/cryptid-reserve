# The server as an image for production (issue 10-05). Read it line by line: each instruction makes a layer,
# and Docker reuses a layer as long as nothing it depends on has changed.
#
# Built from the repo root, not from server/, since the workspaces share one lockfile at the root
# (compose.prod.yaml in the root does the same):
#   docker build -f server/Dockerfile -t reserve-server .

# A small Linux (Alpine) with Node 24 already installed.
FROM node:24-alpine

# All paths below are inside the image, starting from /app.
WORKDIR /app

# Express and our config.js behave as in production: no dev-only defaults.
ENV NODE_ENV=production

# The package files first. They change seldom, so the slow npm ci below is CACHED as long as they are the same.
# npm ci checks the lockfile against every workspace's package.json, so all three are needed, even though only
# the server is installed.
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
COPY mock/package.json mock/

# Only the server's packages, without the devDependencies (no eslint, prettier, test tools in production).
RUN npm ci --omit=dev -w server && npm cache clean --force

# Then the code, which changes all the time: only these layers are built again after a change.
# The server needs nothing else: no tests, no client, no .env (.dockerignore keeps that out anyway).
COPY server/src server/src
COPY server/contract server/contract

WORKDIR /app/server

# Run as the image's unprivileged user node: a bug in the server cannot change the image as root.
USER node

# The port the server listens on inside the container (documentation; compose.prod.yaml in the root publishes it).
EXPOSE 3000

# What runs when the container starts: no --watch and no npm in between, so that signals reach node directly.
CMD ["node", "src/index.js"]
