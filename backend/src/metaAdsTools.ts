import Anthropic from '@anthropic-ai/sdk';

const META_BASE_URL = 'https://graph.facebook.com/v20.0';

function getAccessToken(): string {
  const token = process.env.META_ACCESS_TOKEN;
  if (!token) {
    throw new Error(
      'META_ACCESS_TOKEN is not configured. Please add it to your .env file. ' +
      'You can generate a token at https://developers.facebook.com/tools/explorer/'
    );
  }
  return token;
}

async function metaFetch(endpoint: string, params: Record<string, string> = {}): Promise<any> {
  const token = getAccessToken();
  const url = new URL(`${META_BASE_URL}${endpoint}`);
  url.searchParams.set('access_token', token);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString());

  // H-1: check res.ok before parsing — non-JSON bodies (HTML 5xx) would crash
  if (!res.ok) {
    let msg = `Meta API HTTP ${res.status}`;
    try { const e = await res.json() as any; msg = e?.error?.message ?? msg; } catch { /* ignore */ }
    throw new Error(msg);
  }

  const data = await res.json() as any;

  if (data.error) {
    throw new Error(`Meta API error (${data.error.code}): ${data.error.message}`);
  }

  return data;
}

function normalizeAccountId(id: string): string {
  return id.startsWith('act_') ? id : `act_${id}`;
}

export const META_ADS_TOOLS: Anthropic.Tool[] = [
  {
    name: 'get_ad_accounts',
    description: 'List all Meta Ads accounts accessible with the configured credentials. Use this first to discover available accounts.',
    input_schema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Max accounts to return (default: 10)' }
      },
      required: []
    }
  },
  {
    name: 'get_campaigns',
    description: 'Get campaigns for a Meta Ads account with status, objective, and budget information.',
    input_schema: {
      type: 'object',
      properties: {
        account_id: {
          type: 'string',
          description: 'Ad account ID (e.g. "act_123456789" or just "123456789")'
        },
        status_filter: {
          type: 'string',
          enum: ['ACTIVE', 'PAUSED', 'ALL'],
          description: 'Filter campaigns by status. Default: ALL'
        }
      },
      required: ['account_id']
    }
  },
  {
    name: 'get_campaign_insights',
    description: 'Get performance metrics for campaigns: spend, impressions, clicks, CTR, CPC, CPM, conversions, purchase value, and ROAS. Essential for performance analysis.',
    input_schema: {
      type: 'object',
      properties: {
        account_id: { type: 'string', description: 'Ad account ID' },
        campaign_id: {
          type: 'string',
          description: 'Optional: specific campaign ID. Omit to get all campaigns.'
        },
        date_preset: {
          type: 'string',
          enum: ['today', 'yesterday', 'last_7d', 'last_14d', 'last_30d', 'last_month', 'this_month', 'this_year'],
          description: 'Date range preset (default: last_30d)'
        },
        since: { type: 'string', description: 'Custom start date YYYY-MM-DD (overrides date_preset)' },
        until: { type: 'string', description: 'Custom end date YYYY-MM-DD (overrides date_preset)' }
      },
      required: ['account_id']
    }
  },
  {
    name: 'get_ad_sets',
    description: 'Get ad sets for a campaign with audience targeting, budget, schedule, and status.',
    input_schema: {
      type: 'object',
      properties: {
        campaign_id: { type: 'string', description: 'Campaign ID to get ad sets from' }
      },
      required: ['campaign_id']
    }
  },
  {
    name: 'get_ads',
    description: 'Get individual ads with creative details, names, and status. Use ad_set_id for a specific ad set or account_id for all ads.',
    input_schema: {
      type: 'object',
      properties: {
        ad_set_id: { type: 'string', description: 'Ad set ID to get its ads' },
        account_id: { type: 'string', description: 'Account ID to list all ads in the account' }
      }
    }
  },
  {
    name: 'get_account_overview',
    description: 'Get a high-level account performance summary: total spend, impressions, clicks, top-performing campaigns. Best starting point for overall health check.',
    input_schema: {
      type: 'object',
      properties: {
        account_id: { type: 'string', description: 'Ad account ID' },
        date_preset: {
          type: 'string',
          enum: ['today', 'yesterday', 'last_7d', 'last_14d', 'last_30d', 'this_month'],
          description: 'Date range (default: last_30d)'
        }
      },
      required: ['account_id']
    }
  },
  {
    name: 'get_adset_insights',
    description: 'Get performance insights broken down by ad set within a campaign or account.',
    input_schema: {
      type: 'object',
      properties: {
        account_id: { type: 'string', description: 'Ad account ID' },
        campaign_id: { type: 'string', description: 'Optional: filter to a specific campaign' },
        date_preset: {
          type: 'string',
          enum: ['today', 'yesterday', 'last_7d', 'last_14d', 'last_30d', 'this_month'],
          description: 'Date range (default: last_30d)'
        }
      },
      required: ['account_id']
    }
  }
];

