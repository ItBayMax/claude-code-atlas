# =============================================================================
# Claude Code Visualizer - Multi-stage Dockerfile
# =============================================================================
# Stage 1: Build frontend with Node.js
# Stage 2: Production runtime with Node.js API + Nginx
# =============================================================================

# -----------------------------------------------------------------------------
# Stage 1: Frontend Builder
# -----------------------------------------------------------------------------
FROM node:22-alpine AS frontend-builder

WORKDIR /app

# Copy package files first for better caching
COPY package*.json ./

# Install dependencies
RUN npm set registry=https://registry.npmmirror.com
RUN npm install

# Copy frontend source and build
COPY . ./
RUN npm run build


# -----------------------------------------------------------------------------
# Stage 2: Production Runtime
# -----------------------------------------------------------------------------
FROM node:22-alpine AS runtime

LABEL maintainer="Claude Code Visualizer"
LABEL description="Source code visualization tool for Claude Code"

# Environment variables
ENV NODE_ENV=production \
    TZ=Asia/Shanghai \
    PORT=3001

WORKDIR /app

# Create required directories
RUN mkdir -p /app/logs /run

# Install nginx and supervisor
RUN apk add --no-cache \
    nginx \
    supervisor \
    curl

# Copy API server
COPY --from=frontend-builder /app/server ./server/
WORKDIR /app/server
RUN npm install --omit=dev

WORKDIR /app
# Copy frontend build from builder stage
COPY --from=frontend-builder /app/dist ./frontend/dist/

# Copy nginx and supervisor configuration
COPY docker/nginx.conf /etc/nginx/nginx.conf
COPY docker/supervisord.conf /etc/supervisor/conf.d/supervisord.conf

# Expose port
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost/health || exit 1

# Start supervisor (manages nginx + nodejs)
CMD ["supervisord", "-c", "/etc/supervisor/conf.d/supervisord.conf"]


# =============================================================================
# Build Command:
#   docker build -t claude-code-visualizer:latest .
#
# Run Command:
#   docker run -d -p 8080:80 \
#     -v $(pwd)/data:/app/data \
#     -v $(pwd)/config:/app/config \
#     -v /path/to/claude-code/src:/app/src:ro \
#     -v /path/to/claude-code/doc:/app/doc:ro \
#     --name claude-code-visualizer \
#     claude-code-visualizer:latest
# =============================================================================
