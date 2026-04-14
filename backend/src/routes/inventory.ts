import { Router, Request, Response } from 'express';
import { fetchAbcClassification, fetchSeasonalityIndex, fetchVelocityAnalysis } from '../inventoryService';
import { withCache } from '../middleware/withCache';

const router = Router();

router.get('/abc', withCache(() => 'inventory:abc:12m', 60), async (_req: Request, res: Response) => {
  try {
    res.json(await fetchAbcClassification(12));
  } catch (err: any) {
    console.error('[Inventory /abc]', err.message);
    res.status(502).json({ error: err.message });
  }
});

router.get('/seasonality', withCache(() => 'inventory:seasonality:24m', 60), async (_req: Request, res: Response) => {
  try {
    res.json(await fetchSeasonalityIndex(24));
  } catch (err: any) {
    console.error('[Inventory /seasonality]', err.message);
    res.status(502).json({ error: err.message });
  }
});

router.get('/velocity', withCache(() => 'inventory:velocity:12m', 60), async (_req: Request, res: Response) => {
  try {
    res.json(await fetchVelocityAnalysis());
  } catch (err: any) {
    console.error('[Inventory /velocity]', err.message);
    res.status(502).json({ error: err.message });
  }
});

export default router;
