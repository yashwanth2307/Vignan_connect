# Multi-stage production Dockerfile for V-Connect 2.0 NestJS Backend
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci --legacy-peer-deps

COPY . .
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# OpenSSL & CA certs for Neon PostgreSQL TLS and external APIs
RUN apk add --no-cache openssl ca-certificates

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma

RUN mkdir -p /app/uploads/materials /app/uploads/assignments /app/uploads/gallery /app/uploads/magazines

EXPOSE 4000
CMD ["node", "dist/main"]
