import type { Conversation, ConversationDetail, StreamingToolCall } from './types';

export interface AnalyticsOverview {
  sessions: number;
  users: number;
  bounceRate: number;
  conversionRate: number;
  activeUsers: number;
  newUsers: number;
  avgSessionDuration: number;
  addToCarts: number;
  delta: { activeUsers: number; newUsers: number; sessions: number; avgSessionDuration: number };
}

export interface TrafficSource {
  channel: string;
  sessions: number;
}

export interface ConversionsData {
  totalConversions: number;
  conversionRate: number;
}

export interface LandingPage {
  page: string;
  sessions: number;
  bounceRate: number;
}

const BASE = '/api';

export async function login(email: string, password: string): Promise<void> {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
    credentials: 'include',
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || 'Login failed');
  }
}

export async function logout(): Promise<void> {
  await fetch(`${BASE}/auth/logout`, { method: 'POST', credentials: 'include' });
}

export async function checkAuth(): Promise<boolean> {
  const res = await fetch(`${BASE}/auth/me`, { credentials: 'include' });
  return res.ok;
}

export async function listConversations(): Promise<Conversation[]> {
  const res = await fetch(`${BASE}/conversations`);
  if (!res.ok) throw new Error('Failed to load conversations');
  return res.json();
}

export async function createConversation(): Promise<Conversation> {
  const res = await fetch(`${BASE}/conversations`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to create conversation');
  return res.json();
}

export async function getConversation(id: string): Promise<ConversationDetail> {
  const res = await fetch(`${BASE}/conversations/${id}`);
  if (!res.ok) throw new Error('Failed to load conversation');
  return res.json();
}

export async function deleteConversation(id: string): Promise<void> {
  await fetch(`${BASE}/conversations/${id}`, { method: 'DELETE' });
}

export async function renameConversation(id: string, title: string): Promise<void> {
  await fetch(`${BASE}/conversations/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title })
  });
}

export interface ChatStreamCallbacks {
  onTextDelta: (text: string) => void;
  onToolStart: (tool: Omit<StreamingToolCall, 'isLoading'> & { isLoading: true }) => void;
  onToolResult: (id: string, result: unknown, isError: boolean) => void;
  onTitleUpdate: (title: string) => void;
  onDone: (messageId: string) => void;
  onError: (message: string) => void;
}

export function streamChat(
  conversationId: string,
  content: string,
  callbacks: ChatStreamCallbacks
): () => void {
  const controller = new AbortController();

  fetch(`${BASE}/conversations/${conversationId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
    signal: controller.signal
  }).then(async (res) => {
    if (!res.ok || !res.body) {
      callbacks.onError('Request failed');
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      let eventName = '';
      for (const line of lines) {
        if (line.startsWith('event: ')) {
          eventName = line.slice(7).trim();
        } else if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            switch (eventName) {
              case 'text_delta':
                callbacks.onTextDelta(data.text);
                break;
              case 'tool_start':
                callbacks.onToolStart({ ...data, isLoading: true });
                break;
              case 'tool_result':
                callbacks.onToolResult(data.id, data.result, data.is_error ?? false);
                break;
              case 'title_update':
                callbacks.onTitleUpdate(data.title);
                break;
              case 'done':
                callbacks.onDone(data.messageId);
                break;
              case 'error':
                callbacks.onError(data.message);
                break;
            }
          } catch (e) {
            console.warn('[SSE] malformed JSON line:', line, e);
          }
        }
      }
    }
  }).catch((err) => {
    if (err.name !== 'AbortError') {
      callbacks.onError(err.message || 'Connection failed');
    }
  });

  return () => controller.abort();
}

export async function fetchAnalyticsOverview(params = ''): Promise<AnalyticsOverview> {
  const res = await fetch(`${BASE}/analytics/overview${params}`);
  if (!res.ok) throw new Error('Failed to load analytics overview');
  return res.json();
}

export async function fetchTrafficSources(params = ''): Promise<TrafficSource[]> {
  const res = await fetch(`${BASE}/analytics/traffic-sources${params}`);
  if (!res.ok) throw new Error('Failed to load traffic sources');
  return res.json();
}

export async function fetchConversions(params = ''): Promise<ConversionsData> {
  const res = await fetch(`${BASE}/analytics/conversions${params}`);
  if (!res.ok) throw new Error('Failed to load conversions');
  return res.json();
}

export async function fetchLandingPages(params = ''): Promise<LandingPage[]> {
  const res = await fetch(`${BASE}/analytics/landing-pages${params}`);
  if (!res.ok) throw new Error('Failed to load landing pages');
  return res.json();
}

