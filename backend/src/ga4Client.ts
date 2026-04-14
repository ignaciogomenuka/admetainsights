import { BetaAnalyticsDataClient } from '@google-analytics/data';

let _client: BetaAnalyticsDataClient | null = null;

function getClient(): BetaAnalyticsDataClient {
  if (!_client) {
    const b64 = process.env.GOOGLE_APPLICATION_CREDENTIALS_B64;
    if (b64) {
      const credentials = JSON.parse(Buffer.from(b64, 'base64').toString('utf-8'));
      _client = new BetaAnalyticsDataClient({ credentials });
    } else {
      // local: uses GOOGLE_APPLICATION_CREDENTIALS file path
      _client = new BetaAnalyticsDataClient();
    }
  }
  return _client;
}

export function getPropertyId(): string {
  const id = process.env.GA4_PROPERTY_ID;
  if (!id) {
    throw new Error('GA4_PROPERTY_ID is not set. Add it to your .env file.');
  }
  return id;
}

export interface DateRange { startDate: string; endDate: string }

function resolveGA4Range(dr?: DateRange): { startDate: string; endDate: string } {
  if (dr) return dr;
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const today = new Date();
  return { startDate: fmt(new Date(today.getTime() - 30 * 86400_000)), endDate: fmt(today) };
}

function getPreviousPeriod(dr?: DateRange): { startDate: string; endDate: string } {
  const { startDate, endDate } = resolveGA4Range(dr);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const start = new Date(startDate);
  const end = new Date(endDate);
  const duration = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 86400_000);
  const prevStart = new Date(prevEnd.getTime() - duration);
  return { startDate: fmt(prevStart), endDate: fmt(prevEnd) };
}

function extractValue(row: any, index: number): string {
  return row.metricValues?.[index]?.value ?? '0';
}

function extractDimension(row: any, index: number): string {
  return row.dimensionValues?.[index]?.value ?? '';
}

async function runReport(params: object): Promise<any> {
  const client = getClient();
  try {
    // H-5: BetaAnalyticsDataClient.runReport returns [response, request, options]
    const result = await (client.runReport as Function)(params);
    return Array.isArray(result) ? result[0] : result;
  } catch (err: any) {
    throw new Error(`GA4 API error: ${err?.message ?? String(err)}`);
  }
}

export async function fetchOverview(dr?: DateRange): Promise<{
  sessions: number;
  users: number;
  bounceRate: number;
  conversionRate: number;
  activeUsers: number;
  newUsers: number;
  avgSessionDuration: number;
  addToCarts: number;
  delta: { activeUsers: number; newUsers: number; sessions: number; avgSessionDuration: number };
}> {
  const propertyId = getPropertyId();
  const metrics = [
    { name: 'activeUsers' },           // 0
    { name: 'newUsers' },              // 1
    { name: 'sessions' },              // 2
    { name: 'userEngagementDuration' },// 3
    { name: 'bounceRate' },            // 4
    { name: 'sessionConversionRate' }, // 5
    { name: 'addToCarts' },            // 6
  ];

  const [current, previous] = await Promise.all([
    runReport({ property: `properties/${propertyId}`, dateRanges: [resolveGA4Range(dr)], metrics }),
    runReport({ property: `properties/${propertyId}`, dateRanges: [getPreviousPeriod(dr)], metrics }),
  ]);

  const row = current.rows?.[0];
  const prev = previous.rows?.[0];

  const activeUsers = Number(extractValue(row, 0));
  const newUsers = Number(extractValue(row, 1));
  const sessions = Number(extractValue(row, 2));
  const engagementDuration = Number(extractValue(row, 3));
  const avgSessionDuration = sessions > 0 ? Math.round(engagementDuration / sessions) : 0;

  const pActiveUsers = Number(extractValue(prev, 0));
  const pNewUsers = Number(extractValue(prev, 1));
  const pSessions = Number(extractValue(prev, 2));
  const pEngagementDuration = Number(extractValue(prev, 3));
  const pAvgSessionDuration = pSessions > 0 ? Math.round(pEngagementDuration / pSessions) : 0;

  const pct = (curr: number, p: number) =>
    p === 0 ? 0 : Math.round(((curr - p) / p) * 1000) / 10;

  return {
    sessions,
    users: activeUsers,
    bounceRate: Math.round(Number(extractValue(row, 4)) * 10000) / 100,
    conversionRate: Math.round(Number(extractValue(row, 5)) * 10000) / 100,
    activeUsers,
    newUsers,
    avgSessionDuration,
    addToCarts: Number(extractValue(row, 6)),
    delta: {
      activeUsers: pct(activeUsers, pActiveUsers),
      newUsers: pct(newUsers, pNewUsers),
      sessions: pct(sessions, pSessions),
      avgSessionDuration: pct(avgSessionDuration, pAvgSessionDuration),
    },
  };
}

