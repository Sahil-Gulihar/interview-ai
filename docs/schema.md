# Database Schema

## Overview

The application uses PostgreSQL with Drizzle ORM. All tables use UUID primary keys.

## Tables

### users

Stores user account information.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | uuid | PK, default random | User identifier |
| email | text | unique, not null | User email address |
| name | text | not null | Display name |
| email_verified | timestamp | nullable | Email verification timestamp |
| image | text | nullable | Profile image URL |
| role | user_role | not null, default 'user' | User role (user/admin) |
| created_at | timestamp | not null, default now | Creation timestamp |
| updated_at | timestamp | not null, default now | Last update timestamp |

### sessions

Manages user sessions for authentication (Better Auth).

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | uuid | PK, default random | Session identifier |
| user_id | uuid | FK -> users, not null | User reference |
| token | text | unique, not null | Session token |
| expires_at | timestamp | not null | Expiration time |
| ip_address | text | nullable | Client IP address |
| user_agent | text | nullable | Client user agent |
| created_at | timestamp | not null, default now | Creation timestamp |
| updated_at | timestamp | not null, default now | Last update timestamp |

### accounts

OAuth provider accounts (Better Auth).

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | uuid | PK, default random | Account identifier |
| user_id | uuid | FK -> users, not null | User reference |
| account_id | text | not null | Provider account ID |
| provider_id | text | not null | OAuth provider ID |
| access_token | text | nullable | OAuth access token |
| refresh_token | text | nullable | OAuth refresh token |
| password | text | nullable | Hashed password (email auth) |
| created_at | timestamp | not null, default now | Creation timestamp |
| updated_at | timestamp | not null, default now | Last update timestamp |

### verifications

Email/phone verifications (Better Auth).

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | uuid | PK, default random | Verification identifier |
| identifier | text | not null | Email or phone |
| value | text | not null | Verification code |
| expires_at | timestamp | not null | Expiration time |
| created_at | timestamp | not null, default now | Creation timestamp |
| updated_at | timestamp | not null, default now | Last update timestamp |

### jobs

Job descriptions that interviews are based on.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | uuid | PK, default random | Job identifier |
| user_id | uuid | FK -> users, not null | Owner reference |
| title | text | not null | Job title |
| description | text | not null | Full job description |
| interview_prompt | text | not null | AI interviewer instructions |
| created_at | timestamp | not null, default now | Creation timestamp |
| updated_at | timestamp | not null, default now | Last update timestamp |

### interviews

Interview sessions.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | uuid | PK, default random | Interview identifier |
| job_id | uuid | FK -> jobs, not null | Job reference |
| user_id | uuid | FK -> users, not null | Interviewee reference |
| status | interview_status | not null, default 'pending' | Current status |
| video_url | text | nullable | S3 video URL |
| transcript | jsonb | default [] | Conversation transcript |
| started_at | timestamp | nullable | Interview start time |
| completed_at | timestamp | nullable | Interview end time |
| created_at | timestamp | not null, default now | Creation timestamp |
| updated_at | timestamp | not null, default now | Last update timestamp |

### evaluations

Post-interview AI evaluations.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | uuid | PK, default random | Evaluation identifier |
| interview_id | uuid | FK -> interviews, unique, not null | Interview reference |
| question_evaluations | jsonb | not null | Per-question feedback |
| overall_summary | text | not null | Summary of performance |
| scores | jsonb | not null | Numeric scores |
| created_at | timestamp | not null, default now | Creation timestamp |

## Enums

### user_role

- `user` - Regular user
- `admin` - Administrator

### interview_status

- `pending` - Created but not started
- `in_progress` - Interview is active
- `completed` - Interview finished, awaiting evaluation
- `evaluated` - Evaluation complete

## JSON Structures

### transcript (interviews.transcript)

```typescript
Array<{
  role: 'assistant' | 'user';
  content: string;
  timestamp: number;
}>
```

### question_evaluations (evaluations.question_evaluations)

```typescript
Array<{
  questionIndex: number;
  question: string;
  answer: string;
  score: number;
  feedback: string;
}>
```

### scores (evaluations.scores)

```typescript
{
  communication: number;
  technicalDepth: number;
  clarity: number;
  overall: number;
}
```

## Indexes

- `evaluations_interview_id_idx` - Unique index on evaluations.interview_id

## Relationships

```
users
  ├── sessions (1:many)
  ├── accounts (1:many)
  ├── jobs (1:many)
  └── interviews (1:many)

jobs
  └── interviews (1:many)

interviews
  └── evaluations (1:1)
```
