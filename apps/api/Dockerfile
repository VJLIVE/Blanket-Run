# Blanket Run API container image.
# The build context is apps/api (see .github/workflows/deploy-production.yml).
#   docker build -f apps/api/Dockerfile -t blanket-run-api apps/api
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
RUN apk add --no-cache ca-certificates curl \
  && curl --fail --silent --show-error --location --proto '=https' --tlsv1.2 \
    https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem \
    --output ./prisma/rds-global-bundle.pem \
  && test -s ./prisma/rds-global-bundle.pem
RUN npm ci
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl dumb-init
COPY package*.json ./
COPY prisma ./prisma
COPY --from=build /app/prisma/rds-global-bundle.pem ./prisma/rds-global-bundle.pem
RUN npm ci --omit=dev && npx prisma generate && npm cache clean --force
COPY --from=build /app/dist ./dist
EXPOSE 4000
USER node
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/main.js"]
