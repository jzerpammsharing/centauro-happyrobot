# Vera + HappyRobot para Railway: compila la web y arranca el servidor de tokens (que la sirve).
# Railway inyecta PORT; las variables de HappyRobot se ponen en el servicio, nunca en la imagen.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json vite.config.ts ./
COPY web ./web
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server ./server
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8787
CMD ["node", "server/index.mjs"]
