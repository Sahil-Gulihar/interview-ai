import { Router, type Router as RouterType } from 'express';
import { eq } from 'drizzle-orm';
import { db, evaluations, interviews } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router: RouterType = Router();

router.get<{ interviewId: string }>('/:interviewId', requireAuth, async (req, res) => {
  try {
    const interviewId = req.params.interviewId;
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

    const [evaluation] = await db
      .select()
      .from(evaluations)
      .where(eq(evaluations.interviewId, interviewId))
      .limit(1);

    if (!evaluation) {
      res.status(404).json({ success: false, error: 'Evaluation not found' });
      return;
    }

    res.json({
      success: true,
      data: {
        evaluation,
        interview,
      },
    });
  } catch (error) {
    console.error('Failed to fetch evaluation:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch evaluation' });
  }
});

export default router;
