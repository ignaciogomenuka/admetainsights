import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.auth_token;
  if (!token) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const secret = process.env.JWT_SECRET;
  if (!secret) { res.status(500).json({ error: 'JWT_SECRET not set' }); return; }
  try {
    const payload = jwt.verify(token, secret) as { email?: string };
    // M9: verify the token's email claim matches the configured user
    const expectedEmail = process.env.DASHBOARD_EMAIL;
    if (expectedEmail && payload.email !== expectedEmail) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized' });
  }
}
