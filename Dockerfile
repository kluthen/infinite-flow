# syntax=docker/dockerfile:1
# Infinite Flow production container image.
#
# Build stage: install the locked dependency tree and run the real production build (strict
# typecheck + vite build, then the `.gz`/`.br` copies of scripts/precompress-assets.mjs, via
# `npm run build`; see package.json). Brotli module stage: build nginx's brotli static module for
# the runtime's exact nginx version. Runtime stage: serve the static `dist/` output with a non-root
# nginx on 8080, preferring the precompressed copies. No backend, no network calls, no
# persistence — this image only ever serves static files.

# ---- build stage -----------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app

# Copy only the manifest/lockfile first so `npm ci` is cached across source-only changes.
COPY package.json package-lock.json ./
RUN npm ci

# `npm run build` runs `npm run typecheck` first (`vue-tsc --build --force`), and tsconfig.json's
# project references (tsconfig.app.json, tsconfig.node.json, tsconfig.e2e.json) span not just src/
# but also tests/, scripts/, and every root-level *.config.ts -- so the real production build needs
# most of the repository, not just src/ and public/. .dockerignore trims what it can (docs/specs/
# ui_ux, node_modules, dist*, local tooling state) without breaking that typecheck graph.
COPY . .

RUN npm run build

# ---- brotli module stage -----------------------------------------------------
# nginx's own recipe for dynamic modules (github.com/nginx/docker-nginx, modules/Dockerfile.alpine,
# ENABLED_MODULES=brotli), cut down to the one module: pkg-oss at the tag of this exact nginx
# release builds the `nginx-module-brotli` package (google/ngx_brotli), installed here only to lift
# out `ngx_http_brotli_static_module.so`. A dynamic module is only binary-compatible with the nginx
# it was built against, so this stage and the runtime stage must stay on the same nginx version
# (bump both digests together). Only the static module ships: it serves the build's `.br` files and
# does not link libbrotli; the on-the-fly brotli filter module is not loaded.
FROM nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3 AS brotli-module

SHELL ["/bin/ash", "-exo", "pipefail", "-c"]

RUN apk add --no-cache linux-headers openssl-dev pcre2-dev zlib-dev openssl abuild musl-dev \
        libxslt libxml2-utils make gcc unzip git xz g++ coreutils curl \
    && printf "#!/bin/sh\\nSETFATTR=true /usr/bin/abuild -F \"\$@\"\\n" > /usr/local/bin/abuild \
    && chmod +x /usr/local/bin/abuild \
    && git clone --depth 1 -b "${NGINX_VERSION}-${PKG_RELEASE}" https://github.com/nginx/pkg-oss/ /pkg-oss \
    && cd /pkg-oss/alpine \
    && make abuild-module-brotli BASE_VERSION="$NGINX_VERSION" NGINX_VERSION="$NGINX_VERSION" \
    && apk add $(. ./abuild-module-brotli/APKBUILD; echo $makedepends;) \
    && make module-brotli BASE_VERSION="$NGINX_VERSION" NGINX_VERSION="$NGINX_VERSION" \
    && apk add --no-cache --allow-untrusted $(find ~/packages -type f -name "nginx-module-brotli-${NGINX_VERSION}*.apk" ! -name '*-dbg-*') \
    && test -f /usr/lib/nginx/modules/ngx_http_brotli_static_module.so

# ---- runtime stage ----------------------------------------------------------
FROM nginx/nginx-unprivileged:1.30.8-alpine@sha256:00dd7b9d89a7683b2681184cbaa9535aa98d93d3a138ddd9ad323a16f000e35c AS runtime

LABEL org.opencontainers.image.title="Infinite Flow" \
      org.opencontainers.image.description="Browser-only musical phrase workspace, served as a static PWA." \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.source="https://github.com/kluthen/infinite-flow" \
      org.opencontainers.image.base.name="nginx/nginx-unprivileged:1.30.8-alpine"

# The brotli static module, and the main nginx.conf that loads it (`load_module` is only valid in
# the main context, never in conf.d/): the base image's own nginx.conf plus that one line.
COPY --from=brotli-module /usr/lib/nginx/modules/ngx_http_brotli_static_module.so /usr/lib/nginx/modules/
COPY docker/nginx-main.conf /etc/nginx/nginx.conf
COPY docker/security-headers.conf /etc/nginx/security-headers.conf
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/manifest.webmanifest || exit 1

# The base image already runs as the unprivileged `nginx` user (uid 101); stated explicitly here
# for clarity since the runtime stage never needs root.
USER nginx