export async function executeMetaAdsTool(name: string, input: Record<string, any>): Promise<any> {
  switch (name) {
    case 'get_ad_accounts': {
      const data = await metaFetch('/me/adaccounts', {
        fields: 'id,name,account_status,currency,timezone_name,amount_spent,balance',
        limit: String(input.limit || 10)
      });
      return {
        accounts: data.data || [],
        total: data.data?.length || 0
      };
    }

    case 'get_campaigns': {
      const accountId = normalizeAccountId(input.account_id);
      const params: Record<string, string> = {
        fields: 'id,name,status,objective,daily_budget,lifetime_budget,budget_remaining,start_time,stop_time,created_time',
        limit: '50'
      };
      if (input.status_filter && input.status_filter !== 'ALL') {
        params.effective_status = JSON.stringify([input.status_filter]);
      }
      const data = await metaFetch(`/${accountId}/campaigns`, params);
      return {
        campaigns: data.data || [],
        total: data.data?.length || 0
      };
    }

    case 'get_campaign_insights': {
      const accountId = normalizeAccountId(input.account_id);
      const params: Record<string, string> = {
        fields: 'campaign_id,campaign_name,impressions,clicks,spend,ctr,cpc,cpm,actions,action_values,reach,frequency',
        level: 'campaign',
        limit: '50'
      };
      if (input.since && input.until) {
        params.time_range = JSON.stringify({ since: input.since, until: input.until });
      } else {
        params.date_preset = input.date_preset || 'last_30d';
      }

      const endpoint = input.campaign_id
        ? `/${input.campaign_id}/insights`
        : `/${accountId}/insights`;

      const data = await metaFetch(endpoint, params);
      const insights = (data.data || []).map((row: any) => ({
        ...row,
        roas: computeRoas(row),
        cost_per_purchase: computeCostPerAction(row, 'purchase')
      }));
      return { insights, date_range: params.date_preset || `${input.since} to ${input.until}` };
    }

    case 'get_ad_sets': {
      const data = await metaFetch(`/${input.campaign_id}/adsets`, {
        fields: 'id,name,status,daily_budget,lifetime_budget,targeting,start_time,end_time,bid_amount,optimization_goal,billing_event',
        limit: '50'
      });
      return { ad_sets: data.data || [], total: data.data?.length || 0 };
    }

    case 'get_ads': {
      const endpoint = input.ad_set_id
        ? `/${input.ad_set_id}/ads`
        : `/${normalizeAccountId(input.account_id)}/ads`;

      const data = await metaFetch(endpoint, {
        fields: 'id,name,status,adset_id,campaign_id,creative{title,body,image_url,thumbnail_url},created_time',
        limit: '50'
      });
      return { ads: data.data || [], total: data.data?.length || 0 };
    }

    case 'get_account_overview': {
      const accountId = normalizeAccountId(input.account_id);
      const datePreset = input.date_preset || 'last_30d';

      const [accountData, insightsData, campaignInsights] = await Promise.all([
        metaFetch(`/${accountId}`, {
          fields: 'name,account_status,currency,amount_spent,balance,timezone_name'
        }),
        metaFetch(`/${accountId}/insights`, {
          fields: 'impressions,clicks,spend,ctr,cpc,cpm,actions,action_values,reach',
          date_preset: datePreset,
          level: 'account'
        }),
        metaFetch(`/${accountId}/insights`, {
          fields: 'campaign_id,campaign_name,spend,impressions,clicks,ctr,actions,action_values',
          date_preset: datePreset,
          level: 'campaign',
          sort: 'spend_descending',
          limit: '5'
        })
      ]);

      const summary = insightsData.data?.[0] || null;
      return {
        account: accountData,
        summary: summary ? {
          ...summary,
          roas: computeRoas(summary),
          total_purchases: countActions(summary, 'purchase'),
          date_range: datePreset
        } : null,
        top_campaigns_by_spend: campaignInsights.data || []
      };
    }

    case 'get_adset_insights': {
      const accountId = normalizeAccountId(input.account_id);
      const params: Record<string, string> = {
        fields: 'adset_id,adset_name,campaign_id,campaign_name,impressions,clicks,spend,ctr,cpc,actions,action_values',
        level: 'adset',
        limit: '50'
      };
      if (input.since && input.until) {
        params.time_range = JSON.stringify({ since: input.since, until: input.until });
      } else {
        params.date_preset = input.date_preset || 'last_30d';
      }

      const endpoint = input.campaign_id
        ? `/${input.campaign_id}/insights`
        : `/${accountId}/insights`;

      const data = await metaFetch(endpoint, params);
      const insights = (data.data || []).map((row: any) => ({
        ...row,
        roas: computeRoas(row),
        cost_per_purchase: computeCostPerAction(row, 'purchase'),
      }));
      return { insights, date_range: params.date_preset || `${input.since} to ${input.until}` };
    }

    case 'get_ad_insights': {
      const accountId = normalizeAccountId(input.account_id);
      const params: Record<string, string> = {
        fields: 'ad_id,ad_name,adset_id,adset_name,campaign_id,campaign_name,impressions,clicks,spend,ctr,cpc,actions,action_values',
        level: 'ad',
        limit: '50'
      };
      if (input.since && input.until) {
        params.time_range = JSON.stringify({ since: input.since, until: input.until });
      } else {
        params.date_preset = input.date_preset || 'last_30d';
      }

      const endpoint = input.adset_id
        ? `/${input.adset_id}/insights`
        : `/${accountId}/insights`;

      const data = await metaFetch(endpoint, params);
      const insights = (data.data || []).map((row: any) => ({
        ...row,
        roas: computeRoas(row),
        cost_per_purchase: computeCostPerAction(row, 'purchase'),
      }));
      return { insights };
    }

    default:
      throw new Error(`Unknown Meta Ads tool: ${name}`);
  }
}

function computeRoas(row: any): number | null {
  const purchaseValue = row.action_values?.find((a: any) => a.action_type === 'purchase')?.value;
  if (!purchaseValue || !row.spend || Number(row.spend) === 0) return null;
  return Math.round((Number(purchaseValue) / Number(row.spend)) * 100) / 100;
}

function computeCostPerAction(row: any, actionType: string): number | null {
  const count = row.actions?.find((a: any) => a.action_type === actionType)?.value;
  if (!count || !row.spend || Number(count) === 0) return null;
  return Math.round((Number(row.spend) / Number(count)) * 100) / 100;
}

function countActions(row: any, actionType: string): number {
  return Number(row.actions?.find((a: any) => a.action_type === actionType)?.value || 0);
}
