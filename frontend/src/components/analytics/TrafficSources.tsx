import { useState, useEffect } from 'react';
import { fetchTrafficSources, type TrafficSource } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

export default function TrafficSources() {
  const [data, setData] = useState<TrafficSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toQueryParams } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setLoading(true);
    fetchTrafficSources(params)
      .then(setData)
      .catch(e => setError(e.message || 'Failed to load traffic sources'))
      .finally(() => setLoading(false));
  }, [params]);

  const max = data.length > 0 ? Math.max(...data.map(d => d.sessions)) : 1;

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4">
      <h3 className="text-sm font-semibold text-slate-300 mb-3">Traffic Sources</h3>

      {error && (
        <p className="text-sm text-red-400">{error}</p>
      )}

      {loading && (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-20 h-3 bg-surface-elevated rounded animate-pulse" />
              <div className="flex-1 h-3 bg-surface-elevated rounded animate-pulse" />
              <div className="w-12 h-3 bg-surface-elevated rounded animate-pulse" />
            </div>
          ))}
        </div>
      )}

      {!loading && !error && (
        <div className="space-y-2">
          {data.map(row => (
            <div key={row.channel} className="flex items-center gap-3">
              <span className="w-20 text-xs text-slate-400 truncate flex-shrink-0">{row.channel}</span>
              <div className="flex-1 bg-surface-elevated rounded-full h-2 overflow-hidden">
                <div
                  className="h-2 rounded-full bg-brand"
                  style={{ width: `${(row.sessions / max) * 100}%` }}
                />
              </div>
              <span className="w-12 text-right text-xs text-slate-400 flex-shrink-0">
                {row.sessions.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
