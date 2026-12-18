# syntax=docker/dockerfile:1.7

# One Node version for the image build and for CI.
ARG NODE_VERSION=24

# --------------------------------------------------------------------- build
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app

COPY package.json package-lock.json .npmrc ./

# `npm_token` is required: `@denipetrov/spirit-link` is a private GitHub package.
# The token is handed to npm through the environment of this one command and
# ends up in no layer.
#   docker build --secret id=npm_token,env=NPM_TOKEN .
#
# `extra_ca` is optional, and only for building behind something that re-signs
# HTTPS (a corporate proxy, or an antivirus that scans TLS). Without its root
# certificate npm rejects every download. CI does not need it.
#
# `npm run docker:build` passes both.
RUN --mount=type=secret,id=npm_token,required=true \
    --mount=type=secret,id=extra_ca \
    --mount=type=cache,target=/root/.npm \
    if [ -s /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi; \
    env "NPM_CONFIG_//npm.pkg.github.com/:_authToken=$(cat /run/secrets/npm_token)" \
    npm ci

COPY . .
RUN npm run build

# ------------------------------------------------------------------- runtime
# The Node server Nitro builds (`.output/`): self-contained, so no node_modules and no
# npm in this stage. It renders every page (SSR) and serves the static files, already
# compressed. Runs as the image's `node` user (uid 1000) on 8080, so the pod can drop
# every capability and keep a read-only root filesystem: it writes nothing.
FROM node:${NODE_VERSION}-alpine AS runtime

ENV NODE_ENV=production \
    PORT=8080

WORKDIR /app
# Owned by root, readable by all: the server cannot change its own code.
COPY --from=build /app/.output ./.output

USER node
EXPOSE 8080

# Node is PID 1: the server handles SIGTERM itself (it stops taking connections and lets
# the open ones finish, up to SERVER_SHUTDOWN_TIMEOUT seconds, 5 by default).
CMD ["node", ".output/server/index.mjs"]

# Settings come from the environment at run time (Helm values and Secret): one image, any
# environment. The variables are listed in src/server/env.ts.
