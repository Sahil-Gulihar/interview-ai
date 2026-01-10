import '../env.js';
import { startEvaluationWorker } from './evaluation.js';

console.log('Starting workers...');

const evaluationWorker = startEvaluationWorker();

process.on('SIGTERM', async () => {
  console.log('Shutting down workers...');
  await evaluationWorker.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('Shutting down workers...');
  await evaluationWorker.close();
  process.exit(0);
});
