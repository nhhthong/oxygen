FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @oxygen-pm/api...

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @oxygen-pm/api prisma:generate && \
    pnpm --filter @oxygen-pm/api build

# Local attachment storage; a new named volume copies this ownership.
RUN mkdir -p /data/uploads && chown node:node /data/uploads
ENV STORAGE_LOCAL_DIR=/data/uploads

USER node
ENV NODE_ENV=production
ENV PORT=3001
EXPOSE 3001

CMD ["sh", "-c", "pnpm --filter @oxygen-pm/api exec prisma db push --skip-generate && exec pnpm --filter @oxygen-pm/api exec tsx dist/main.js"]
