const GSC_BASE = 'https://searchconsole.googleapis.com/webmasters/v3';

function getCredentials() {
  const clientId = process.env.GOOGLE_GSC_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_GSC_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_GSC_REFRESH_TOKEN;
  const siteUrl = process.env.GSC_SITE_URL;

  if (!clientId || !clientSecret || !refreshToken || !siteUrl) {
    throw new Error(
      'Google Search Console credentials not fully configured. ' +
      'Set GSC_SITE_URL, GOOGLE_GSC_CLIENT_ID, GOOGLE_GSC_CLIENT_SECRET, ' +
      'and GOOGLE_GSC_REFRESH_TOKEN in your .env file.'
    );
  }
  return { clientId, clientSecret, refreshToken, siteUrl };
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
  const data = await res.json() as any;
  if (!data.access_token) {
    throw new Error(`Google OAuth2 error: ${data.error_description || data.error || 'unknown'}`);
  }
  return data.access_token;
}

interface GscQueryBody {
  startDate: string;
  endDate: string;
  dimensions: string[];
  rowLimit?: number;
  dimensionFilterGroups?: any[];
}

export async function gscQuery(body: GscQueryBody): Promise<any[]> {
  const { clientId, clientSecret, refreshToken, siteUrl } = getCredentials();
  const accessToken = await getAccessToken(clientId, clientSecret, refreshToken);
  const encodedSite = encodeURIComponent(siteUrl);

  const res = await fetch(`${GSC_BASE}/sites/${encodedSite}/searchAnalytics/query`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ rowLimit: 100, ...body }),
  });

  const data = await res.json() as any;
  if (data.error) {
    throw new Error(`Google Search Console API error: ${data.error.message} (code ${data.error.code})`);
  }
  return data.rows || [];
}

function resolveDateRange(startDate?: string, endDate?: string): { startDate: string; endDate: string } {
  if (startDate && endDate) return { startDate, endDate };
  const end = new Date();
  const start = new Date(Date.now() - 28 * 86400_000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return { startDate: fmt(start), endDate: fmt(end) };
}

export async function fetchQueries(startDate?: string, endDate?: string) {
  const range = resolveDateRange(startDate, endDate);
  const rows = await gscQuery({ startDate: range.startDate, endDate: range.endDate, dimensions: ['query'], rowLimit: 100 });
  return rows.map((r: any) => ({
    query: r.keys[0],
    clicks: r.clicks,
    impressions: r.impressions,
    ctr: Math.round(r.ctr * 10000) / 100,
    position: Math.round(r.position * 10) / 10,
  }));
}

export async function fetchPages(startDate?: string, endDate?: string) {
  const range = resolveDateRange(startDate, endDate);
  const rows = await gscQuery({ startDate: range.startDate, endDate: range.endDate, dimensions: ['page'], rowLimit: 100 });
  return rows
    .sort((a: any, b: any) => b.clicks - a.clicks)
    .slice(0, 50)
    .map((r: any) => ({
      page: r.keys[0],
      clicks: r.clicks,
      impressions: r.impressions,
      ctr: Math.round(r.ctr * 10000) / 100,
      position: Math.round(r.position * 10) / 10,
    }));
}

export async function fetchDevices(startDate?: string, endDate?: string) {
  const range = resolveDateRange(startDate, endDate);
  const rows = await gscQuery({ startDate: range.startDate, endDate: range.endDate, dimensions: ['device'], rowLimit: 10 });
  return rows.map((r: any) => ({
    device: r.keys[0],
    clicks: r.clicks,
    impressions: r.impressions,
    ctr: Math.round(r.ctr * 10000) / 100,
    position: Math.round(r.position * 10) / 10,
  }));
}

export async function fetchOverlapWithGAds(startDate?: string, endDate?: string) {
  const { fetchKeywords } = await import('./googleAdsClient');

  const [gscQueriesResult, gadsKeywordsResult] = await Promise.allSettled([
    fetchQueries(startDate, endDate),
    fetchKeywords(startDate, endDate),
  ]);

  if (gscQueriesResult.status === 'rejected') throw gscQueriesResult.reason;
  const gscQueries = gscQueriesResult.value;
  // If Google Ads is unavailable, return empty overlap instead of crashing
  const gadsKeywords = gadsKeywordsResult.status === 'fulfilled' ? gadsKeywordsResult.value : [];

  const gadsTextSet = new Map<string, (typeof gadsKeywords)[0]>();
  for (const kw of gadsKeywords) {
    if (kw.text) gadsTextSet.set(kw.text.toLowerCase(), kw);
  }

  const overlap = gscQueries
    .filter(q => gadsTextSet.has(q.query.toLowerCase()))
    .map(q => {
      const gadsKw = gadsTextSet.get(q.query.toLowerCase())!;
      return {
        query: q.query,
        organicPosition: q.position,
        organicClicks: q.clicks,
        organicImpressions: q.impressions,
        paidCost: gadsKw.cost,
        paidRoas: gadsKw.roas,
        paidMatchType: gadsKw.matchType,
        cannibalizationRisk: q.position <= 3,
      };
    });

  return overlap;
}
