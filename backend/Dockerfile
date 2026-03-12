# Production Dockerfile for NestJS backend
# Optimized for faster builds
ARG NODE_VERSION=20-alpine

# Build stage
FROM node:${NODE_VERSION} AS builder

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    curl

# Copy package files first for better layer caching
COPY package*.json ./

# Install dependencies with cache mount for faster installs
RUN --mount=type=cache,target=/root/.npm \
    npm ci --prefer-offline --no-audit --production=false

# Copy source code
COPY . .

# Build the application with increased memory allocation
# Use SWC for faster TypeScript compilation
RUN NODE_OPTIONS="--max-old-space-size=4096" npm run build

# Remove dev dependencies and clean npm cache
RUN npm prune --production && npm cache clean --force

# Production stage
FROM node:${NODE_VERSION} AS production

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001

WORKDIR /app

# Install only production dependencies and curl for health checks
RUN apk add --no-cache curl dumb-init

# Copy package files
COPY package*.json ./

# Install only production dependencies with cache mount
RUN --mount=type=cache,target=/root/.npm \
    npm ci --only=production --prefer-offline --no-audit

# Copy built application from builder stage
COPY --from=builder --chown=nestjs:nodejs /app/dist ./dist

# Copy source code for migrations (needed for TypeORM CLI)
COPY --from=builder --chown=nestjs:nodejs /app/src ./src

# Copy package.json for npm scripts
COPY --from=builder --chown=nestjs:nodejs /app/package.json ./

# Copy any necessary runtime files
COPY --chown=nestjs:nodejs notifysuite-fb-admin.json ./

# Create logs directory with proper ownership
RUN mkdir -p logs && \
    chown -R nestjs:nodejs logs && \
    chmod -R 755 logs

# Switch to non-root user
USER nestjs

# Expose port
EXPOSE 3000

# Add health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:3000/api/health/liveness || exit 1

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start the application
CMD ["npm", "run", "start:prod"]