export interface SessionsByPlatform {
  platform: string;
  sessions: number;
}

export interface SessionsByCampaign {
  campaign: string;
  sessions: number;
}

export async function fetchSessionsByPlatform(params = ''): Promise<SessionsByPlatform[]> {
  const res = await fetch(`${BASE}/analytics/sessions-by-platform${params}`);
  if (!res.ok) throw new Error('Failed to load sessions by platform');
  return res.json();
}

export async function fetchSessionsByCampaign(params = ''): Promise<SessionsByCampaign[]> {
  const res = await fetch(`${BASE}/analytics/sessions-by-campaign${params}`);
  if (!res.ok) throw new Error('Failed to load sessions by campaign');
  return res.json();
}

export interface InsightsStreamCallbacks {
  onTextDelta: (text: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

export interface GAdsCampaign {
  id: string;
  name: string;
  status: string;
  channel: string;
  impressions: number;
  clicks: number;
  cost: number;
  ctr: number;
  avgCpc: number;
  conversions: number;
  conversionsValue: number;
  roas: number | null;
}

export interface GAdsAdGroup {
  id: string;
  name: string;
  status: string;
  campaignId: string;
  campaignName: string;
  impressions: number;
  clicks: number;
  cost: number;
  ctr: number;
  avgCpc: number;
  conversions: number;
  conversionsValue: number;
  roas: number | null;
}

export interface GAdsKeyword {
  text: string;
  matchType: string;
  qualityScore: number | null;
  status: string;
  adGroupName: string;
  campaignName: string;
  impressions: number;
  clicks: number;
  cost: number;
  ctr: number;
  avgCpc: number;
  conversions: number;
  conversionsValue: number;
  roas: number | null;
}

export interface GAdsSearchTerm {
  searchTerm: string;
  status: string;
  campaignName: string;
  adGroupName: string;
  impressions: number;
  clicks: number;
  cost: number;
  ctr: number;
  avgCpc: number;
  conversions: number;
  suggestNegative: boolean;
}

export async function fetchGAdsCampaigns(params = ''): Promise<GAdsCampaign[]> {
  const res = await fetch(`${BASE}/gads/campaigns${params}`);
  if (!res.ok) throw new Error('Failed to load Google Ads campaigns');
  return res.json();
}

export async function fetchGAdsAdGroups(params = ''): Promise<GAdsAdGroup[]> {
  const res = await fetch(`${BASE}/gads/ad-groups${params}`);
  if (!res.ok) throw new Error('Failed to load Google Ads ad groups');
  return res.json();
}

export async function fetchGAdsKeywords(params = ''): Promise<GAdsKeyword[]> {
  const res = await fetch(`${BASE}/gads/keywords${params}`);
  if (!res.ok) throw new Error('Failed to load Google Ads keywords');
  return res.json();
}

export async function fetchGAdsSearchTerms(params = ''): Promise<GAdsSearchTerm[]> {
  const res = await fetch(`${BASE}/gads/search-terms${params}`);
  if (!res.ok) throw new Error('Failed to load Google Ads search terms');
  return res.json();
}

export function streamGAdsInsights(callbacks: InsightsStreamCallbacks, params = ''): () => void {
  const controller = new AbortController();

  fetch(`${BASE}/gads/insights${params}`, { signal: controller.signal }).then(async (res) => {
    if (!res.ok || !res.body) { callbacks.onError('Request failed'); return; }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      let eventName = '';
      for (const line of lines) {
        if (line.startsWith('event: ')) { eventName = line.slice(7).trim(); }
        else if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            if (eventName === 'text_delta') callbacks.onTextDelta(data.text);
            else if (eventName === 'done') callbacks.onDone();
            else if (eventName === 'error') callbacks.onError(data.message);
          } catch { /* skip */ }
        }
      }
    }
  }).catch(err => { if (err.name !== 'AbortError') callbacks.onError(err.message || 'Connection failed'); });

  return () => controller.abort();
}

