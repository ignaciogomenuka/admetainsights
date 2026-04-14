import { Router, Request, Response } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import {
  fetchQueries,
  fetchPages,
  fetchDevices,
  fetchOverlapWithGAds,
} from '../searchConsoleClient';
import { withCache } from '../middleware/withCache';

const router = Router();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function isGscError(err: any): boolean {
  return typeof err?.message === 'string' && err.message.startsWith('Google');
}

function extractDates(req: Request): { startDate?: string; endDate?: string } {
  const { startDate, endDate } = req.query as Record<string, string>;
  return { startDate: startDate || undefined, endDate: endDate || undefined };
}

const cacheKey = (prefix: string) => (req: Request) =>
  `${prefix}:${req.query.startDate ?? 'default'}:${req.query.endDate ?? 'default'}`;

router.get('/queries', withCache(cacheKey('gsc:queries'), 60), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    res.json(await fetchQueries(startDate, endDate));
  } catch (err: any) {
    res.status(isGscError(err) ? 502 : 500).json({ error: err.message });
  }
});

router.get('/pages', withCache(cacheKey('gsc:pages'), 60), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    res.json(await fetchPages(startDate, endDate));
  } catch (err: any) {
    res.status(isGscError(err) ? 502 : 500).json({ error: err.message });
  }
});

router.get('/devices', withCache(cacheKey('gsc:devices'), 60), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    res.json(await fetchDevices(startDate, endDate));
  } catch (err: any) {
    res.status(isGscError(err) ? 502 : 500).json({ error: err.message });
  }
});

router.get('/overlap', withCache(cacheKey('gsc:overlap'), 60), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    res.json(await fetchOverlapWithGAds(startDate, endDate));
  } catch (err: any) {
    res.status(isGscError(err) ? 502 : 500).json({ error: err.message });
  }
});

router.get('/insights', async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (event: string, data: object) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const { startDate, endDate } = extractDates(req);
    const [queries, overlap] = await Promise.all([
      fetchQueries(startDate, endDate),
      fetchOverlapWithGAds(startDate, endDate).catch(() => []),
    ]);

    const top10 = queries.slice(0, 10);
    const cannibalized = overlap.filter((o: any) => o.cannibalizationRisk);

    const prompt = `You are AdMeta Insights, a cross-channel marketing analyst specialising in SEO and paid search.

Google Search Console data (last 28 days):
Top 10 organic queries by clicks:
${top10.map(q => `- "${q.query}": ${q.clicks} clicks, ${q.impressions} impressions, ${q.ctr}% CTR, avg position ${q.position}`).join('\n')}

Queries ranking in organic position 1-3 that are ALSO active Google Ads keywords (cannibalization risk):
${cannibalized.length > 0
  ? cannibalized.map((o: any) => `- "${o.query}": organic pos ${o.organicPosition}, paid cost $${o.paidCost}, paid ROAS ${o.paidRoas ?? 'N/A'}x`).join('\n')
  : '- No cannibalization detected'}

Total keyword overlap detected: ${overlap.length} queries appear in both organic rankings and paid campaigns.

Provide 4-6 actionable insights covering:
1. Which paid keywords can be paused because organic already dominates (position 1-3)
2. Which organic gaps represent paid keyword opportunities
3. Landing page improvements suggested by organic CTR vs position data
4. Cross-channel content opportunities from high-impression/low-click queries
Be specific and prioritise by estimated budget impact.`;

    const stream = anthropic.messages.stream({
      model: process.env.CLAUDE_MODEL || 'claude-opus-4-6',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        send('text_delta', { text: event.delta.text });
      }
    }

    send('done', {});
    res.end();
  } catch (err: any) {
    send('error', { message: err.message });
    res.statusCode = isGscError(err) ? 502 : 500;
    res.end();
  }
});

export default router;
