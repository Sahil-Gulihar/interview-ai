# Interview AI

Mock AI interview platform with real-time AI interaction, background evaluation, and media recording.

## Quick Start

```bash
# Install dependencies
pnpm install

# Set up environment variables
cp apps/backend/.env.example apps/backend/.env
cp apps/web/.env.example apps/web/.env.local

# Run database migrations
pnpm db:generate
pnpm db:migrate

# Start development
pnpm dev
```

See [docs/README.md](./docs/README.md) for full setup instructions.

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
- Storage: AWS S3
- Email: Resend
