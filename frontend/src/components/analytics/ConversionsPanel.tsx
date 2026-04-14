import { useState, useEffect } from 'react';
import { fetchConversions, type ConversionsData } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

export default function ConversionsPanel() {
  const [data, setData] = useState<ConversionsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toQueryParams } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setLoading(true);
    fetchConversions(params)
      .then(setData)
      .catch(e => setError(e.message || 'Failed to load conversions'))
      .finally(() => setLoading(false));
  }, [params]);

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4">
      <h3 className="text-sm font-semibold text-slate-300 mb-3">Conversions</h3>

      {error && (
        <p className="text-sm text-red-400">{error}</p>
      )}

      {loading && (
        <div className="flex gap-6">
          <div className="flex flex-col gap-1">
            <div className="h-3 w-24 bg-surface-elevated rounded animate-pulse" />
            <div className="h-8 w-16 bg-surface-elevated rounded animate-pulse" />
          </div>
          <div className="flex flex-col gap-1">
            <div className="h-3 w-24 bg-surface-elevated rounded animate-pulse" />
            <div className="h-8 w-16 bg-surface-elevated rounded animate-pulse" />
          </div>
        </div>
      )}

      {!loading && !error && data && (
        <div className="flex gap-6">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-slate-500 uppercase tracking-wider">Goal Completions</span>
            <span className="text-2xl font-semibold text-slate-100">
              {data.totalConversions.toLocaleString()}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-slate-500 uppercase tracking-wider">Conversion Rate</span>
            <span className="text-2xl font-semibold text-slate-100">
              {data.conversionRate.toFixed(1)}%
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
