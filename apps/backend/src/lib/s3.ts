import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../env.js';

export const s3 = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
  ...(env.AWS_ENDPOINT && {
    endpoint: env.AWS_ENDPOINT,
    forcePathStyle: true,
  }),
});

export async function getPresignedUploadUrl(key: string, contentType: string) {
  const command = new PutObjectCommand({
    Bucket: env.AWS_S3_BUCKET,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 3600 });
  
  // For LocalStack, use the correct path-style URL format
  const fileUrl = env.AWS_ENDPOINT 
    ? `${env.AWS_ENDPOINT}/${env.AWS_S3_BUCKET}/${key}`
    : `https://${env.AWS_S3_BUCKET}.s3.${env.AWS_REGION}.amazonaws.com/${key}`;

  console.log('Generated upload URL:', uploadUrl);
  console.log('Generated file URL:', fileUrl);

  return { uploadUrl, fileUrl, key };
}
