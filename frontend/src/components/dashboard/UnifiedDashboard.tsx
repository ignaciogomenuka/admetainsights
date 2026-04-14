import { useState, useEffect } from 'react';
import { useDateRange } from '../../context/DateRangeContext';
import {
  fetchMetaOverview,
  fetchGAdsCampaigns,
  fetchAnalyticsOverview,
  fetchGscQueries,
  fetchGscOverlap,
  fetchMagentoSummary,
  runStrategyAnalysis,
  type MetaAccountOverview,
  type GAdsCampaign,
  type AnalyticsOverview,
  type GscQuery,
  type GscOverlapItem,
  type MagentoSalesSummary,
  type StrategyAnalysis,
} from '../../api';
import StrategyReport from './StrategyReport';

type Status = 'loading' | 'ok' | 'pending' | 'error';

function StatusDot({ status }: { status: Status }) {
  const cls =
    status === 'ok'
      ? 'bg-green-400'
      : status === 'pending'
      ? 'bg-yellow-400'
      : status === 'loading'
      ? 'bg-slate-500 animate-pulse'
      : 'bg-red-400';
  return <span className={`inline-block w-2 h-2 rounded-full ${cls}`} />;
}

function SkeletonTile() {
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4 animate-pulse">
      <div className="h-3 bg-slate-700 rounded w-1/2 mb-3" />
      <div className="h-6 bg-slate-700 rounded w-3/4 mb-2" />
      <div className="h-3 bg-slate-700 rounded w-1/3" />
    </div>
  );
}