export async function fetchTrafficSources(dr?: DateRange): Promise<
  Array<{ channel: string; sessions: number }>
> {
  const propertyId = getPropertyId();
  const response = await runReport({
    property: `properties/${propertyId}`,
    dateRanges: [resolveGA4Range(dr)],
    dimensions: [{ name: 'sessionDefaultChannelGroup' }],
    metrics: [{ name: 'sessions' }],
    orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
  });

  return (response.rows ?? []).map((row: any) => ({
    channel: extractDimension(row, 0),
    sessions: Number(extractValue(row, 0)),
  }));
}

export async function fetchConversions(dr?: DateRange): Promise<{
  totalConversions: number;
  conversionRate: number;
}> {
  const propertyId = getPropertyId();
  const response = await runReport({
    property: `properties/${propertyId}`,
    dateRanges: [resolveGA4Range(dr)],
    metrics: [
      { name: 'conversions' },
      { name: 'sessionConversionRate' },
    ],
  });

  const row = response.rows?.[0];
  return {
    totalConversions: Number(extractValue(row, 0)),
    conversionRate: Math.round(Number(extractValue(row, 1)) * 10000) / 100,
  };
}

export async function fetchLandingPages(dr?: DateRange): Promise<
  Array<{ page: string; sessions: number; bounceRate: number }>
> {
  const propertyId = getPropertyId();
  const response = await runReport({
    property: `properties/${propertyId}`,
    dateRanges: [resolveGA4Range(dr)],
    dimensions: [{ name: 'landingPage' }],
    metrics: [
      { name: 'sessions' },
      { name: 'bounceRate' },
    ],
    orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
    limit: 20,
  });

  return (response.rows ?? []).map((row: any) => ({
    page: extractDimension(row, 0),
    sessions: Number(extractValue(row, 0)),
    bounceRate: Math.round(Number(extractValue(row, 1)) * 10000) / 100,
  }));
}

export async function fetchSessionsByPlatform(dr?: DateRange): Promise<
  Array<{ platform: string; sessions: number }>
> {
  const propertyId = getPropertyId();
  const response = await runReport({
    property: `properties/${propertyId}`,
    dateRanges: [resolveGA4Range(dr)],
    dimensions: [{ name: 'platform' }],
    metrics: [{ name: 'sessions' }],
    orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
  });
  return (response.rows ?? []).map((row: any) => ({
    platform: extractDimension(row, 0),
    sessions: Number(extractValue(row, 0)),
  }));
}

export async function fetchSessionsByCampaign(dr?: DateRange): Promise<
  Array<{ campaign: string; sessions: number }>
> {
  const propertyId = getPropertyId();
  const response = await runReport({
    property: `properties/${propertyId}`,
    dateRanges: [resolveGA4Range(dr)],
    dimensions: [{ name: 'sessionCampaignName' }],
    metrics: [{ name: 'sessions' }],
    orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
    limit: 25,
  });
  return (response.rows ?? []).map((row: any) => ({
    campaign: extractDimension(row, 0) || '(not set)',
    sessions: Number(extractValue(row, 0)),
  }));
}
