# 时代周三 · 自建部署镜像
# 适用于任何支持 Docker 的免费平台（ClawCloud / Koyeb / 自建 VPS）

FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build:deploy && npm prune --omit=dev

FROM node:22-bookworm-slim
WORKDIR /app

ENV NODE_ENV=production
ENV SERVER_HOST=0.0.0.0
ENV SERVER_PORT=3000

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/scripts/seed.mjs ./scripts/seed.mjs

RUN mkdir -p /app/uploads

EXPOSE 3000
CMD ["node", "dist/server/main.js"]
