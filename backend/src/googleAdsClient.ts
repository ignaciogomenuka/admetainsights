const GADS_API_VERSION = 'v23';
const GADS_BASE = `https://googleads.googleapis.com/${GADS_API_VERSION}`;

function getCredentials() {
  const devToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN;
  const clientId = process.env.GOOGLE_ADS_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_ADS_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_ADS_REFRESH_TOKEN;
  const customerId = process.env.GOOGLE_ADS_CUSTOMER_ID?.replace(/-/g, '');
  const loginCustomerId = process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID?.replace(/-/g, '');

  if (!devToken || !clientId || !clientSecret || !refreshToken || !customerId) {
    throw new Error(
      'Google Ads credentials not fully configured. ' +
      'Set GOOGLE_ADS_DEVELOPER_TOKEN, GOOGLE_ADS_CLIENT_ID, GOOGLE_ADS_CLIENT_SECRET, ' +
      'GOOGLE_ADS_REFRESH_TOKEN, and GOOGLE_ADS_CUSTOMER_ID in your .env file.'
    );
  }
  return { devToken, clientId, clientSecret, refreshToken, customerId, loginCustomerId };
}

async function getAccessToken(clientId: string, clientSecret: string, refreshToken: string): Promise<string> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }).toString(),
  });
  if (!res.ok) {
    throw new Error(`Google OAuth2 HTTP ${res.status}`);
  }
  const data = await res.json() as any;
  if (!data.access_token) {
    throw new Error(`Google OAuth2 error: ${data.error_description || data.error || 'unknown'}`);
  }
  return data.access_token;
}

export async function gadsSearch(query: string): Promise<any[]> {
  const { devToken, clientId, clientSecret, refreshToken, customerId, loginCustomerId } = getCredentials();
  const accessToken = await getAccessToken(clientId, clientSecret, refreshToken);

  const headers: Record<string, string> = {
    'Authorization': `Bearer ${accessToken}`,
    'developer-token': devToken,
    'Content-Type': 'application/json',
  };
  if (loginCustomerId) headers['login-customer-id'] = loginCustomerId;

  const res = await fetch(`${GADS_BASE}/customers/${customerId}/googleAds:search`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query }),
  });

  // C-4: check res.ok before parsing — non-JSON error bodies (e.g. HTML 500) would crash
  if (!res.ok) {
    let msg = `Google Ads API HTTP ${res.status}`;
    try {
      const text = await res.text();
      console.error('[gadsSearch] error body:', text.slice(0, 500));
      const e = JSON.parse(text) as any;
      msg = e?.error?.message ?? e?.error?.status ?? text.slice(0, 200);
    } catch { /* ignore */ }
    throw new Error(msg);
  }
  const data = await res.json() as any;
  if (data.error) {
    throw new Error(`Google Ads API error: ${data.error.message} (code ${data.error.code})`);
  }
  return (data.results ?? []) as any[];
}

function gadsDateFilter(startDate?: string, endDate?: string): string {
  if (startDate && endDate) return `AND segments.date BETWEEN '${startDate}' AND '${endDate}'`;
  return 'AND segments.date DURING LAST_30_DAYS';
}

function microsToCurrency(micros: string | number): number {
  return Math.round(Number(micros) / 1_000_000 * 100) / 100;
}

function computeRoas(conversionsValue: number, costMicros: number): number | null {
  const cost = microsToCurrency(costMicros);
  if (!cost) return null;
  return Math.round((conversionsValue / cost) * 100) / 100;
}

export async function fetchCampaigns(startDate?: string, endDate?: string) {
  const rows = await gadsSearch(`
    SELECT
      campaign.id,
      campaign.name,
      campaign.status,
      campaign.advertising_channel_type,
      metrics.impressions,
      metrics.clicks,
      metrics.cost_micros,
      metrics.conversions,
      metrics.conversions_value,
      metrics.ctr,
      metrics.average_cpc
    FROM campaign
    WHERE campaign.status != 'REMOVED'
      ${gadsDateFilter(startDate, endDate)}
    ORDER BY metrics.cost_micros DESC
    LIMIT 50
  `);

  return rows.map((r: any) => ({
    id: r.campaign?.id,
    name: r.campaign?.name,
    status: r.campaign?.status,
    channel: r.campaign?.advertisingChannelType,
    impressions: Number(r.metrics?.impressions || 0),
    clicks: Number(r.metrics?.clicks || 0),
    cost: microsToCurrency(r.metrics?.costMicros || 0),
    ctr: Math.round(Number(r.metrics?.ctr || 0) * 10000) / 100,
    avgCpc: microsToCurrency(r.metrics?.averageCpc || 0),
    conversions: Math.round(Number(r.metrics?.conversions || 0) * 100) / 100,
    conversionsValue: Math.round(Number(r.metrics?.conversionsValue || 0) * 100) / 100,
    roas: computeRoas(Number(r.metrics?.conversionsValue || 0), Number(r.metrics?.costMicros || 0)),
  }));
}

