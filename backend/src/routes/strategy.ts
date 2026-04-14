import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import Anthropic from '@anthropic-ai/sdk';
import { insertConversationWithMessage } from '../conversationsDb';
import { executeMetaAdsTool } from '../metaAdsTools';
import { fetchCampaigns } from '../googleAdsClient';
import { fetchOverview, fetchTrafficSources } from '../ga4Client';
import { fetchQueries, fetchOverlapWithGAds } from '../searchConsoleClient';

const router = Router();
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function getMetaAccountId(): string {
  const id = process.env.META_ADS_ACCOUNT_ID;
  if (!id) throw new Error('META_ADS_ACCOUNT_ID not configured');
  return id;
}

router.post('/analyze', async (req: Request, res: Response) => {
  const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

  const metaParams: Record<string, string> = startDate && endDate
    ? { since: startDate, until: endDate }
    : { date_preset: 'last_30d' };

  const [metaResult, gadsResult, ga4Result, gscResult] = await Promise.allSettled([
    Promise.all([
      executeMetaAdsTool('get_account_overview', { account_id: getMetaAccountId(), ...metaParams }),
      executeMetaAdsTool('get_campaign_insights', { account_id: getMetaAccountId(), ...metaParams }),
    ]),
    fetchCampaigns(startDate, endDate),
    Promise.all([fetchOverview(startDate && endDate ? { startDate, endDate } : undefined), fetchTrafficSources(startDate && endDate ? { startDate, endDate } : undefined)]),
    Promise.all([fetchQueries(startDate, endDate), fetchOverlapWithGAds(startDate, endDate).catch(() => [])]),
  ]);

  const metaData = metaResult.status === 'fulfilled' ? metaResult.value : null;
  const gadsData = gadsResult.status === 'fulfilled' ? gadsResult.value : null;
  const ga4Data = ga4Result.status === 'fulfilled' ? ga4Result.value : null;
  const gscData = gscResult.status === 'fulfilled' ? gscResult.value : null;

  const payload = {
    meta_ads: metaData
      ? {
          overview: metaData[0].summary ?? {},
          top_campaigns: metaData[0].top_campaigns_by_spend ?? [],
        }
      : { available: false },
    google_ads: gadsData
      ? { campaigns: gadsData.slice(0, 10) }
      : { available: false },
    ga4: ga4Data
      ? {
          overview: ga4Data[0],
          traffic_sources: ga4Data[1].slice(0, 5),
        }
      : { available: false },
    gsc: gscData
      ? {
          top_queries: gscData[0].slice(0, 10),
          overlap: gscData[1].slice(0, 10),
        }
      : { available: false },
  };

  const systemPrompt = `You are a cross-channel digital marketing strategist. Analyze the provided multi-channel data and return ONLY valid JSON with no markdown, no code fences, and no extra text. The JSON must match exactly:
{
  "summary": "string - 2-3 sentence executive overview of the cross-channel performance",
  "quick_wins": [{ "title": "string", "detail": "string", "priority": "high|medium|low", "channel": "string" }],
  "strategic_moves": [{ "title": "string", "detail": "string", "priority": "high|medium|low", "channel": "string" }],
  "risks": [{ "title": "string", "detail": "string", "priority": "high|medium|low", "channel": "string" }]
}
quick_wins: 3-5 items achievable in the next 1-2 weeks.
strategic_moves: 3-5 items for the next 1-3 months.
risks: 2-4 items that need monitoring or mitigation.`;

  const userMessage = `Cross-channel marketing data:\n${JSON.stringify(payload, null, 2)}`;

  let analysis: {
    summary: string;
    quick_wins: Array<{ title: string; detail: string; priority: string; channel: string }>;
    strategic_moves: Array<{ title: string; detail: string; priority: string; channel: string }>;
    risks: Array<{ title: string; detail: string; priority: string; channel: string }>;
  };

  try {
    const message = await anthropic.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    });

    const rawText = message.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map(b => b.text)
      .join('');

    try {
      // H-2: strip markdown code fences Claude sometimes adds despite the prompt
      const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      analysis = JSON.parse(cleaned);
    } catch {
      analysis = {
        summary: rawText,
        quick_wins: [],
        strategic_moves: [],
        risks: [],
      };
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
    return;
  }

  const conversationId = uuidv4();
  const messageId = uuidv4();
  const now = Date.now();
  const title = `Strategy Analysis — ${new Date(now).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  await insertConversationWithMessage(conversationId, title, messageId, 'assistant', analysis);

  res.json({ analysis, conversation_id: conversationId });
});

export default router;
