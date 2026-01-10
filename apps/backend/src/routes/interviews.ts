import { Router, type Router as RouterType } from 'express';
import { eq, desc } from 'drizzle-orm';
import { db, interviews, jobs } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { addEvaluationJob } from '../lib/queue.js';

const router: RouterType = Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const userInterviews = await db
      .select({
        id: interviews.id,
        jobId: interviews.jobId,
        status: interviews.status,
        startedAt: interviews.startedAt,
        completedAt: interviews.completedAt,
        createdAt: interviews.createdAt,
        jobTitle: jobs.title,
      })
      .from(interviews)
      .innerJoin(jobs, eq(interviews.jobId, jobs.id))
      .where(eq(interviews.userId, req.user!.id))
      .orderBy(desc(interviews.createdAt));

    res.json({ success: true, data: userInterviews });
  } catch (error) {
    console.error('Failed to fetch interviews:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch interviews' });
  }
});

router.get<{ id: string }>('/:id', requireAuth, async (req, res) => {
  try {
    const interviewId = req.params.id;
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

    res.json({ success: true, data: interview });
  } catch (error) {
    console.error('Failed to fetch interview:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch interview' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const { jobId } = req.body;

    if (!jobId) {
      res.status(400).json({ success: false, error: 'Job ID is required' });
      return;
    }

    const [job] = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);

    if (!job) {
      res.status(404).json({ success: false, error: 'Job not found' });
      return;
    }

    if (job.userId !== req.user!.id) {
      res.status(403).json({ success: false, error: 'Forbidden' });
      return;
    }

    const [interview] = await db
      .insert(interviews)
      .values({
        jobId,
        userId: req.user!.id,
        status: 'pending',
      })
      .returning();

    res.status(201).json({ success: true, data: interview });
  } catch (error) {
    console.error('Failed to create interview:', error);
    res.status(500).json({ success: false, error: 'Failed to create interview' });
  }
});

router.patch<{ id: string }>('/:id', requireAuth, async (req, res) => {
  try {
    const interviewId = req.params.id;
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

    const updates: Partial<typeof interviews.$inferInsert> = {};
    const { status, videoUrl, transcript, startedAt, completedAt } = req.body;

    if (status) updates.status = status;
    if (videoUrl) updates.videoUrl = videoUrl;
    if (transcript) updates.transcript = transcript;
    if (startedAt) updates.startedAt = startedAt;
    if (completedAt) updates.completedAt = completedAt;
    updates.updatedAt = new Date().toISOString();

    const [updated] = await db
      .update(interviews)
      .set(updates)
      .where(eq(interviews.id, interviewId))
      .returning();

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Failed to update interview:', error);
    res.status(500).json({ success: false, error: 'Failed to update interview' });
  }
});

router.post<{ id: string }>('/:id/complete', requireAuth, async (req, res) => {
  try {
    const interviewId = req.params.id;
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

    const { transcript, videoUrl } = req.body;

    const [updated] = await db
      .update(interviews)
      .set({
        status: 'completed',
        transcript: transcript || interview.transcript,
        videoUrl: videoUrl || interview.videoUrl,
        completedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(interviews.id, interviewId))
      .returning();

    await addEvaluationJob({
      interviewId: interview.id,
      userId: req.user!.id,
      userEmail: req.user!.email,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Failed to complete interview:', error);
    res.status(500).json({ success: false, error: 'Failed to complete interview' });
  }
});

export default router;
