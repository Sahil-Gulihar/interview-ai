import { Request, Response, NextFunction } from 'express';
import { auth, Session } from '../lib/auth.js';

declare global {
  namespace Express {
    interface Request {
      session?: Session['session'];
      user?: Session['user'];
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const session = await auth.api.getSession({
    headers: req.headers as Record<string, string>,
  });

  if (!session) {
    res.status(401).json({ success: false, error: 'Unauthorized' });
    return;
  }

  req.session = session.session;
  req.user = session.user;
  next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const session = await auth.api.getSession({
    headers: req.headers as Record<string, string>,
  });

  if (!session) {
    res.status(401).json({ success: false, error: 'Unauthorized' });
    return;
  }

  if ((session.user as any).role !== 'admin') {
    res.status(403).json({ success: false, error: 'Forbidden' });
    return;
  }

  req.session = session.session;
  req.user = session.user;
  next();
}