export function streamAnalyticsInsights(callbacks: InsightsStreamCallbacks, params = ''): () => void {
  const controller = new AbortController();

  fetch(`${BASE}/analytics/insights${params}`, {
    signal: controller.signal,
  }).then(async (res) => {
    if (!res.ok || !res.body) {
      callbacks.onError('Request failed');
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      let eventName = '';
      for (const line of lines) {
        if (line.startsWith('event: ')) {
          eventName = line.slice(7).trim();
        } else if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            switch (eventName) {
              case 'text_delta':
                callbacks.onTextDelta(data.text);
                break;
              case 'done':
                callbacks.onDone();
                break;
              case 'error':
                callbacks.onError(data.message);
                break;
            }
          } catch (e) {
            console.warn('[SSE] malformed JSON line:', line, e);
          }
        }
      }
    }
  }).catch((err) => {
    if (err.name !== 'AbortError') {
      callbacks.onError(err.message || 'Connection failed');
    }
  });

  return () => controller.abort();
}

export interface GscQuery {
  query: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscPage {
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscDevice {
  device: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscOverlapItem {
  query: string;
  organicPosition: number;
  organicClicks: number;
  organicImpressions: number;
  paidCost: number;
  paidRoas: number | null;
  paidMatchType: string;
  cannibalizationRisk: boolean;
}

export async function fetchGscQueries(params = ''): Promise<GscQuery[]> {
  const res = await fetch(`${BASE}/gsc/queries${params}`);
  if (!res.ok) throw new Error('Failed to load GSC queries');
  return res.json();
}

export async function fetchGscPages(params = ''): Promise<GscPage[]> {
  const res = await fetch(`${BASE}/gsc/pages${params}`);
  if (!res.ok) throw new Error('Failed to load GSC pages');
  return res.json();
}

export async function fetchGscDevices(params = ''): Promise<GscDevice[]> {
  const res = await fetch(`${BASE}/gsc/devices${params}`);
  if (!res.ok) throw new Error('Failed to load GSC devices');
  return res.json();
}

export async function fetchGscOverlap(params = ''): Promise<GscOverlapItem[]> {
  const res = await fetch(`${BASE}/gsc/overlap${params}`);
  if (!res.ok) throw new Error('Failed to load GSC overlap');
  return res.json();
}

export function streamGscInsights(callbacks: InsightsStreamCallbacks, params = ''): () => void {
  const controller = new AbortController();

  fetch(`${BASE}/gsc/insights${params}`, { signal: controller.signal }).then(async (res) => {
    if (!res.ok || !res.body) { callbacks.onError('Request failed'); return; }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      let eventName = '';
      for (const line of lines) {
        if (line.startsWith('event: ')) { eventName = line.slice(7).trim(); }
        else if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            if (eventName === 'text_delta') callbacks.onTextDelta(data.text);
            else if (eventName === 'done') callbacks.onDone();
            else if (eventName === 'error') callbacks.onError(data.message);
          } catch { /* skip */ }
        }
      }
    }
  }).catch(err => { if (err.name !== 'AbortError') callbacks.onError(err.message || 'Connection failed'); });

  return () => controller.abort();
}

// ── Meta Ads ──────────────────────────────────────────────────────────────────

export interface MetaCampaign {
  id: string;
  name: string;
  status: string;
  objective: string;
  daily_budget?: string;
  lifetime_budget?: string;
}

export interface MetaCampaignInsight {
  campaign_id: string;
  campaign_name: string;
  impressions: string;
  clicks: string;
  spend: string;
  ctr: string;
  cpc: string;
  roas: number | null;
  cost_per_purchase: number | null;
}

export interface MetaAccountOverview {
  account: { name: string; currency: string; amount_spent: string };
  summary: {
    spend: string;
    impressions: string;
    clicks: string;
    ctr: string;
    roas: number | null;
    total_purchases: number;
    date_range: string;
  } | null;
  top_campaigns_by_spend: Array<{ campaign_name: string; spend: string; impressions: string; clicks: string }>;
}

export async function fetchMetaOverview(params = ''): Promise<MetaAccountOverview> {
  const res = await fetch(`${BASE}/meta/overview${params}`);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load Meta Ads overview');
  return res.json();
}

export async function fetchMetaCampaigns(params = ''): Promise<MetaCampaign[]> {
  const res = await fetch(`${BASE}/meta/campaigns${params}`);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load Meta campaigns');
  return res.json();
}

export async function fetchMetaInsights(params = ''): Promise<MetaCampaignInsight[]> {
  const res = await fetch(`${BASE}/meta/insights${params}`);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load Meta insights');
  return res.json();
}

export interface MetaAdSetInsight {
  adset_id: string;
  adset_name: string;
  campaign_id: string;
  campaign_name: string;
  impressions: string;
  clicks: string;
  spend: string;
  ctr: string;
  cpc: string;
  roas: number | null;
  cost_per_purchase: number | null;
}

