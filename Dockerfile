# syntax=docker/dockerfile:1
# Multi-stage:
#   - dev:    node + pnpm, runs the vite dev server on 5173 (hot reload)
#   - build:  builds the static site (used by the caddy stage)
#   - caddy:  final production image (auto TLS), what the GHCR workflow ships
#
#   docker compose up --build     → dev server on http://localhost:5173
#   docker compose -f docker-compose.yml up --build
#   production image is built by .github/workflows/docker.yml, or locally:
#     docker build --target caddy -t forcenovas.dev .

FROM node:24-alpine AS dev
WORKDIR /app
ENV CI=true
RUN apk add --no-cache git
RUN corepack enable && corepack prepare pnpm@10.12.4 --activate
COPY . .
RUN git submodule update --init vendor/dreamland vendor/metro-dreamland \
	&& pnpm install --frozen-lockfile \
	&& pnpm run install:dreamland
EXPOSE 5173
# vite is configured with server.host: true, so this binds 0.0.0.0 inside
# the container and answers on the published port
CMD ["pnpm", "dev"]

FROM node:24-alpine AS build
WORKDIR /app
# never ask questions in a non-interactive build (pnpm purge confirms etc.)
ENV CI=true
# git is not in the alpine base image; needed to fetch the submodules
RUN apk add --no-cache git
# pnpm via corepack, pinned to the version in package.json
RUN corepack enable && corepack prepare pnpm@10.12.4 --activate
# the whole repo (node_modules excluded via .dockerignore; the .git
# directory is needed both for the commit hash at build time and for
# fetching the git submodules below)
COPY . .
# the submodules (vendor/dreamland, vendor/metro-dreamland) are not
# guaranteed to be checked out in the clone: fetch them here
RUN git submodule update --init vendor/dreamland vendor/metro-dreamland \
	&& pnpm install --frozen-lockfile \
	&& pnpm run install:dreamland \
	&& pnpm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist/static /usr/share/caddy
EXPOSE 80 443 443/udp
