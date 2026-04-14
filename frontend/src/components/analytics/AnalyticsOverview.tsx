import { useState, useEffect } from 'react';
import { fetchAnalyticsOverview, type AnalyticsOverview } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

function fmt(n: number) { return n.toLocaleString(); }
function fmtDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function Delta({ value }: { value: number }) {
  if (value === 0) return <span className="text-xs text-slate-500">—</span>;
  const positive = value > 0;
  return (
    <span className={`text-xs font-medium ${positive ? 'text-green-400' : 'text-red-400'}`}>
      {positive ? '↑' : '↓'} {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function KpiCard({
  label, value, delta, loading,
}: { label: string; value: string; delta?: number; loading: boolean }) {
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4 flex flex-col gap-1">
      <span className="text-xs text-slate-500 uppercase tracking-wider">{label}</span>
      {loading ? (
        <div className="h-7 w-20 bg-surface-elevated rounded animate-pulse" />
      ) : (
        <span className="text-2xl font-semibold text-slate-100">{value}</span>
      )}
      {!loading && delta !== undefined && <Delta value={delta} />}
    </div>
  );
}

export default function AnalyticsOverview() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toQueryParams } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setLoading(true);
    fetchAnalyticsOverview(params)
      .then(setData)
      .catch(e => setError(e.message || 'Failed to load overview'))
      .finally(() => setLoading(false));
  }, [params]);

  if (error) {
    return (
      <div className="bg-surface-card border border-surface-border rounded-xl p-4 text-sm text-red-400">
        {error}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <KpiCard
        label="Active Users"
        value={data ? fmt(data.activeUsers) : '—'}
        delta={data?.delta.activeUsers}
        loading={loading}
      />
      <KpiCard
        label="New Users"
        value={data ? fmt(data.newUsers) : '—'}
        delta={data?.delta.newUsers}
        loading={loading}
      />
      <KpiCard
        label="Avg Engagement"
        value={data ? fmtDuration(data.avgSessionDuration) : '—'}
        delta={data?.delta.avgSessionDuration}
        loading={loading}
      />
      <KpiCard
        label="Sessions"
        value={data ? fmt(data.sessions) : '—'}
        delta={data?.delta.sessions}
        loading={loading}
      />
      <KpiCard
        label="Add to Cart"
        value={data ? fmt(data.addToCarts) : '—'}
        loading={loading}
      />
    </div>
  );
}
