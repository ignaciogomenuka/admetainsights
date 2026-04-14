import { Router, Request, Response } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import {
  fetchCampaigns,
  fetchAdGroups,
  fetchKeywords,
  fetchSearchTerms,
} from '../googleAdsClient';
import { withCache } from '../middleware/withCache';

const router = Router();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function isGadsError(err: any): boolean {
  return typeof err?.message === 'string' && err.message.startsWith('Google');
}

function extractDates(req: Request): { startDate?: string; endDate?: string } {
  const { startDate, endDate } = req.query as Record<string, string>;
  return { startDate: startDate || undefined, endDate: endDate || undefined };
}

const cacheKey = (prefix: string) => (req: Request) =>
  `${prefix}:${req.query.startDate ?? 'default'}:${req.query.endDate ?? 'default'}`;

router.get('/campaigns', withCache(cacheKey('gads:campaigns'), 60), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    const data = await fetchCampaigns(startDate, endDate);
    res.json(data);
  } catch (err: any) {
    const status = isGadsError(err) ? 502 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.get('/ad-groups', withCache(cacheKey('gads:ad-groups'), 60), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    const data = await fetchAdGroups(startDate, endDate);
    res.json(data);
  } catch (err: any) {
    const status = isGadsError(err) ? 502 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.get('/keywords', withCache(cacheKey('gads:keywords'), 60), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    const data = await fetchKeywords(startDate, endDate);
    res.json(data);
  } catch (err: any) {
    const status = isGadsError(err) ? 502 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.get('/search-terms', withCache(cacheKey('gads:search-terms'), 60), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = extractDates(req);
    const data = await fetchSearchTerms(startDate, endDate);
    res.json(data);
  } catch (err: any) {
    const status = isGadsError(err) ? 502 : 500;
    res.status(status).json({ error: err.message });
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
    const [campaigns, keywords] = await Promise.all([
      fetchCampaigns(startDate, endDate),
      fetchKeywords(startDate, endDate),
    ]);

    const totalSpend = campaigns.reduce((s, c) => s + c.cost, 0);
    const totalConversions = campaigns.reduce((s, c) => s + c.conversions, 0);
    const totalConvValue = campaigns.reduce((s, c) => s + c.conversionsValue, 0);
    const overallRoas = totalSpend > 0 ? Math.round((totalConvValue / totalSpend) * 100) / 100 : null;

    const topCampaigns = campaigns.slice(0, 5);
    const topKeywords = [...keywords].sort((a, b) => (b.roas ?? 0) - (a.roas ?? 0)).slice(0, 5);
    const bottomKeywords = keywords
      .filter(k => k.cost > 0)
      .sort((a, b) => (a.roas ?? 0) - (b.roas ?? 0))
      .slice(0, 5);

    const prompt = `You are AdMeta Insights, a cross-channel marketing analyst specializing in Google Ads and Meta Ads performance.

Google Ads account summary (last 30 days):
- Total spend: $${totalSpend.toFixed(2)}
- Total conversions: ${totalConversions}
- Total conversion value: $${totalConvValue.toFixed(2)}
- Overall ROAS: ${overallRoas ?? 'N/A'}x

Top campaigns by spend:
${topCampaigns.map(c => `- ${c.name}: $${c.cost} spend, ${c.impressions.toLocaleString()} impressions, ${c.clicks} clicks, ${c.ctr}% CTR, ROAS ${c.roas ?? 'N/A'}x`).join('\n')}

Top keywords by ROAS:
${topKeywords.map(k => `- "${k.text}" (${k.matchType}): ROAS ${k.roas ?? 'N/A'}x, QS ${k.qualityScore ?? 'N/A'}, $${k.cost} spend`).join('\n')}

Underperforming keywords (lowest ROAS):
${bottomKeywords.map(k => `- "${k.text}" (${k.matchType}): ROAS ${k.roas ?? 'N/A'}x, QS ${k.qualityScore ?? 'N/A'}, $${k.cost} spend`).join('\n')}

This business also runs Meta Ads (paid social) campaigns. Provide 4-6 actionable insights that:
1. Identify Google Ads budget reallocation opportunities
2. Flag underperforming keywords that should be paused or negated
3. Suggest how Google search intent signals could inform Meta Ads audience targeting
4. Highlight cross-channel overlap risks or synergies
Be specific, data-driven, and prioritize highest-impact actions.`;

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
    const status = isGadsError(err) ? 502 : 500;
    send('error', { message: err.message });
    res.statusCode = status;
    res.end();
  }
});

export default router;
