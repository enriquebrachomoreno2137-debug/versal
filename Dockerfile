# Etapa 1: Compilación del Frontend (React 18 + Vite 5)
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund && node node_modules/esbuild/install.js || true
COPY . .
RUN npm run build

# Etapa 2: Servidor Dedicado de Producción (Express 5 + LibSQL/SQLite WAL)
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV DATA_DIR=/data

RUN mkdir -p /data && chown -R node:node /data /app

COPY --from=builder /app/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.js ./server.js
COPY --from=builder /app/database.js ./database.js

VOLUME ["/data"]
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/api/health || exit 1

CMD ["node", "server.js"]