export interface MetaAdInsight {
  ad_id: string;
  ad_name: string;
  adset_id: string;
  adset_name: string;
  impressions: string;
  clicks: string;
  spend: string;
  ctr: string;
  cpc: string;
  roas: number | null;
  cost_per_purchase: number | null;
}

export async function fetchMetaAdSets(campaignId: string, params = ''): Promise<MetaAdSetInsight[]> {
  const qs = params ? `${params}&campaign_id=${campaignId}` : `?campaign_id=${campaignId}`;
  const res = await fetch(`${BASE}/meta/adsets${qs}`);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load ad sets');
  return res.json();
}

export async function fetchMetaAds(adsetId: string, params = ''): Promise<MetaAdInsight[]> {
  const qs = params ? `${params}&adset_id=${adsetId}` : `?adset_id=${adsetId}`;
  const res = await fetch(`${BASE}/meta/ads${qs}`);
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load ads');
  return res.json();
}

export interface StrategyRecommendation {
  title: string;
  detail: string;
  priority: 'high' | 'medium' | 'low';
  channel: string;
}

export interface StrategyAnalysis {
  summary: string;
  quick_wins: StrategyRecommendation[];
  strategic_moves: StrategyRecommendation[];
  risks: StrategyRecommendation[];
}

export async function runStrategyAnalysis(params = ''): Promise<{ analysis: StrategyAnalysis; conversation_id: string }> {
  const res = await fetch(`${BASE}/strategy/analyze${params}`, { method: 'POST' });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || 'Strategy analysis failed');
  }
  return res.json();
}

// ── Magento / E-commerce ──────────────────────────────────────────────────────

export interface MagentoProductStat {
  sku: string;
  name: string;
  qtySold: number;
  revenue: number;
}

export interface MagentoOrder {
  id: number;
  incrementId: string;
  status: string;
  revenue: number;
  subtotal: number;
  tax: number;
  shipping: number;
  discount: number;
  itemsCount: number;
  qty: number;
  paymentMethod: string;
  customerId: number | null;
  customerEmail: string;
  customerType: 'new' | 'returning';
  createdAt: string;
}

export interface MagentoSalesSummary {
  totalOrders: number;
  completedOrders: number;
  completedRevenue: number;
  totalRevenue: number;
  avgOrderValue: number;
  avgCompletedOrderValue: number;
  newCustomers: number;
  returningCustomers: number;
  statusBreakdown: Record<string, number>;
  topProducts: MagentoProductStat[];
  recentOrders: MagentoOrder[];
  completionRate: number;
}

