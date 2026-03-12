# Production Dockerfile for React frontend
ARG NODE_VERSION=18-alpine
ARG VITE_DEPLOYMENT_MODE=saas
ARG VITE_API_URL=http://localhost:3001/api
ARG VITE_ADMIN_EMAIL=admin@yourcompany.com

# Build stage
FROM node:${NODE_VERSION} AS builder

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache python3 make g++

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --prefer-offline --no-audit

# Copy source code
COPY . .

# Set build-time environment variables
ENV VITE_DEPLOYMENT_MODE=${VITE_DEPLOYMENT_MODE}
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_ADMIN_EMAIL=${VITE_ADMIN_EMAIL}

# Create .env file for Vite to read during build
RUN echo "VITE_DEPLOYMENT_MODE=${VITE_DEPLOYMENT_MODE}" > .env && \
    echo "VITE_API_URL=${VITE_API_URL}" >> .env && \
    echo "VITE_ADMIN_EMAIL=${VITE_ADMIN_EMAIL}" >> .env

# Build the application
RUN npm run build

# Production stage
FROM node:${NODE_VERSION} AS production

WORKDIR /app

# Install curl for health checks
RUN apk add --no-cache curl

# Copy package files
COPY package*.json ./

# Install only production dependencies
RUN npm ci --only=production --prefer-offline --no-audit && \
    npm cache clean --force

# Copy built application from builder stage
COPY --from=builder /app/dist ./dist

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:3000 || exit 1

# Start the application with a simple HTTP server
CMD ["npx", "serve", "-s", "dist", "-l", "3000"] 