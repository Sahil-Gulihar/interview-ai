#!/bin/bash

echo "Initializing LocalStack S3..."

# Wait for LocalStack to be ready
until aws --endpoint-url=http://localhost:4566 s3 ls > /dev/null 2>&1; do
  echo "Waiting for LocalStack..."
  sleep 1
done

# Create S3 bucket
aws --endpoint-url=http://localhost:4566 s3 mb s3://interview-recordings 2>/dev/null || echo "Bucket already exists"

# Set CORS configuration for the bucket
aws --endpoint-url=http://localhost:4566 s3api put-bucket-cors \
  --bucket interview-recordings \
  --cors-configuration '{
    "CORSRules": [
      {
        "AllowedOrigins": ["*"],
        "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
        "AllowedHeaders": ["*"],
        "ExposeHeaders": ["ETag"],
        "MaxAgeSeconds": 3000
      }
    ]
  }'

# Make the bucket publicly accessible (for presigned URLs to work)
aws --endpoint-url=http://localhost:4566 s3api put-bucket-acl \
  --bucket interview-recordings \
  --acl public-read

echo "S3 bucket 'interview-recordings' created and configured successfully!"
