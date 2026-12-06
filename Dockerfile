FROM node:25-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
COPY shared ./shared
RUN npm run build

FROM node:25-alpine
ARG VERSION=development
LABEL org.opencontainers.image.source="https://github.com/wranglatang/My-Family-Planner" \
      org.opencontainers.image.title="My Family" \
      org.opencontainers.image.description="A shared family hub for meals, plans, chores and notes" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version="${VERSION}"
ENV NODE_ENV=production PORT=3001 DATA_DIR=/data TZ=Europe/London SEED_DEMO=false
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir -p /data && chown node:node /data
COPY LICENSE ./LICENSE
COPY server ./server
COPY shared ./shared
COPY --from=build /app/dist ./dist
USER node
VOLUME /data
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://localhost:3001/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node", "server/index.js"]
