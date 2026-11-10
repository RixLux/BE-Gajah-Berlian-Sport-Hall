# ==========================================
# Multi-Stage Production Dockerfile
# Service: Gajah Berlian Sport Hall Backend
# ==========================================

# -----------------
# 1. Build Stage
# -----------------
FROM node:20-alpine AS builder

WORKDIR /usr/src/app

# Install build prerequisites
RUN apk add --no-cache python3 make g++

# Install dependencies
COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci

# Generate Prisma Client
RUN npx prisma generate

# Copy source and build
COPY tsconfig*.json nest-cli.json ./
COPY src ./src

RUN npm run build

# Prune non-production dependencies
RUN npm prune --production

# -----------------
# 2. Runtime Stage
# -----------------
FROM node:20-alpine AS runner

WORKDIR /usr/src/app

ENV NODE_ENV=production
ENV PORT=3000

# Install dumb-init or curl for healthchecks
RUN apk add --no-cache dumb-init curl

# Copy runtime files from build stage
COPY --chown=node:node --from=builder /usr/src/app/package*.json ./
COPY --chown=node:node --from=builder /usr/src/app/node_modules ./node_modules
COPY --chown=node:node --from=builder /usr/src/app/dist ./dist
COPY --chown=node:node --from=builder /usr/src/app/prisma ./prisma

# Non-root user
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3000/api/v1/health || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/main"]
