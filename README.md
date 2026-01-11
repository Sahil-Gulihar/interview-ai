# Interview AI

Mock AI interview platform with real-time AI interaction, background evaluation, and media recording.

## Quick Start

```bash
# Install dependencies
pnpm install

# Start Docker services (PostgreSQL, Redis, LocalStack)
./docker.sh start
# OR manually: docker-compose up -d

# Set up environment variables
cp apps/backend/.env.example apps/backend/.env.local
cp apps/web/.env.example apps/web/.env.local

# Run database migrations
pnpm db:generate
pnpm db:migrate

# Start development (frontend + backend)
pnpm dev

# Start background worker (required for evaluations, in a separate terminal)
pnpm --filter @interview-ai/backend worker
```

See [docs/README.md](./docs/README.md) for full setup instructions.
See [DOCKER.md](./DOCKER.md) for Docker setup and management.

## Structure

- `apps/backend` - Express API server
- `apps/web` - Next.js frontend
- `packages/shared` - Shared TypeScript types
- `docs/` - Documentation

## Tech Stack

- Backend: Express, PostgreSQL, Drizzle, Redis, BullMQ
- Frontend: Next.js 15, Tailwind CSS
- Auth: Better Auth
- AI: OpenAI Realtime API (WebRTC)
- Storage: AWS S3 (LocalStack for local dev)
- Email: Resend
