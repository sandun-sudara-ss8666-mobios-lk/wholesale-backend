FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig*.json nest-cli.json ./
COPY src ./src
COPY assets ./assets
COPY database ./database
RUN npm run build && test -f dist/src/main.js && test -f dist/src/vendor/default-shop.json && npm prune --omit=dev --ignore-scripts

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production NODE_PATH=/app/dist
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/assets ./assets
RUN mkdir -p assets uploads/csv logs && ln -s /app/assets dist/assets && chown -R node:node assets uploads logs
USER node
CMD ["node", "dist/src/main.js"]
