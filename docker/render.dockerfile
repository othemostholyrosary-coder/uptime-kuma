ARG BASE_IMAGE=louislam/uptime-kuma:base3

############################################
# Build in Golang

# Check file: builder-go.dockerfile
############################################
FROM louislam/uptime-kuma:builder-go3 AS build_healthcheck

############################################
# Build in Node.js
############################################
FROM louislam/uptime-kuma:base3 AS build
USER node
WORKDIR /app

ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=1
COPY --chown=node:node .npmrc .npmrc
COPY --chown=node:node package.json package.json
COPY --chown=node:node package-lock.json package-lock.json
RUN npm ci --omit=dev
COPY . .
# Compile TypeScript for plain node (needs root: `COPY . .` is root-owned), then
# drop the .ts sources and the loader.
USER root
RUN npm run precompile-server && \
    find server src -name '*.ts' -delete && \
    rm -rf node_modules/tsx node_modules/esbuild node_modules/@esbuild
USER node
COPY --chown=node:node --from=build_healthcheck /app/extra/healthcheck /app/extra/healthcheck
RUN mkdir ./data

############################################
# ⭐ Main Image
############################################
FROM $BASE_IMAGE AS release
WORKDIR /app

LABEL org.opencontainers.image.source="https://github.com/louislam/uptime-kuma"

ENV UPTIME_KUMA_IS_CONTAINER=1
ENV NODE_ENV=production
# Signal only node, so it can stop embedded MariaDB in order
ENV DUMB_INIT_SETSID=0

# Copy app files from build layer
COPY --chown=node:node --from=build /app /app

EXPOSE 3001
HEALTHCHECK --interval=60s --timeout=30s --start-period=180s --retries=5 CMD extra/healthcheck
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["node", "server/server.js"]

# Render uses this Dockerfile to build the application runtime only. The upstream
# docker/dockerfile ends with an artifact-publishing stage that is not needed here.
