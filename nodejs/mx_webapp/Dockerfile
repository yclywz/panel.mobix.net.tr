# Build context: nodejs/ dizini (mx_client + mx_webapp birlikte kopyalanır)
#   docker build -f mx_webapp/Dockerfile -t mx-webapp nodejs/
FROM node:20-bookworm-slim

ENV NODE_ENV=production
# Puppeteer (dynamic mod) için sistem bağımlılıkları
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates fonts-liberation \
    libasound2 libatk-bridge2.0-0 libatk1.0-0 libc6 libcairo2 libcups2 \
    libdbus-1-3 libexpat1 libfontconfig1 libgbm1 libgcc-s1 libglib2.0-0 \
    libgtk-3-0 libnspr4 libnss3 libpango-1.0-0 libpangocairo-1.0-0 \
    libstdc++6 libu2f-udev libx11-6 libx11-xcb1 libxcb1 libxcomposite1 \
    libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxrandr2 \
    libxrender1 libxss1 libxtst6 lsb-release wget xdg-utils \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY mx_webapp/package.json mx_webapp/package-lock.json* ./mx_webapp/
COPY mx_client/package.json ./mx_client/package.json
RUN cd mx_webapp && npm install --omit=dev --no-audit --no-fund
COPY mx_client ./mx_client
COPY mx_webapp/server.js mx_webapp/.env.example ./mx_webapp/

WORKDIR /app/mx_webapp
RUN mkdir -p /var/lib/mx-webapp/tmp && chown -R node:node /var/lib/mx-webapp /app
USER node

# mx_client çekirdeği require('express') vb. aradığında tek node_modules yeterli
ENV NODE_PATH=/app/mx_webapp/node_modules
ENV PORT=34562 BIND_HOST=0.0.0.0 DATA_DIR=/var/lib/mx-webapp
EXPOSE 34562
CMD ["node", "server.js"]
