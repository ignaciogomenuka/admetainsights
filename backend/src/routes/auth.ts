import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const router = Router();

function getJwtSecret(): string {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET is not set');
  return s;
}

// Supports two formats:
// 1. DASHBOARD_USERS='[{"email":"a@b.com","hash":"$2b$..."},...]'  (multi-user)
// 2. Legacy: DASHBOARD_EMAIL + DASHBOARD_PASSWORD_HASH             (single-user)
function getUsers(): Array<{ email: string; hash: string }> {
  if (process.env.DASHBOARD_USERS) {
    try {
      return JSON.parse(process.env.DASHBOARD_USERS);
    } catch {
      console.error('[auth] Invalid DASHBOARD_USERS JSON');
    }
  }
  // Legacy fallback
  const email = process.env.DASHBOARD_EMAIL;
  const hash  = process.env.DASHBOARD_PASSWORD_HASH;
  if (email && hash) return [{ email, hash }];
  return [];
}

router.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body as { email?: string; password?: string };

  const users = getUsers();
  if (users.length === 0) {
    res.status(500).json({ error: 'Auth not configured.' });
    return;
  }

  if (!email || !password) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const user = users.find(u => u.email === email);
  if (!user) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(password, user.hash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = jwt.sign({ email }, getJwtSecret(), { expiresIn: '24h' });

  res.cookie('auth_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 24 * 60 * 60 * 1000,
  });

  res.json({ ok: true });
});

router.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie('auth_token', { httpOnly: true, sameSite: 'strict' });
  res.json({ ok: true });
});

router.get('/me', (req: Request, res: Response) => {
  const token = req.cookies?.auth_token;
  if (!token) { res.status(401).json({ authenticated: false }); return; }
  try {
    jwt.verify(token, getJwtSecret());
    res.json({ authenticated: true });
  } catch {
    res.status(401).json({ authenticated: false });
  }
});

export default router;
