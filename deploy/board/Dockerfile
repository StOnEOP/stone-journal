# syntax=docker/dockerfile:1
# Board image: the built frontend plus the compiled api/ handlers and board server.
# Build from the repo root: docker build -f deploy/board/Dockerfile -t ghcr.io/stoneop/stone-journal:main .

FROM node:24-slim AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Synced mode is the default build mode (PQ_PUBLIC_LOCAL unset).
RUN npx vite build && npx tsc -p deploy/board/tsconfig.json

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
# Layout the server expects: /app/api, /app/deploy/board/server.js, /app/dist, /app/vercel.json.
COPY --from=build /src/deploy/board/build/ ./
COPY --from=build /src/dist ./dist
COPY --from=build /src/vercel.json ./
# The compiled code is ESM; without this Node treats the .js files as CommonJS.
RUN printf '{"type":"module"}\n' > package.json
USER node
EXPOSE 3000
CMD ["node", "deploy/board/server.js"]
