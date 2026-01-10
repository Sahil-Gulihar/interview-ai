import express from 'express';
import cors from 'cors';
import { toNodeHandler } from 'better-auth/node';
import { env } from './env.js';
import { auth } from './lib/auth.js';
import jobsRouter from './routes/jobs.js';
import interviewsRouter from './routes/interviews.js';
import evaluationsRouter from './routes/evaluations.js';
import realtimeRouter from './routes/realtime.js';
import uploadRouter from './routes/upload.js';
import recordingsRouter from './routes/recordings.js';

const app = express();

app.use(cors({
  origin: env.FRONTEND_URL,
  credentials: true,
}));

app.all('/api/auth/*', toNodeHandler(auth));

app.use(express.json());

app.use('/api/jobs', jobsRouter);
app.use('/api/interviews', interviewsRouter);
app.use('/api/evaluations', evaluationsRouter);
app.use('/api/realtime', realtimeRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/recordings', recordingsRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(env.PORT, () => {
  console.log(`Server running on port ${env.PORT}`);
});
