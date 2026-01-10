import { Worker, Job } from 'bullmq';
import { eq } from 'drizzle-orm';
import { env } from '../env.js';
import { db, interviews, jobs, evaluations } from '../db/index.js';
import { evaluateInterview } from '../lib/openai.js';
import { sendEvaluationReadyEmail } from '../lib/email.js';
import type { EvaluationJobData } from '../lib/queue.js';

async function processEvaluation(job: Job<EvaluationJobData>) {
  const { interviewId, userEmail } = job.data;

  console.log(`Processing evaluation for interview ${interviewId}`);

  const [existingEval] = await db
    .select()
    .from(evaluations)
    .where(eq(evaluations.interviewId, interviewId))
    .limit(1);

  if (existingEval) {
    console.log(`Evaluation already exists for interview ${interviewId}, skipping`);
    return;
  }

  const [interview] = await db
    .select()
    .from(interviews)
    .where(eq(interviews.id, interviewId))
    .limit(1);

  if (!interview) {
    throw new Error(`Interview ${interviewId} not found`);
  }

  if (!interview.transcript || interview.transcript.length === 0) {
    throw new Error(`Interview ${interviewId} has no transcript`);
  }

  const [interviewJob] = await db
    .select()
    .from(jobs)
    .where(eq(jobs.id, interview.jobId))
    .limit(1);

  if (!interviewJob) {
    throw new Error(`Job for interview ${interviewId} not found`);
  }

  const evaluation = await evaluateInterview(
    interview.transcript,
    interviewJob.description
  );

  await db.insert(evaluations).values({
    interviewId,
    questionEvaluations: evaluation.questionEvaluations,
    overallSummary: evaluation.overallSummary,
    scores: evaluation.scores,
  });

  await db
    .update(interviews)
    .set({
      status: 'evaluated',
      updatedAt: new Date().toISOString(),
    })
    .where(eq(interviews.id, interviewId));

  try {
    await sendEvaluationReadyEmail(userEmail, interviewId);
    console.log(`Evaluation email sent to ${userEmail}`);
  } catch (emailError) {
    console.error('Failed to send evaluation email:', emailError);
  }

  console.log(`Evaluation completed for interview ${interviewId}`);
}

export function startEvaluationWorker() {
  const worker = new Worker('evaluation', processEvaluation, {
    connection: {
      url: env.REDIS_URL,
    },
    concurrency: 2,
  });

  worker.on('completed', (job) => {
    console.log(`Job ${job.id} completed`);
  });

  worker.on('failed', (job, error) => {
    console.error(`Job ${job?.id} failed:`, error);
  });

  console.log('Evaluation worker started');

  return worker;
}
