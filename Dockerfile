FROM node:24-bookworm-slim AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.15.1 --activate
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages ./packages
COPY apps ./apps
RUN pnpm install
RUN pnpm build

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
ENV OMNI_STUDIO_HOST=0.0.0.0
ENV OMNI_STUDIO_PORT=8799
ENV OMNI_STUDIO_DATA_DIR=/app/data
COPY --from=builder /app /app
VOLUME ["/app/data"]
EXPOSE 8799
CMD ["node", "apps/server/dist/cli.js"]
