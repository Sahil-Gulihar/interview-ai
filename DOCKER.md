# Docker Setup Guide

This guide explains how to run PostgreSQL, Redis, and LocalStack (AWS S3) using Docker for local development.

## Prerequisites

- Docker Desktop installed and running
- Docker Compose installed (comes with Docker Desktop)

## Quick Start

1. **Start all services:**
   ```bash
   docker-compose up -d
   ```

2. **Check service status:**
   ```bash
   docker-compose ps
   ```

3. **View logs:**
   ```bash
   docker-compose logs -f
   ```

4. **Stop all services:**
   ```bash
   docker-compose down
   ```

5. **Stop and remove volumes (clean slate):**
   ```bash
   docker-compose down -v
   ```

## Services

### PostgreSQL
- **Port:** 5432
- **Database:** interview_ai
- **User:** postgres
- **Password:** postgres
- **Connection URL:** `postgresql://postgres:postgres@localhost:5432/interview_ai`

### Redis
- **Port:** 6379
- **Connection URL:** `redis://localhost:6379`

### LocalStack (AWS S3)
- **Port:** 4566
- **Endpoint:** `http://localhost:4566`
- **S3 Bucket:** interview-recordings
- **Access Key:** test
- **Secret Key:** test
- **Region:** us-east-1

## Environment Variables

Make sure your `.env.local` file in `apps/backend/` contains:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/interview_ai
REDIS_URL=redis://localhost:6379

AWS_ACCESS_KEY_ID=test
AWS_SECRET_ACCESS_KEY=test
AWS_REGION=us-east-1
AWS_S3_BUCKET=interview-recordings
AWS_ENDPOINT=http://localhost:4566
```

## Useful Commands

### Database

```bash
# Connect to PostgreSQL
docker exec -it interview-ai-postgres psql -U postgres -d interview_ai

# Run database migrations
cd apps/backend
pnpm db:push  # or your migration command
```

### Redis

```bash
# Connect to Redis CLI
docker exec -it interview-ai-redis redis-cli

# Test Redis connection
docker exec -it interview-ai-redis redis-cli ping
```

### LocalStack (S3)

```bash
# List S3 buckets
docker exec -it interview-ai-localstack awslocal s3 ls

# List files in bucket
docker exec -it interview-ai-localstack awslocal s3 ls s3://interview-recordings

# Create bucket manually (if needed)
docker exec -it interview-ai-localstack awslocal s3 mb s3://interview-recordings
```

## Testing S3 Upload

You can test S3 upload using AWS CLI:

```bash
# Configure AWS CLI for LocalStack
export AWS_ACCESS_KEY_ID=test
export AWS_SECRET_ACCESS_KEY=test
export AWS_DEFAULT_REGION=us-east-1

# Upload a test file
aws --endpoint-url=http://localhost:4566 s3 cp testfile.txt s3://interview-recordings/

# List files
aws --endpoint-url=http://localhost:4566 s3 ls s3://interview-recordings/
```

## Troubleshooting

### Services won't start
```bash
# Check if ports are already in use
lsof -i :5432  # PostgreSQL
lsof -i :6379  # Redis
lsof -i :4566  # LocalStack

# Stop conflicting services
brew services stop postgresql  # if using Homebrew PostgreSQL
brew services stop redis       # if using Homebrew Redis
```

### Data persistence
Data is persisted in Docker volumes. To reset everything:
```bash
docker-compose down -v
docker-compose up -d
```

### LocalStack S3 bucket not created
If the bucket doesn't exist, create it manually:
```bash
docker exec -it interview-ai-localstack awslocal s3 mb s3://interview-recordings
```

## Production Notes

For production deployment:
1. Remove `AWS_ENDPOINT` from environment variables
2. Use real AWS credentials
3. Use managed database services (RDS, ElastiCache)
4. Use real AWS S3
