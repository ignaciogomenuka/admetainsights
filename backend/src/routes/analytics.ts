import { Router, Request, Response } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import {
  fetchOverview,
  fetchTrafficSources,
  fetchConversions,
  fetchLandingPages,
  fetchSessionsByPlatform,
  fetchSessionsByCampaign,
} from '../ga4Client';
import { withCache } from '../middleware/withCache';

const router = Router();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function isGa4Error(err: any): boolean {
  return typeof err?.message === 'string' && err.message.startsWith('GA4');
}

function extractGA4Range(req: Request): import('../ga4Client').DateRange | undefined {
  const { startDate, endDate } = req.query as Record<string, string>;
  if (startDate && endDate) return { startDate, endDate };
  return undefined;
}

const cacheKey = (prefix: string) => (req: Request) =>
  `${prefix}:${req.query.startDate ?? 'default'}:${req.query.endDate ?? 'default'}`;

router.get('/overview', withCache(cacheKey('ga4:overview'), 60), async (req: Request, res: Response) => {
  try {
    const data = await fetchOverview(extractGA4Range(req));
    res.json(data);
  } catch (err: any) {
    const status = isGa4Error(err) ? 502 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.get('/traffic-sources', withCache(cacheKey('ga4:traffic'), 60), async (req: Request, res: Response) => {
  try {
    const data = await fetchTrafficSources(extractGA4Range(req));
    res.json(data);
  } catch (err: any) {
    const status = isGa4Error(err) ? 502 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.get('/conversions', withCache(cacheKey('ga4:conversions'), 60), async (req: Request, res: Response) => {
  try {
    const data = await fetchConversions(extractGA4Range(req));
    res.json(data);
  } catch (err: any) {
    const status = isGa4Error(err) ? 502 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.get('/landing-pages', withCache(cacheKey('ga4:landing-pages'), 60), async (req: Request, res: Response) => {
  try {
    const data = await fetchLandingPages(extractGA4Range(req));
    res.json(data);
  } catch (err: any) {
    const status = isGa4Error(err) ? 502 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.get('/sessions-by-platform', withCache(cacheKey('ga4:platform'), 60), async (req: Request, res: Response) => {
  try {
    const data = await fetchSessionsByPlatform(extractGA4Range(req));
    res.json(data);
  } catch (err: any) {
    res.status(isGa4Error(err) ? 502 : 500).json({ error: err.message });
  }
});

router.get('/sessions-by-campaign', withCache(cacheKey('ga4:campaign'), 60), async (req: Request, res: Response) => {
  try {
    const data = await fetchSessionsByCampaign(extractGA4Range(req));
    res.json(data);
  } catch (err: any) {
    res.status(isGa4Error(err) ? 502 : 500).json({ error: err.message });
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
    const dr = extractGA4Range(req);
    const [overview, trafficSources] = await Promise.all([
      fetchOverview(dr),
      fetchTrafficSources(dr),
    ]);

    const prompt = `You are AdMeta Insights, a cross-channel marketing analyst.

Here is the GA4 organic traffic data for the last 30 days:
- Sessions: ${overview.sessions}
- Users: ${overview.users}
- Bounce Rate: ${overview.bounceRate}%
- Conversion Rate: ${overview.conversionRate}%

Top traffic channels:
${trafficSources.map(s => `- ${s.channel}: ${s.sessions} sessions`).join('\n')}

The business also runs Meta Ads campaigns. Provide 3-5 actionable cross-channel insights that connect organic performance trends to paid advertising strategy. Be specific and data-driven.`;

    const stream = anthropic.messages.stream({
      model: process.env.CLAUDE_MODEL || 'claude-opus-4-6',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    });

    for await (const event of stream) {
      if (
        event.type === 'content_block_delta' &&
        event.delta.type === 'text_delta'
      ) {
        send('text_delta', { text: event.delta.text });
      }
    }

    send('done', {});
    res.end();
  } catch (err: any) {
    const status = isGa4Error(err) ? 502 : 500;
    send('error', { message: err.message });
    res.statusCode = status;
    res.end();
  }
});

export default router;