function ChannelTile({
  label,
  status,
  children,
}: {
  label: string;
  status: Status;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <StatusDot status={status} />
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">{label}</span>
      </div>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function FunnelStep({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
      <span className="text-lg font-semibold text-slate-100 truncate w-full text-center">{value}</span>
      <span className="text-xs text-slate-500 text-center leading-tight">{label}</span>
    </div>
  );
}

function FunnelArrow() {
  return (
    <div className="text-slate-600 text-lg font-light shrink-0 self-center">→</div>
  );
}

export default function UnifiedDashboard() {
  const { toQueryParams } = useDateRange();
  const params = toQueryParams();

  const [metaData, setMetaData] = useState<MetaAccountOverview | null>(null);
  const [metaStatus, setMetaStatus] = useState<Status>('loading');

  const [gadsData, setGadsData] = useState<GAdsCampaign[] | null>(null);
  const [gadsStatus, setGadsStatus] = useState<Status>('loading');
  const [gadsPending, setGadsPending] = useState(false);

  const [ga4Data, setGa4Data] = useState<AnalyticsOverview | null>(null);
  const [ga4Status, setGa4Status] = useState<Status>('loading');

  const [gscData, setGscData] = useState<GscQuery[] | null>(null);
  const [gscStatus, setGscStatus] = useState<Status>('loading');

  const [overlapData, setOverlapData] = useState<GscOverlapItem[]>([]);

  const [magentoData, setMagentoData] = useState<MagentoSalesSummary | null>(null);
  const [magentoStatus, setMagentoStatus] = useState<Status>('loading');

  const [strategyRunning, setStrategyRunning] = useState(false);
  const [strategyAnalysis, setStrategyAnalysis] = useState<StrategyAnalysis | null>(null);
  const [strategyError, setStrategyError] = useState<string | null>(null);

  const allLoaded =
    metaStatus !== 'loading' &&
    gadsStatus !== 'loading' &&
    ga4Status !== 'loading' &&
    gscStatus !== 'loading' &&
    magentoStatus !== 'loading';

  useEffect(() => {
    setMetaStatus('loading');
    setGadsStatus('loading');
    setGa4Status('loading');
    setGscStatus('loading');
    setMagentoStatus('loading');
    Promise.allSettled([
      fetchMetaOverview(params),
      fetchGAdsCampaigns(params),
      fetchAnalyticsOverview(params),
      fetchGscQueries(params),
      fetchGscOverlap(params),
      fetchMagentoSummary(params),
    ]).then(([metaResult, gadsResult, ga4Result, gscResult, overlapResult, magentoResult]) => {
      if (metaResult.status === 'fulfilled' && metaResult.value?.account) {
        setMetaData(metaResult.value);
        setMetaStatus('ok');
      } else {
        setMetaStatus('error');
      }

      if (gadsResult.status === 'fulfilled') {
        if (Array.isArray(gadsResult.value)) {
          setGadsData(gadsResult.value);
          setGadsStatus('ok');
        } else {
          setGadsStatus('error');
        }
      } else {
        const msg = gadsResult.reason?.message || '';
        if (msg.includes('502') || msg.toLowerCase().includes('not approved') || msg.toLowerCase().includes('pending')) {
          setGadsStatus('pending');
          setGadsPending(true);
        } else {
          setGadsStatus('error');
        }
      }

      if (ga4Result.status === 'fulfilled' && typeof ga4Result.value?.sessions === 'number') {
        setGa4Data(ga4Result.value);
        setGa4Status('ok');
      } else {
        setGa4Status('error');
      }

      if (gscResult.status === 'fulfilled' && Array.isArray(gscResult.value)) {
        setGscData(gscResult.value);
        setGscStatus('ok');
      } else {
        setGscStatus('error');
      }

      if (overlapResult.status === 'fulfilled' && Array.isArray(overlapResult.value)) {
        setOverlapData(overlapResult.value);
      }

      if (magentoResult.status === 'fulfilled' && typeof magentoResult.value?.totalOrders === 'number') {
        setMagentoData(magentoResult.value);
        setMagentoStatus('ok');
      } else {
        setMagentoStatus('error');
      }
    });
  }, [params]);

  const alerts: string[] = [];
  if (metaData?.top_campaigns_by_spend) {
    for (const c of metaData.top_campaigns_by_spend) {
      const roas = metaData.summary?.roas;
      if (roas !== undefined && roas !== null && roas < 1) {
        alerts.push(`Low ROAS: ${c.campaign_name}`);
        break;
      }
    }
  }
  if (!gadsPending && gadsData) {
    for (const c of gadsData) {
      if (c.roas !== null && c.roas < 1) {
        alerts.push(`Low ROAS (Google Ads): ${c.name}`);
      }
    }
  }
  for (const item of overlapData) {
    if (item.cannibalizationRisk) {
      alerts.push(`Cannibalization risk: ${item.query}`);
    }
  }

  const topGscQuery = gscData?.[0];
  const totalGscClicks = gscData ? gscData.reduce((s, q) => s + q.clicks, 0) : null;
  const totalGscImpressions = gscData ? gscData.reduce((s, q) => s + q.impressions, 0) : null;

  async function handleRunStrategy() {
    setStrategyRunning(true);
    setStrategyError(null);
    try {
      const result = await runStrategyAnalysis(params);
      setStrategyAnalysis(result.analysis);
    } catch (e: unknown) {
      setStrategyError(e instanceof Error ? e.message : 'Strategy analysis failed');
    } finally {
      setStrategyRunning(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 p-6 min-h-full">
      <div>
        <h2 className="text-lg font-semibold text-slate-100">Unified Dashboard</h2>
        <p className="text-sm text-slate-500 mt-0.5">All channels at a glance</p>
      </div>

      {/* Channel Health Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {metaStatus === 'loading' ? (
          <SkeletonTile />
        ) : (
          <ChannelTile label="Meta Ads" status={metaStatus}>
            {metaData?.summary ? (
              <div className="flex flex-col gap-1">
                <span className="text-xl font-semibold text-slate-100">
                  ${Number(metaData.summary.spend).toFixed(2)}
                </span>
                <span className="text-xs text-slate-500">
                  ROAS:{' '}
                  {metaData.summary.roas !== null ? (
                    <span className={metaData.summary.roas >= 1 ? 'text-green-400' : 'text-red-400'}>
                      {metaData.summary.roas}x
                    </span>
                  ) : (
                    '—'
                  )}
                </span>
              </div>
            ) : (
              <span className="text-sm text-slate-500">No data</span>
            )}
          </ChannelTile>
        )}

        {gadsStatus === 'loading' ? (
          <SkeletonTile />
        ) : (
          <ChannelTile label="Google Ads" status={gadsStatus}>
            {gadsPending ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-yellow-400 bg-yellow-900/30 border border-yellow-700/30 rounded px-2 py-1">
                Pending API approval
              </span>
            ) : gadsData && gadsData.length > 0 ? (
              <div className="flex flex-col gap-1">
                <span className="text-xl font-semibold text-slate-100">
                  ${gadsData[0].cost.toFixed(2)}
                </span>
                <span className="text-xs text-slate-500 truncate" title={gadsData[0].name}>
                  {gadsData[0].name}
                </span>
              </div>
            ) : (
              <span className="text-sm text-slate-500">No data</span>
            )}
          </ChannelTile>
        )}

        {ga4Status === 'loading' ? (
          <SkeletonTile />
        ) : (
          <ChannelTile label="GA4" status={ga4Status}>
            {ga4Data ? (
              <div className="flex flex-col gap-1">
                <span className="text-xl font-semibold text-slate-100">
                  {ga4Data.sessions?.toLocaleString() ?? '—'}
                </span>
                <span className="text-xs text-slate-500">
                  Bounce: {ga4Data.bounceRate != null ? ga4Data.bounceRate.toFixed(1) : '—'}%
                </span>
              </div>
            ) : (
              <span className="text-sm text-slate-500">No data</span>
            )}
          </ChannelTile>
        )}

        {gscStatus === 'loading' ? (
          <SkeletonTile />
        ) : (
          <ChannelTile label="Search Console" status={gscStatus}>
            {gscData && gscData.length > 0 ? (
              <div className="flex flex-col gap-1">
                <span className="text-xl font-semibold text-slate-100">
                  {totalGscClicks?.toLocaleString() ?? '—'}
                </span>
                <span className="text-xs text-slate-500">
                  Avg pos: {topGscQuery ? topGscQuery.position.toFixed(1) : '—'}
                </span>
              </div>
            ) : (
              <span className="text-sm text-slate-500">No data</span>
            )}
          </ChannelTile>
        )}

        {magentoStatus === 'loading' ? (
          <SkeletonTile />
        ) : (
          <ChannelTile label="Ventas Efectivas" status={magentoStatus}>
            {magentoData ? (
              <div className="flex flex-col gap-1">
                <span className="text-xl font-semibold text-green-400">
                  ${magentoData.completedRevenue.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                </span>
                <span className="text-xs text-slate-500">
                  {magentoData.completedOrders} orders · {magentoData.completionRate}% rate
                </span>
              </div>
            ) : (
              <span className="text-sm text-slate-500">No data</span>
            )}
          </ChannelTile>
        )}
      </div>

      {/* Funnel Row */}
      <div className="bg-surface-card border border-surface-border rounded-xl p-4">
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-4">Full Funnel · Impressions → Revenue</p>
        <div className="flex items-center gap-2 flex-wrap">
          <FunnelStep
            label="GSC Impressions"
            value={totalGscImpressions !== null ? totalGscImpressions.toLocaleString() : '—'}
          />
          <FunnelArrow />
          <FunnelStep
            label="GA4 Sessions"
            value={ga4Data?.sessions != null ? ga4Data.sessions.toLocaleString() : '—'}
          />
          <FunnelArrow />
          <FunnelStep
            label="Add to Cart"
            value={ga4Data?.addToCarts != null ? ga4Data.addToCarts.toLocaleString() : '—'}
          />
          <FunnelArrow />
          <FunnelStep
            label="Completed Orders"
            value={magentoData ? magentoData.completedOrders.toLocaleString() : '—'}
          />
          <FunnelArrow />
          <FunnelStep
            label="Ventas Efectivas"
            value={magentoData ? `$${magentoData.completedRevenue.toLocaleString('es-AR', { minimumFractionDigits: 0 })}` : '—'}
          />
        </div>
        {/* Cross-channel ROAS */}
        {magentoData && (metaData?.summary?.spend || (gadsData && gadsData.length > 0)) && (() => {
          const metaSpend = parseFloat(metaData?.summary?.spend ?? '0');
          const gadsSpend = gadsData ? gadsData.reduce((s, c) => s + c.cost, 0) : 0;
          const totalAdSpend = metaSpend + gadsSpend;
          const crossRoas = totalAdSpend > 0 ? Math.round((magentoData.completedRevenue / totalAdSpend) * 100) / 100 : null;
          if (!crossRoas) return null;
          return (
            <div className="mt-4 pt-4 border-t border-surface-border flex items-center gap-3">
              <span className="text-xs text-slate-500">Cross-channel ROAS (real sales):</span>
              <span className={`text-sm font-semibold ${crossRoas >= 2 ? 'text-green-400' : crossRoas >= 1 ? 'text-yellow-400' : 'text-red-400'}`}>
                {crossRoas}x
              </span>
              <span className="text-xs text-slate-600">(${magentoData.completedRevenue.toFixed(0)} revenue ÷ ${totalAdSpend.toFixed(0)} ad spend)</span>
            </div>
          );
        })()}
      </div>

      {/* Alerts Strip */}
      {allLoaded && alerts.length > 0 && (
        <div className="bg-surface-card border border-yellow-700/30 rounded-xl p-4">
          <p className="text-xs font-medium text-yellow-400 uppercase tracking-wider mb-3">Alerts</p>
          <ul className="flex flex-col gap-2">
            {alerts.map((alert, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                <span className="text-yellow-400 mt-0.5">⚠</span>
                {alert}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Strategy Analysis */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={handleRunStrategy}
            disabled={!allLoaded || strategyRunning}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
          >
            {strategyRunning && (
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
            )}
            {strategyRunning ? 'Analysing…' : 'Run strategy analysis'}
          </button>
          {!allLoaded && (
            <span className="text-xs text-slate-500">Loading channel data…</span>
          )}
        </div>

        {strategyError && (
          <div className="bg-surface-card border border-red-700/40 rounded-xl p-4 text-sm text-red-400">
            {strategyError}
          </div>
        )}

        {strategyAnalysis && <StrategyReport analysis={strategyAnalysis} />}
      </div>
    </div>
  );
}
