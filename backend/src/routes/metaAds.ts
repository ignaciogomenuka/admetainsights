import { Router, Request, Response } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { executeMetaAdsTool } from '../metaAdsTools';
import { withCache } from '../middleware/withCache';

const router = Router();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function getAccountId(): string {
  const id = process.env.META_ADS_ACCOUNT_ID;
  if (!id) throw new Error('META_ADS_ACCOUNT_ID is not configured. Add it to your .env file.');
  return id;
}

function isMetaError(err: any): boolean {
  return typeof err?.message === 'string' && err.message.startsWith('Meta API error');
}

function extractMetaDateParams(req: Request): { date_preset?: string; since?: string; until?: string } {
  const { startDate, endDate, datePreset } = req.query as Record<string, string>;
  if (startDate && endDate) return { since: startDate, until: endDate };
  return { date_preset: datePreset || 'last_30d' };
}

const cacheKey = (prefix: string) => (req: Request) =>
  `${prefix}:${req.query.startDate ?? req.query.datePreset ?? 'default'}:${req.query.endDate ?? 'default'}`;

router.get('/overview', withCache(cacheKey('meta:overview'), 60), async (req: Request, res: Response) => {
  try {
    const data = await executeMetaAdsTool('get_account_overview', {
      ...extractMetaDateParams(req),
      account_id: getAccountId(),
    });
    res.json(data);
  } catch (err: any) {
    res.status(isMetaError(err) ? 502 : 500).json({ error: err.message });
  }
});

router.get('/campaigns', async (_req: Request, res: Response) => {
  try {
    const data = await executeMetaAdsTool('get_campaigns', {
      account_id: getAccountId(),
    });
    res.json(data.campaigns);
  } catch (err: any) {
    res.status(isMetaError(err) ? 502 : 500).json({ error: err.message });
  }
});

router.get('/insights', withCache(cacheKey('meta:insights'), 60), async (req: Request, res: Response) => {
  try {
    const data = await executeMetaAdsTool('get_campaign_insights', {
      ...extractMetaDateParams(req),
      account_id: getAccountId(),
    });
    res.json(data.insights);
  } catch (err: any) {
    res.status(isMetaError(err) ? 502 : 500).json({ error: err.message });
  }
});

router.get('/adsets', withCache((req) => `meta:adsets:${req.query.campaign_id}:${req.query.startDate ?? 'default'}:${req.query.endDate ?? 'default'}`, 60), async (req: Request, res: Response) => {
  const { campaign_id } = req.query as Record<string, string>;
  if (!campaign_id) { res.status(400).json({ error: 'campaign_id is required' }); return; }
  try {
    const data = await executeMetaAdsTool('get_adset_insights', {
      account_id: getAccountId(),
      campaign_id,
      ...extractMetaDateParams(req),
    });
    res.json(data.insights);
  } catch (err: any) {
    res.status(isMetaError(err) ? 502 : 500).json({ error: err.message });
  }
});

router.get('/ads', withCache((req) => `meta:ads:${req.query.adset_id}:${req.query.startDate ?? 'default'}:${req.query.endDate ?? 'default'}`, 60), async (req: Request, res: Response) => {
  const { adset_id } = req.query as Record<string, string>;
  if (!adset_id) { res.status(400).json({ error: 'adset_id is required' }); return; }
  try {
    const data = await executeMetaAdsTool('get_ad_insights', {
      account_id: getAccountId(),
      adset_id,
      ...extractMetaDateParams(req),
    });
    res.json(data.insights);
  } catch (err: any) {
    res.status(isMetaError(err) ? 502 : 500).json({ error: err.message });
  }
});

router.get('/insights-stream', async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (event: string, data: object) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    const metaDateParams = extractMetaDateParams(req);
    const [overview, insights] = await Promise.all([
      executeMetaAdsTool('get_account_overview', { account_id: getAccountId(), ...metaDateParams }),
      executeMetaAdsTool('get_campaign_insights', { account_id: getAccountId(), ...metaDateParams }),
    ]);

    const s = overview.summary;
    const topCampaigns = (overview.top_campaigns_by_spend || []).slice(0, 5);
    const sortedInsights = [...insights.insights].sort((a: any, b: any) => Number(b.roas ?? 0) - Number(a.roas ?? 0));
    const topByRoas = sortedInsights.slice(0, 5);
    const bottomByRoas = [...insights.insights]
      .filter((i: any) => Number(i.spend) > 0)
      .sort((a: any, b: any) => Number(a.roas ?? 0) - Number(b.roas ?? 0))
      .slice(0, 5);

    const prompt = `You are AdMeta Insights, a cross-channel marketing analyst specializing in Meta Ads and Google Ads.

Meta Ads account summary (last 30 days):
- Account: ${overview.account?.name || 'N/A'}
- Total spend: $${Number(s?.spend || 0).toFixed(2)}
- Impressions: ${Number(s?.impressions || 0).toLocaleString()}
- Clicks: ${Number(s?.clicks || 0).toLocaleString()}
- CTR: ${s?.ctr ? (Number(s.ctr) * 100).toFixed(2) : 'N/A'}%
- Overall ROAS: ${s?.roas ?? 'N/A'}x
- Total purchases: ${s?.total_purchases ?? 'N/A'}

Top campaigns by spend:
${topCampaigns.map((c: any) => `- ${c.campaign_name}: $${Number(c.spend || 0).toFixed(2)} spend, ${c.impressions} impressions, ${c.clicks} clicks`).join('\n')}

Top campaigns by ROAS:
${topByRoas.map((c: any) => `- ${c.campaign_name}: ROAS ${c.roas ?? 'N/A'}x, $${Number(c.spend || 0).toFixed(2)} spend`).join('\n')}

Underperforming campaigns (lowest ROAS):
${bottomByRoas.map((c: any) => `- ${c.campaign_name}: ROAS ${c.roas ?? 'N/A'}x, $${Number(c.spend || 0).toFixed(2)} spend`).join('\n')}

This business also runs Google Ads (search) campaigns. Provide 4-6 actionable insights that:
1. Identify Meta Ads budget reallocation opportunities
2. Flag underperforming campaigns or ad sets
3. Suggest audience targeting improvements based on performance data
4. Highlight cross-channel synergies with Google Ads search intent
Be specific, data-driven, and prioritize highest-impact actions.`;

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
    res.statusCode = isMetaError(err) ? 502 : 500;
    res.end();
  }
});

export default router;
