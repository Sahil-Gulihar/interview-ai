# Interview AI Platform

A mock AI interview platform with real-time AI interaction, background evaluation, and media recording.

## Tech Stack

**Backend**
- Node.js + TypeScript
- Express.js
- PostgreSQL + Drizzle ORM
- Redis + BullMQ
- Better Auth

**Frontend**
- Next.js 15 (App Router)
- TypeScript
- Tailwind CSS

**External Services**
- OpenAI Realtime API (WebRTC)
- AWS S3 (video storage)
- Resend (email)

## Prerequisites

- Node.js 20+
- pnpm 9+
- PostgreSQL 15+
- Redis 7+
- OpenAI API key with Realtime API access
- AWS account with S3 bucket
- Resend account

## Quick Start

1. **Clone and install dependencies**

```bash
cd interview-ai
pnpm install
```

2. **Set up PostgreSQL**

Create a database:

```sql
CREATE DATABASE interview_ai;
```

3. **Set up Redis**

Make sure Redis is running locally or have a Redis URL ready.

4. **Configure environment variables**

Backend:
```bash
cp apps/backend/.env.example apps/backend/.env
# Edit apps/backend/.env with your values
```

Frontend:
```bash
cp apps/web/.env.example apps/web/.env.local
# Edit apps/web/.env.local if needed
```

5. **Run database migrations**

```bash
pnpm db:generate
pnpm db:migrate
```

6. **Start development servers**

In separate terminals:

```bash
# Terminal 1: Backend API
pnpm dev:backend

# Terminal 2: Background workers
cd apps/backend && pnpm worker

# Terminal 3: Frontend
pnpm dev:web
```

The app will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:4000

## Environment Variables

### Backend (apps/backend/.env)

| Variable | Description |
|----------|-------------|
| NODE_ENV | Environment (development/production) |
| PORT | API server port |
| DATABASE_URL | PostgreSQL connection string |
| REDIS_URL | Redis connection string |
| OPENAI_API_KEY | OpenAI API key |
| AWS_ACCESS_KEY_ID | AWS access key |
| AWS_SECRET_ACCESS_KEY | AWS secret key |
| AWS_REGION | AWS region |
| AWS_S3_BUCKET | S3 bucket name |
| RESEND_API_KEY | Resend API key |
| BETTER_AUTH_SECRET | Auth secret (32+ chars) |
| FRONTEND_URL | Frontend URL for CORS |

### Frontend (apps/web/.env.local)

| Variable | Description |
|----------|-------------|
| NEXT_PUBLIC_API_URL | Backend API URL |

## Project Structure

```
interview-ai/
├── apps/
│   ├── backend/           # Express API server
│   │   ├── src/
│   │   │   ├── db/        # Drizzle schema and migrations
│   │   │   ├── lib/       # Shared utilities
│   │   │   ├── middleware/# Express middleware
│   │   │   ├── routes/    # API routes
│   │   │   └── workers/   # BullMQ workers
│   │   └── drizzle.config.ts
│   │
│   └── web/               # Next.js frontend
│       └── src/
│           ├── app/       # App router pages
│           └── lib/       # Client utilities
│
├── packages/
│   └── shared/            # Shared TypeScript types
│
└── docs/                  # Documentation
```

## Features

### Authentication
- Email/password signup and login
- Session-based authentication
- Protected routes

### Job Management
- Create jobs with title, description, and interview prompt
- List and delete jobs

### Interview Flow
1. User starts interview from a job
2. WebRTC connection established with OpenAI Realtime API
3. AI asks exactly 5 questions
4. Video/audio recorded via MediaRecorder
5. Live feedback signals displayed after each response
6. On completion, video uploaded to S3 and transcript saved
7. Background worker evaluates interview using GPT-4o-mini
8. User notified via email when evaluation ready

### Evaluation
- Per-question scoring and feedback
- Overall summary and scores
- Video playback
- Full transcript

## API Endpoints

### Auth
- `POST /api/auth/signup` - Create account
- `POST /api/auth/signin/email` - Sign in
- `POST /api/auth/signout` - Sign out
- `GET /api/auth/session` - Get current session

### Jobs
- `GET /api/jobs` - List jobs
- `POST /api/jobs` - Create job
- `GET /api/jobs/:id` - Get job
- `DELETE /api/jobs/:id` - Delete job

### Interviews
- `GET /api/interviews` - List interviews
- `POST /api/interviews` - Start interview
- `GET /api/interviews/:id` - Get interview
- `PATCH /api/interviews/:id` - Update interview
- `POST /api/interviews/:id/complete` - Complete interview

### Realtime
- `POST /api/realtime/session` - Get WebRTC session token

### Upload
- `POST /api/upload/presign` - Get presigned S3 URL

### Evaluations
- `GET /api/evaluations/:interviewId` - Get evaluation

## Development

### Database Commands

```bash
# Generate migrations from schema changes
pnpm db:generate

# Run migrations
pnpm db:migrate

# Open Drizzle Studio
pnpm db:studio
```

### Running Workers

Workers must run separately from the API server:

```bash
cd apps/backend
pnpm worker
```

## Deployment

### Backend

1. Build: `pnpm --filter @interview-ai/backend build`
2. Start API: `node apps/backend/dist/index.js`
3. Start workers: `node apps/backend/dist/workers/index.js`

### Frontend

1. Build: `pnpm --filter @interview-ai/web build`
2. Start: `pnpm --filter @interview-ai/web start`

Or deploy to Vercel.

## AWS S3 Setup

1. Create an S3 bucket
2. Configure CORS:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedOrigins": ["http://localhost:3000", "https://yourdomain.com"],
    "ExposeHeaders": []
  }
]
```

3. Create IAM user with S3 access
4. Add credentials to environment

## Notes

- The OpenAI Realtime API requires a separate API key with realtime access
- Video recording uses WebM format (browser native)
- Evaluation emails require a verified Resend domain for production
