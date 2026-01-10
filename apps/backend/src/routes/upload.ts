import { Router, type Router as RouterType } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getPresignedUploadUrl } from '../lib/s3.js';
import { randomUUID } from 'crypto';

const router: RouterType = Router();

router.post('/presign', requireAuth, async (req, res) => {
  try {
    const { contentType, interviewId } = req.body;

    if (!contentType || !interviewId) {
      res.status(400).json({ success: false, error: 'Content type and interview ID are required' });
      return;
    }

    const extension = contentType === 'video/webm' ? 'webm' : 'mp4';
    const key = `interviews/${req.user!.id}/${interviewId}/${randomUUID()}.${extension}`;

    const result = await getPresignedUploadUrl(key, contentType);

    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Failed to generate presigned URL:', error);
    res.status(500).json({ success: false, error: 'Failed to generate upload URL' });
  }
});

export default router;
