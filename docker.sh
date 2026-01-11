#!/bin/bash

# Docker management script for Interview AI

case "$1" in
  start)
    echo "🚀 Starting all services..."
    docker-compose up -d
    echo "⏳ Waiting for services to be ready..."
    sleep 5
    
    # Check if S3 bucket exists, create if not
    if ! docker exec interview-ai-localstack awslocal s3 ls | grep -q "interview-recordings"; then
      echo "📦 Creating S3 bucket..."
      docker exec interview-ai-localstack awslocal s3 mb s3://interview-recordings
    fi
    
    echo "✅ All services are ready!"
    docker-compose ps
    ;;
    
  stop)
    echo "🛑 Stopping all services..."
    docker-compose down
    ;;
    
  restart)
    echo "🔄 Restarting all services..."
    docker-compose restart
    ;;
    
  reset)
    echo "⚠️  Resetting all services and data..."
    read -p "This will delete all data. Are you sure? (y/N) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
      docker-compose down -v
      docker-compose up -d
      sleep 5
      docker exec interview-ai-localstack awslocal s3 mb s3://interview-recordings
      echo "✅ Reset complete!"
    fi
    ;;
    
  status)
    echo "📊 Service status:"
    docker-compose ps
    ;;
    
  logs)
    if [ -z "$2" ]; then
      docker-compose logs -f
    else
      docker-compose logs -f "$2"
    fi
    ;;
    
  db)
    echo "🗄️  Connecting to PostgreSQL..."
    docker exec -it interview-ai-postgres psql -U postgres -d interview_ai
    ;;
    
  redis)
    echo "💾 Connecting to Redis..."
    docker exec -it interview-ai-redis redis-cli
    ;;
    
  s3)
    echo "☁️  S3 Buckets:"
    docker exec interview-ai-localstack awslocal s3 ls
    if [ ! -z "$2" ]; then
      echo ""
      echo "📁 Files in s3://$2:"
      docker exec interview-ai-localstack awslocal s3 ls "s3://$2"
    fi
    ;;
    
  *)
    echo "Interview AI - Docker Management"
    echo ""
    echo "Usage: ./docker.sh [command]"
    echo ""
    echo "Commands:"
    echo "  start     - Start all services"
    echo "  stop      - Stop all services"
    echo "  restart   - Restart all services"
    echo "  reset     - Reset all services and delete data"
    echo "  status    - Show service status"
    echo "  logs      - Show logs (optionally specify service: postgres, redis, localstack)"
    echo "  db        - Connect to PostgreSQL"
    echo "  redis     - Connect to Redis CLI"
    echo "  s3        - List S3 buckets (optionally specify bucket name)"
    echo ""
    ;;
esac
