# SCHÄFER Spind-Konfigurator als Container. /daten sollte ein dauerhaftes Volume sein (Kopien der Anfragen, SCHÄFER-Codes).
# Einstellungen per -e, siehe .env.example.
FROM node:24-slim
WORKDIR /konfigurator
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
RUN mkdir /daten && chown node:node /daten
USER node
ENV NODE_ENV=production DATEN=/daten PORT=5200
VOLUME /daten
EXPOSE 5200
HEALTHCHECK CMD node -e "fetch('http://localhost:5200/api/status').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["node", "server/start.js"]
