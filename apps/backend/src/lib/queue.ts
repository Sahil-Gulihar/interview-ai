import { Queue } from 'bullmq';
import { env } from '../env.js';

export const evaluationQueue = new Queue('evaluation', {
  connection: {
    url: env.REDIS_URL,
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
  },
});

export interface EvaluationJobData {
  interviewId: string;
  userId: string;
  userEmail: string;
}

export async function addEvaluationJob(data: EvaluationJobData) {
  return evaluationQueue.add('evaluate-interview', data, {
    removeOnComplete: 100,
    removeOnFail: 50,
  });
}
