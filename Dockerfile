# syntax=docker/dockerfile:1

# ─────────────────────────────────────────────────────────
# made — production image
#
# Debian slim rather than Alpine on purpose. `argon2` and `sharp` are native
# modules; both publish prebuilt binaries for glibc, and on musl at least one
# of them falls back to compiling from source. On a 2-core VPS that turns a
# two-minute build into a very long one, for an image roughly 40 MB smaller.
# ─────────────────────────────────────────────────────────

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
# pnpm is pinned by the `packageManager` field in package.json; corepack reads
# it and installs that exact version, so the image cannot drift from the lockfile.
RUN corepack enable

# Prisma's schema engine probes `openssl` to decide which build of itself to
# load. Without the binary it cannot tell, warns loudly twice per CLI call and
# defaults to openssl-1.1.x on an image that ships libssl3. Migrations happen
# to survive that guess — which is worse than failing, because a red warning
# that is not a problem teaches you to skim red warnings.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app


# ─── Dependencies ────────────────────────────────────────
# Only the files that decide the dependency tree are copied here, so this layer
# is reused across every change that touches application code. The schema and
# its config come along because `postinstall` runs `prisma generate`, which
# fails without them.
FROM base AS deps
# pnpm-workspace.yaml carries the `allowBuilds` decisions — which dependencies
# may run install scripts. pnpm refuses to guess: leave the file out and the
# install fails with ERR_PNPM_IGNORED_BUILDS rather than quietly shipping a
# native module that was never compiled. `argon2` is the one that needs it.
# .npmrc holds `engine-strict`, and both belong here so the install inside the
# image resolves exactly as it does on a developer machine.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc prisma.config.ts ./
COPY prisma ./prisma
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile


# ─── Build ───────────────────────────────────────────────
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Regenerated after the full source is in place: the client is written to
# src/generated/, which .dockerignore keeps out of the build context.
RUN pnpm exec prisma generate

# Prisma constructs its adapter the moment `src/lib/prisma.ts` is imported, and
# Next imports every route while collecting the build manifest. Nothing
# connects at build time — this value only has to parse as a connection string.
# A real one here would couple `docker build` to a running database.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build


# ─── Runtime ─────────────────────────────────────────────
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
# The standalone server binds 127.0.0.1 by default, which inside a container
# means "unreachable from anywhere else" — including from the Docker network.
ENV HOSTNAME=0.0.0.0
# Outside the project tree on purpose: public/ is rebuilt on every deploy.
ENV UPLOAD_DIR=/data/uploads

# uid 1000 (`node`) already exists in this image. A process running as root
# inside a container is still root on the host if it ever escapes the sandbox;
# a container is a namespace, not a security boundary you should lean on.
RUN mkdir -p /data/uploads && chown -R node:node /data

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

USER node
EXPOSE 3000
CMD ["node", "server.js"]
