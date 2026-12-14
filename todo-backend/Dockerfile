# syntax=docker/dockerfile:1

# Stage 1: production dependencies only
FROM --platform=$BUILDPLATFORM node:24.22.3-alpine AS todo-deps
WORKDIR /usr/app
RUN apk add --no-cache python3 make g++
COPY package*.json ./
RUN npm ci --omit=dev --prefer-offline --no-audit --no-fund

# Stage 2: compile TypeScript
FROM --platform=$BUILDPLATFORM node:24.22.3-alpine AS todo-backend-build
WORKDIR /usr/app
RUN apk add --no-cache python3 make g++
COPY package*.json ./
RUN npm ci --prefer-offline --no-audit --no-fund
COPY . .
RUN npm run build

# Stage 3: minimal production runtime
FROM node:24.22.3-alpine
WORKDIR /usr/app
ENV NODE_ENV=production
COPY --from=todo-backend-build /usr/app/build ./build
COPY --from=todo-deps /usr/app/node_modules ./node_modules
COPY package*.json ./
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:80/api/health >/dev/null || exit 1
CMD ["node", "build/index.js"]
