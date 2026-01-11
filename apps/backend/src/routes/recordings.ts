import { Router } from 'express';
import { ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { s3 } from '../lib/s3.js';
import { env } from '../env.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const command = new ListObjectsV2Command({
      Bucket: env.AWS_S3_BUCKET,
      Prefix: `interviews/${req.user!.id}/`, // List recordings for the current user
    });

    const response = await s3.send(command);
    
    const recordings = await Promise.all(
      (response.Contents || []).map(async (item) => {
        // Generate a presigned URL for viewing the recording
        const getCommand = new GetObjectCommand({
          Bucket: env.AWS_S3_BUCKET,
          Key: item.Key,
        });
        
        const url = await getSignedUrl(s3, getCommand, { expiresIn: 3600 });
        
        return {
          key: item.Key,
          url,
          size: item.Size || 0,
          lastModified: item.LastModified?.toISOString() || new Date().toISOString(),
          fileName: item.Key?.split('/').pop() || item.Key,
        };
      })
    );

    res.json({ recordings });
  } catch (error) {
    console.error('Error listing recordings:', error);
    res.status(500).json({ error: 'Failed to fetch recordings' });
  }
});

export default router;
