import { Router, Request, Response } from 'express';
import {
  fetchSalesSummary,
  fetchRecentOrders,
  fetchYearlySalesAnalysis,
  fetchZeroSalesReport,
  fetchWithSalesReport,
  fetchDashboardMetrics,
  fetchDemandByProvince,
} from '../magentoClient';
import { withCache } from '../middleware/withCache';

const router = Router();

const ALL_TIME_FROM = '2000-01-01';

const cacheKey = (prefix: string) => (req: Request) => {
  if (req.query.allTime === 'true') return `${prefix}:all-time`;
  return `${prefix}:${req.query.startDate ?? 'default'}:${req.query.endDate ?? 'default'}`;
};

function extractDates(req: Request): { startDate?: string; endDate?: string } {
  if (req.query.allTime === 'true') {
    return {
      startDate: ALL_TIME_FROM,
      endDate: new Date().toISOString().slice(0, 10),
    };
  }
  const { startDate, endDate } = req.query as Record<string, string>;
  return { startDate: startDate || undefined, endDate: endDate || undefined };
}

router.get('/summary', withCache(cacheKey('magento:summary'), 30), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    const data = await fetchSalesSummary(startDate, endDate);
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
});

router.get('/orders', withCache(cacheKey('magento:orders'), 30), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    const data = await fetchRecentOrders(startDate, endDate);
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
});

// Heavy endpoints — 24h Supabase cache + frontend localStorage cache
router.get('/yearly-analysis', withCache(cacheKey('magento:yearly'), 1440), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    const data = await fetchYearlySalesAnalysis(startDate, endDate);
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
});

router.get('/zero-sales', withCache(cacheKey('magento:zero-sales'), 1440), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    const data = await fetchZeroSalesReport(startDate, endDate);
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
});

router.get('/with-sales', withCache(cacheKey('magento:with-sales'), 1440), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    const data = await fetchWithSalesReport(startDate, endDate);
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
});

router.get('/dashboard', withCache(() => 'magento:dashboard', 60), async (_req: Request, res: Response) => {
  try {
    const data = await fetchDashboardMetrics();
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
});

router.get('/demand-map', withCache(() => 'magento:demand-map', 60), async (_req: Request, res: Response) => {
  try {
    const data = await fetchDemandByProvince();
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
});

export default router;
