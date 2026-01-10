import { Router, type Router as RouterType } from 'express';
import { eq } from 'drizzle-orm';
import { db, interviews, jobs } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { createRealtimeSession } from '../lib/openai.js';

const router: RouterType = Router();

router.post('/session', requireAuth, async (req, res) => {
  try {
    const { interviewId } = req.body;

    if (!interviewId) {
      res.status(400).json({ success: false, error: 'Interview ID is required' });
      return;
    }

    const [interview] = await db
      .select()
      .from(interviews)
      .where(eq(interviews.id, interviewId))
      .limit(1);

    if (!interview) {
      res.status(404).json({ success: false, error: 'Interview not found' });
      return;
    }

    if (interview.userId !== req.user!.id) {
      res.status(403).json({ success: false, error: 'Forbidden' });
      return;
    }

    const [job] = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, interview.jobId))
      .limit(1);

    if (!job) {
      res.status(404).json({ success: false, error: 'Job not found' });
      return;
    }

    await db
      .update(interviews)
      .set({
        status: 'in_progress',
        startedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(interviews.id, interviewId));

    const session = await createRealtimeSession(job.interviewPrompt, job.description);

    res.json({
      success: true,
      data: {
        clientSecret: session.client_secret,
        sessionConfig: {
          model: session.model,
          voice: session.voice,
        },
      },
    });
  } catch (error) {
    console.error('Failed to create realtime session:', error);
    res.status(500).json({ success: false, error: 'Failed to create realtime session' });
  }
});

export default router;