export async function fetchAdGroups(startDate?: string, endDate?: string) {
  const rows = await gadsSearch(`
    SELECT
      ad_group.id,
      ad_group.name,
      ad_group.status,
      campaign.id,
      campaign.name,
      metrics.impressions,
      metrics.clicks,
      metrics.cost_micros,
      metrics.conversions,
      metrics.conversions_value,
      metrics.ctr,
      metrics.average_cpc
    FROM ad_group
    WHERE ad_group.status != 'REMOVED'
      ${gadsDateFilter(startDate, endDate)}
    ORDER BY metrics.cost_micros DESC
    LIMIT 100
  `);

  return rows.map((r: any) => ({
    id: r.adGroup?.id,
    name: r.adGroup?.name,
    status: r.adGroup?.status,
    campaignId: r.campaign?.id,
    campaignName: r.campaign?.name,
    impressions: Number(r.metrics?.impressions || 0),
    clicks: Number(r.metrics?.clicks || 0),
    cost: microsToCurrency(r.metrics?.costMicros || 0),
    ctr: Math.round(Number(r.metrics?.ctr || 0) * 10000) / 100,
    avgCpc: microsToCurrency(r.metrics?.averageCpc || 0),
    conversions: Math.round(Number(r.metrics?.conversions || 0) * 100) / 100,
    conversionsValue: Math.round(Number(r.metrics?.conversionsValue || 0) * 100) / 100,
    roas: computeRoas(Number(r.metrics?.conversionsValue || 0), Number(r.metrics?.costMicros || 0)),
  }));
}

export async function fetchKeywords(startDate?: string, endDate?: string) {
  const rows = await gadsSearch(`
    SELECT
      ad_group_criterion.keyword.text,
      ad_group_criterion.keyword.match_type,
      ad_group_criterion.quality_info.quality_score,
      ad_group_criterion.status,
      ad_group.name,
      campaign.name,
      metrics.impressions,
      metrics.clicks,
      metrics.cost_micros,
      metrics.conversions,
      metrics.conversions_value,
      metrics.ctr,
      metrics.average_cpc
    FROM keyword_view
    WHERE ad_group_criterion.status != 'REMOVED'
      ${gadsDateFilter(startDate, endDate)}
    ORDER BY metrics.cost_micros DESC
    LIMIT 100
  `);

  return rows.map((r: any) => ({
    text: r.adGroupCriterion?.keyword?.text,
    matchType: r.adGroupCriterion?.keyword?.matchType,
    qualityScore: r.adGroupCriterion?.qualityInfo?.qualityScore ?? null,
    status: r.adGroupCriterion?.status,
    adGroupName: r.adGroup?.name,
    campaignName: r.campaign?.name,
    impressions: Number(r.metrics?.impressions || 0),
    clicks: Number(r.metrics?.clicks || 0),
    cost: microsToCurrency(r.metrics?.costMicros || 0),
    ctr: Math.round(Number(r.metrics?.ctr || 0) * 10000) / 100,
    avgCpc: microsToCurrency(r.metrics?.averageCpc || 0),
    conversions: Math.round(Number(r.metrics?.conversions || 0) * 100) / 100,
    conversionsValue: Math.round(Number(r.metrics?.conversionsValue || 0) * 100) / 100,
    roas: computeRoas(Number(r.metrics?.conversionsValue || 0), Number(r.metrics?.costMicros || 0)),
  }));
}

export async function fetchSearchTerms(startDate?: string, endDate?: string) {
  const rows = await gadsSearch(`
    SELECT
      search_term_view.search_term,
      search_term_view.status,
      campaign.name,
      ad_group.name,
      metrics.impressions,
      metrics.clicks,
      metrics.cost_micros,
      metrics.conversions,
      metrics.ctr,
      metrics.average_cpc
    FROM search_term_view
    WHERE ${gadsDateFilter(startDate, endDate).replace(/^AND /, '')}
    ORDER BY metrics.impressions DESC
    LIMIT 100
  `);

  return rows.map((r: any) => ({
    searchTerm: r.searchTermView?.searchTerm,
    status: r.searchTermView?.status,
    campaignName: r.campaign?.name,
    adGroupName: r.adGroup?.name,
    impressions: Number(r.metrics?.impressions || 0),
    clicks: Number(r.metrics?.clicks || 0),
    cost: microsToCurrency(r.metrics?.costMicros || 0),
    ctr: Math.round(Number(r.metrics?.ctr || 0) * 10000) / 100,
    avgCpc: microsToCurrency(r.metrics?.averageCpc || 0),
    conversions: Math.round(Number(r.metrics?.conversions || 0) * 100) / 100,
    suggestNegative: r.searchTermView?.status === 'NONE' && Number(r.metrics?.conversions || 0) === 0 && Number(r.metrics?.clicks || 0) > 5,
  }));
}
