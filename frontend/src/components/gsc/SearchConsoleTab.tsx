import { useState, useEffect, useCallback } from 'react';
import { fetchGscQueries, streamGscInsights, type GscQuery } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';
import QueryTable from './QueryTable';
import PagesPanel from './PagesPanel';
import DevicesPanel from './DevicesPanel';
import OverlapAlert from './OverlapAlert';

function KpiCard({ label, value, sub, valueClass = 'text-slate-100' }: {
  label: string; value: string; sub?: string; valueClass?: string;
}) {
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4 flex flex-col gap-1">
      <span className="text-xs font-medium text-slate-500 uppercase tracking-widest">{label}</span>
      <span className={`text-2xl font-bold ${valueClass}`}>{value}</span>
      {sub && <span className="text-xs text-slate-600">{sub}</span>}
    </div>
  );
}

function InsightBtn({ onClick, loading, label }: { onClick: () => void; loading: boolean; label: string }) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brand/10 hover:bg-brand/20 border border-brand/30 text-brand text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {loading ? (
        <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
      ) : (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.347.346A3.99 3.99 0 0112 16.002a3.99 3.99 0 01-2.83-1.173l-.347-.346z" />
        </svg>
      )}
      {loading ? 'Analizando…' : label}
    </button>
  );
}

function InsightPanel({ text }: { text: string }) {
  if (!text) return null;
  return (
    <div className="mt-3 bg-surface-card border border-surface-border rounded-xl p-5 text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
      {text}
    </div>
  );
}

export default function SearchConsoleTab() {
  const [queries, setQueries] = useState<GscQuery[]>([]);
  const [kpiLoading, setKpiLoading] = useState(true);
  const [insightText, setInsightText] = useState('');
  const [insightStreaming, setInsightStreaming] = useState(false);
  const [rightTab, setRightTab] = useState<'pages' | 'devices'>('pages');
  const { toQueryParams } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setKpiLoading(true);
    fetchGscQueries(params)
      .then(setQueries)
      .catch(() => {})
      .finally(() => setKpiLoading(false));
  }, [params]);

  const totalClicks = queries.reduce((s, q) => s + q.clicks, 0);
  const totalImpressions = queries.reduce((s, q) => s + q.impressions, 0);
  const avgCtr = totalImpressions > 0
    ? (queries.reduce((s, q) => s + q.ctr * q.impressions, 0) / totalImpressions).toFixed(2)
    : '—';
  const avgPos = totalClicks > 0
    ? (queries.reduce((s, q) => s + q.position * q.clicks, 0) / totalClicks).toFixed(1)
    : '—';

  const posClass = (pos: string) => {
    const n = parseFloat(pos);
    if (isNaN(n)) return 'text-slate-100';
    return n <= 3 ? 'text-green-400' : n <= 10 ? 'text-yellow-400' : 'text-red-400';
  };

  const handleInsights = useCallback(() => {
    if (insightStreaming) return;
    setInsightText('');
    setInsightStreaming(true);
    streamGscInsights(
      {
        onTextDelta: c => setInsightText(p => p + c),
        onDone: () => setInsightStreaming(false),
        onError: () => setInsightStreaming(false),
      },
      params
    );
  }, [insightStreaming, params]);

  return (
    <div className="p-6 space-y-6">
      {/* KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Organic Clicks"
          value={kpiLoading ? '…' : totalClicks.toLocaleString()}
          sub="total across all queries"
        />
        <KpiCard
          label="Impressions"
          value={kpiLoading ? '…' : totalImpressions.toLocaleString()}
          sub="total search appearances"
        />
        <KpiCard
          label="Avg CTR"
          value={kpiLoading ? '…' : avgCtr === '—' ? '—' : `${avgCtr}%`}
          sub="weighted by impressions"
          valueClass={
            kpiLoading || avgCtr === '—'
              ? 'text-slate-100'
              : parseFloat(avgCtr) >= 3
              ? 'text-green-400'
              : 'text-slate-100'
          }
        />
        <KpiCard
          label="Avg Position"
          value={kpiLoading ? '…' : avgPos}
          sub="weighted by clicks"
          valueClass={kpiLoading || avgPos === '—' ? 'text-slate-100' : posClass(avgPos)}
        />
      </div>

      {/* Queries table + Pages/Devices panel */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3">
          <QueryTable />
        </div>

        <div className="lg:col-span-2 flex flex-col">
          {/* Tab switcher */}
          <div className="flex bg-surface-card border border-surface-border rounded-t-xl overflow-hidden flex-shrink-0">
            {(['pages', 'devices'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setRightTab(tab)}
                className={`flex-1 px-4 py-2.5 text-xs font-medium uppercase tracking-wider transition-colors ${
                  rightTab === tab
                    ? 'bg-brand/10 text-brand border-b-2 border-brand'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab === 'pages' ? 'Top Pages' : 'Devices'}
              </button>
            ))}
          </div>
          <div className="border border-t-0 border-surface-border rounded-b-xl overflow-hidden bg-surface-card flex-1">
            {rightTab === 'pages' ? <PagesPanel /> : <DevicesPanel />}
          </div>
        </div>
      </div>

      {/* Cannibalization */}
      <OverlapAlert />

      {/* AI Insights */}
      <div>
        <InsightBtn onClick={handleInsights} loading={insightStreaming} label="Analizar orgánico vs paid" />
        <InsightPanel text={insightText} />
      </div>
    </div>
  );
}
