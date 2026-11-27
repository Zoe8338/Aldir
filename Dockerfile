# Aldir — single-file on-prem deployment
# Build: docker build -t aldir .
# Run:   docker run -d -p 3001:3001 -v aldir-data:/app/data aldir
FROM node:22-alpine

WORKDIR /app
# some ALDI sites (e.g. .pl) send oversized response headers — default is 16 kB
ENV NODE_ENV=production \
    DATABASE_URL=file:/app/data/aldir.db \
    NODE_OPTIONS=--max-http-header-size=1048576

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build && npm cache clean --force

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh && addgroup -S aldir && adduser -S aldir -G aldir && mkdir -p /app/data && chown -R aldir:aldir /app
USER aldir

EXPOSE 3001
ENTRYPOINT ["docker-entrypoint.sh"]
