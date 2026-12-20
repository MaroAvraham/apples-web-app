FROM node:20-alpine

WORKDIR /usr/src/app

# Copy manifests first to leverage Docker layer caching
COPY package*.json ./
RUN npm install --omit=dev

# Copy application source
COPY server.js ./

# Run as non-root user for security
USER node

EXPOSE 3000

# Run node directly (PID 1) so SIGTERM triggers graceful shutdown
CMD ["node", "server.js"]
