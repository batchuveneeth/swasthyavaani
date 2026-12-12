# Stage 1: build the static app and the symptom-AI server bundle
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm run build:server

# Stage 2a: symptom-AI server (ai-server/). Holds the Gemini / Anthropic key from the environment at
# run time, never baked in. Reached only through nginx (/ai/) on the compose network; not published.
FROM node:24-alpine AS ai
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787
COPY --from=build /app/dist-server ./dist-server
USER node
EXPOSE 8787
CMD ["node", "dist-server/server.js"]

# Stage 2b (default): serve with nginx on port 3000 (no secrets, no env vars needed).
# /api/ → FastAPI backend (server/), /ai/ → symptom-AI server.
FROM nginx:stable-alpine AS web
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 3000