export async function fetchMagentoSummary(params = ''): Promise<MagentoSalesSummary> {
  const res = await fetch(`${BASE}/magento/summary${params}`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load Magento sales');
  return res.json();
}

export async function fetchMagentoOrders(params = ''): Promise<MagentoOrder[]> {
  const res = await fetch(`${BASE}/magento/orders${params}`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load Magento orders');
  return res.json();
}

export interface ProductSalesStat {
  sku: string;
  name: string;
  category: string;
  qtySold: number;
  revenue: number;
}

export interface CategoryStat {
  name: string;
  qtySold: number;
  revenue: number;
  uniqueProducts: number;
}

export interface MonthlyTrend {
  month: string;
  label: string;
  orders: number;
  revenue: number;
  avgTicket: number;
}

export interface YearlySalesAnalysis {
  period: { start: string; end: string };
  totalOrders: number;
  totalRevenue: number;
  avgTicket: number;
  minTicket: number;
  maxTicket: number;
  monthlyTrend: MonthlyTrend[];
  topProductsByQty: ProductSalesStat[];
  topProductsByRevenue: ProductSalesStat[];
  topCategories: CategoryStat[];
}

export interface ZeroSalesProduct {
  sku: string;
  name: string;
  price: number;
  category: string;
  type: string;
  status: string;
  createdAt: string;
}

export interface ZeroSalesReport {
  period: { start: string; end: string };
  totalCatalog: number;
  enabledCatalog: number;
  zeroSalesCount: number;
  zeroSalesEnabled: number;
  products: ZeroSalesProduct[];
}

export async function fetchYearlySalesAnalysis(allTime = false): Promise<YearlySalesAnalysis> {
  const qs = allTime ? '?allTime=true' : '';
  const res = await fetch(`${BASE}/magento/yearly-analysis${qs}`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load yearly analysis');
  return res.json();
}

export async function fetchZeroSalesReport(allTime = false): Promise<ZeroSalesReport> {
  const qs = allTime ? '?allTime=true' : '';
  const res = await fetch(`${BASE}/magento/zero-sales${qs}`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load zero-sales report');
  return res.json();
}

export interface WithSalesProduct {
  sku: string;
  name: string;
  price: number;
  category: string;
  type: string;
  status: string;
  createdAt: string;
  qtySold: number;
  revenue: number;
}

export interface WithSalesReport {
  period: { start: string; end: string };
  totalCatalog: number;
  withSalesCount: number;
  totalRevenue: number;
  totalQtySold: number;
  products: WithSalesProduct[];
}

export async function fetchWithSalesReport(allTime = false): Promise<WithSalesReport> {
  const qs = allTime ? '?allTime=true' : '';
  const res = await fetch(`${BASE}/magento/with-sales${qs}`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load with-sales report');
  return res.json();
}

// ── Dashboard metrics ──────────────────────────────────────────────────────────

export interface DashboardMonthStat {
  period: string;
  orders: number;
  revenue: number;
  avgTicket: number;
}

export interface DashboardMetrics {
  currentMonth: DashboardMonthStat;
  lastMonth: DashboardMonthStat;
  allTimeHigh: DashboardMonthStat;
  monthlyTrend: DashboardMonthStat[];
  vsLastMonth: { ordersChange: number; revenueChange: number; avgTicketChange: number };
  vsATH: { revenueProgress: number; ordersProgress: number };
}

export interface ProvinceData {
  province: string;
  orders: number;
  revenue: number;
}

export async function fetchDashboardMetrics(refresh = false): Promise<DashboardMetrics> {
  const url = refresh ? `${BASE}/magento/dashboard?refresh=true` : `${BASE}/magento/dashboard`;
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load dashboard metrics');
  return res.json();
}

export async function fetchDemandMap(): Promise<ProvinceData[]> {
  const res = await fetch(`${BASE}/magento/demand-map`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load demand map');
  return res.json();
}

// ── Calendar ──────────────────────────────────────────────────────────────────

export interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  event_type: string;
  product_category: string | null;
  start_date: string;
  end_date: string | null;
  budget_ars: number | null;
  status: string;
  color: string;
}

export async function fetchCalendarEvents(from?: string, to?: string): Promise<CalendarEvent[]> {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to)   params.set('to', to);
  const qs = params.toString() ? `?${params}` : '';
  const res = await fetch(`${BASE}/calendar${qs}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to load calendar events');
  return res.json();
}

export async function createCalendarEvent(input: Omit<CalendarEvent, 'id'>): Promise<CalendarEvent> {
  const res = await fetch(`${BASE}/calendar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error('Failed to create event');
  return res.json();
}

export async function updateCalendarEvent(id: string, input: Partial<Omit<CalendarEvent, 'id'>>): Promise<CalendarEvent> {
  const res = await fetch(`${BASE}/calendar/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error('Failed to update event');
  return res.json();
}

export async function deleteCalendarEvent(id: string): Promise<void> {
  await fetch(`${BASE}/calendar/${id}`, { method: 'DELETE', credentials: 'include' });
}

// ── ERP ───────────────────────────────────────────────────────────────────────

export interface ErpResumen {
  revenue: number;
  margen: number;
  margenPct: number;
  comprobantes: number;
  clientes: number;
  ticketPromedio: number;
  revenueChange: number;
  margenChange: number;
  comprobantesChange: number;
}

export interface ErpMensual {
  periodo: string;
  label: string;
  revenue: number;
  margen: number;
  margenPct: number;
  comprobantes: number;
}

export interface ErpVendedor {
  vendedor: string;
  revenue: number;
  margen: number;
  margenPct: number;
  comprobantes: number;
  clientes: number;
}

export interface ErpCategoria {
  agrupacion1: string;
  agrupacion2: string;
  revenue: number;
  margen: number;
  margenPct: number;
}

export async function fetchErpResumen(params = '', deposito = ''): Promise<ErpResumen> {
  const qs = [params.replace(/^\?/, ''), deposito ? `deposito=${deposito}` : ''].filter(Boolean).join('&');
  const res = await fetch(`${BASE}/erp/resumen${qs ? `?${qs}` : ''}`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
  return res.json();
}

export async function fetchErpMensual(deposito = ''): Promise<ErpMensual[]> {
  const qs = deposito ? `?deposito=${deposito}` : '';
  const res = await fetch(`${BASE}/erp/mensual${qs}`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
  return res.json();
}

export async function fetchErpVendedores(params = '', deposito = ''): Promise<ErpVendedor[]> {
  const qs = [params.replace(/^\?/, ''), deposito ? `deposito=${deposito}` : ''].filter(Boolean).join('&');
  const res = await fetch(`${BASE}/erp/vendedores${qs ? `?${qs}` : ''}`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
  return res.json();
}

export async function fetchErpCategorias(params = '', deposito = ''): Promise<ErpCategoria[]> {
  const qs = [params.replace(/^\?/, ''), deposito ? `deposito=${deposito}` : ''].filter(Boolean).join('&');
  const res = await fetch(`${BASE}/erp/categorias${qs ? `?${qs}` : ''}`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
  return res.json();
}

export interface ErpCanal {
  deposito: string;
  label: string;
  revenue: number;
  margen: number;
  margenPct: number;
  comprobantes: number;
  clientes: number;
}

export async function fetchErpCanales(): Promise<ErpCanal[]> {
  const res = await fetch(`${BASE}/erp/canales`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
  return res.json();
}

export interface ErpProvincia {
  provincia: string;
  revenue: number;
  margen: number;
  margenPct: number;
  comprobantes: number;
}

export async function fetchErpProvincias(params = '', deposito = ''): Promise<ErpProvincia[]> {
  const qs = [params.replace(/^\?/, ''), deposito ? `deposito=${deposito}` : ''].filter(Boolean).join('&');
  const res = await fetch(`${BASE}/erp/provincias${qs ? `?${qs}` : ''}`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
  return res.json();
}

// ── Inventory Intelligence ────────────────────────────────────────────────────

export type AbcClass = 'A' | 'B' | 'C';

export interface AbcCategory {
  name: string;
  revenue: number;
  qty: number;
  pct: number;
  cumPct: number;
  class: AbcClass;
}

export interface AbcArticle {
  article: string;
  category: string;
  revenue: number;
  qty: number;
  pct: number;
  cumPct: number;
  class: AbcClass;
}

export interface AbcResult {
  categories: AbcCategory[];
  articles: AbcArticle[];
  summary: {
    totalCategories: number;
    totalArticles: number;
    classA: number;
    classB: number;
    classC: number;
    classARevenuePct: number;
    periodMonths: number;
  };
}

export interface SeasonalityMonth {
  month: number;
  label: string;
  index: number;
  avgRevenue: number;
  signal: 'peak' | 'normal' | 'low';
}

export interface SeasonalityResult {
  indices: SeasonalityMonth[];
  currentMonth: SeasonalityMonth;
  overallMonthlyAvg: number;
  dataPointsPerMonth: number;
}

export interface VelocityArticle {
  article: string;
  category: string;
  qty30d: number;
  qty90d: number;
  qty12m: number;
  dailyAvg: number;
  velocityRatio: number;
  class: 'hot' | 'normal' | 'slow';
}

export interface VelocityResult {
  hot: VelocityArticle[];
  slow: VelocityArticle[];
  summary: {
    totalArticles: number;
    hotCount: number;
    slowCount: number;
    normalCount: number;
    avgDailyUnits: number;
  };
}

export async function fetchInventoryAbc(): Promise<AbcResult> {
  const res = await fetch(`${BASE}/inventory/abc`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
  return res.json();
}

export async function fetchInventorySeasonality(): Promise<SeasonalityResult> {
  const res = await fetch(`${BASE}/inventory/seasonality`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
  return res.json();
}

export async function fetchInventoryVelocity(): Promise<VelocityResult> {
  const res = await fetch(`${BASE}/inventory/velocity`, { credentials: 'include' });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
  return res.json();
}

export function streamMetaInsights(callbacks: InsightsStreamCallbacks, params = ''): () => void {
  const controller = new AbortController();

  fetch(`${BASE}/meta/insights-stream${params}`, { signal: controller.signal }).then(async (res) => {
    if (!res.ok || !res.body) { callbacks.onError('Request failed'); return; }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      let eventName = '';
      for (const line of lines) {
        if (line.startsWith('event: ')) { eventName = line.slice(7).trim(); }
        else if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            if (eventName === 'text_delta') callbacks.onTextDelta(data.text);
            else if (eventName === 'done') callbacks.onDone();
            else if (eventName === 'error') callbacks.onError(data.message);
          } catch { /* ignore parse errors */ }
        }
      }
    }
  }).catch(err => { if (err.name !== 'AbortError') callbacks.onError(err.message || 'Connection failed'); });

  return () => controller.abort();
}
