import { Request, Response, NextFunction } from 'express';
import { getCached, setCache } from '../supabase';

export function withCache(keyFn: (req: Request) => string, ttlMinutes: number) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.query.refresh === 'true') { next(); return; }

    let cached: unknown;
    try {
      cached = await getCached(keyFn(req));
    } catch {
      next(); return;
    }

    if (cached !== null) { res.json(cached); return; }

    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
      // Only cache successful responses — error bodies must not be served as 200 on subsequent requests
      if (res.statusCode < 400) {
        setCache(keyFn(req), body, ttlMinutes).catch(err =>
          console.warn('[withCache] setCache failed:', err?.message ?? err)
        );
      }
      return originalJson(body);
    };

    next();
  };
}
