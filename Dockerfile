# Stage 1: Build Frontend SPA
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Lightweight NAS Production Runtime (Node 22 native node:sqlite, zero devDeps)
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV TZ=Asia/Taipei
ENV PORT=3000
ENV HOST=0.0.0.0

# 僅複製靜態產物、後端湖倉腳本與台美法定休市日曆 (Spec 0246)
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/src/data/market-holidays.json ./src/data/market-holidays.json
COPY --from=builder /app/package.json ./package.json

# 預設資料庫與獨立加密金鑰庫目錄（Spec 0251 T07：物理隔離且以非特權 node 進程執行）
RUN mkdir -p /app/.scratch/market-cache /app/.scratch/vault \
  && chown -R node:node /app/.scratch

VOLUME ["/app/.scratch/market-cache", "/app/.scratch/vault"]
EXPOSE 3000
STOPSIGNAL SIGTERM

USER node

HEALTHCHECK --interval=60s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1

CMD ["node", "scripts/nas-server.cjs"]
