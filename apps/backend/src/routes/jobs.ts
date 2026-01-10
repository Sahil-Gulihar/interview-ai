import { Router, type Router as RouterType } from 'express';
import { eq, desc } from 'drizzle-orm';
import { db, jobs } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router: RouterType = Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const userJobs = await db
      .select()
      .from(jobs)
      .where(eq(jobs.userId, req.user!.id))
      .orderBy(desc(jobs.createdAt));

    res.json({ success: true, data: userJobs });
  } catch (error) {
    console.error('Failed to fetch jobs:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch jobs' });
  }
});

router.get<{ id: string }>('/:id', requireAuth, async (req, res) => {
  try {
    const jobId = req.params.id;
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

    res.json({ success: true, data: job });
  } catch (error) {
    console.error('Failed to fetch job:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch job' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const { title, description, interviewPrompt } = req.body;

    if (!title || !description || !interviewPrompt) {
      res.status(400).json({ success: false, error: 'Missing required fields' });
      return;
    }

    const [job] = await db
      .insert(jobs)
      .values({
        userId: req.user!.id,
        title,
        description,
        interviewPrompt,
      })
      .returning();

    res.status(201).json({ success: true, data: job });
  } catch (error) {
    console.error('Failed to create job:', error);
    res.status(500).json({ success: false, error: 'Failed to create job' });
  }
});

router.delete<{ id: string }>('/:id', requireAuth, async (req, res) => {
  try {
    const jobId = req.params.id;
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

    await db.delete(jobs).where(eq(jobs.id, jobId));

    res.json({ success: true });
  } catch (error) {
    console.error('Failed to delete job:', error);
    res.status(500).json({ success: false, error: 'Failed to delete job' });
  }
});

export default router;
