FROM node:26-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@12.2.1
COPY pnpm-lock.yaml package.json ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM alpine:3.25 AS runtime
# apk's nodejs-current instead of node:26-alpine (~170MB base with npm,
# corepack, yarn): this app needs exactly one node binary at runtime.
# ~26 pins the major: engines requires >=26, and nodejs-current would
# track node 27 once it ships. apk lags official node point releases.
RUN apk add --no-cache "nodejs-current~26"
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ARG APP_VERSION
ENV APP_VERSION=$APP_VERSION
COPY --from=build /app/dist dist/
COPY --from=build /app/server/index.mjs server/index.mjs
EXPOSE 3002
HEALTHCHECK --interval=2s --timeout=3s --start-period=5s --retries=10 CMD wget --spider -q http://127.0.0.1:3002/api/health || exit 1
CMD ["node", "server/index.mjs"]
