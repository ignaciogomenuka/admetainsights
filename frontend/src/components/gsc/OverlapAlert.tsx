import { useState, useEffect } from 'react';
import { fetchGscOverlap, type GscOverlapItem } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

function RiskPill({ risk }: { risk: boolean }) {
  return risk ? (
    <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-red-900/60 text-red-300 font-medium ring-1 ring-red-700/50">
      <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
      High risk
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-yellow-900/40 text-yellow-300 ring-1 ring-yellow-700/50">
      Monitor
    </span>
  );
}

function ActionChip({ risk, pos }: { risk: boolean; pos: number }) {
  if (risk && pos <= 3) {
    return (
      <span className="text-xs text-red-300 bg-red-900/30 px-2 py-0.5 rounded-md ring-1 ring-red-800/40">
        Consider pausing paid
      </span>
    );
  }
  return (
    <span className="text-xs text-yellow-300 bg-yellow-900/30 px-2 py-0.5 rounded-md ring-1 ring-yellow-800/40">
      Watch for waste
    </span>
  );
}

export default function OverlapAlert() {
  const [data, setData] = useState<GscOverlapItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toQueryParams } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setLoading(true);
    fetchGscOverlap(params)
      .then(setData)
      .catch(e => setError(e.message || 'Failed to load overlap data'))
      .finally(() => setLoading(false));
  }, [params]);

  const highRisk = data.filter(d => d.cannibalizationRisk);
  const totalPaidWaste = highRisk.reduce((s, d) => s + d.paidCost, 0);

  return (
    <div className={`rounded-xl border overflow-hidden ${
      highRisk.length > 0
        ? 'bg-red-950/20 border-red-800/60'
        : 'bg-surface-card border-surface-border'
    }`}>
      {/* Header */}
      <div className="px-4 py-3 border-b border-surface-border flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          {highRisk.length > 0 && (
            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse flex-shrink-0" />
          )}
          <div>
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              Keyword Cannibalization
              {highRisk.length > 0 && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-red-900/60 text-red-300 ring-1 ring-red-700/50 font-medium">
                  {highRisk.length} high risk
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Queries ranking organically AND running as paid keywords
            </p>
          </div>
        </div>
        {highRisk.length > 0 && (
          <div className="text-right flex-shrink-0">
            <p className="text-xs text-slate-500">Est. avoidable spend</p>
            <p className="text-sm font-bold text-red-400">${totalPaidWaste.toFixed(2)}</p>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-4">
        {loading ? (
          <div className="flex items-center justify-center h-20 text-slate-500 text-sm">Loading…</div>
        ) : error ? (
          <p className="text-sm text-red-400">{error}</p>
        ) : data.length === 0 ? (
          <div className="flex items-center gap-2 text-green-400 text-sm">
            <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            No keyword cannibalization detected
          </div>
        ) : (
          <div className="space-y-2">
            {data.map((item, i) => (
              <div
                key={i}
                className="rounded-lg border border-surface-border bg-surface-elevated/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                {/* Left: query + organic data */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-sm text-slate-200 font-medium truncate">
                      "{item.query}"
                    </span>
                    <RiskPill risk={item.cannibalizationRisk} />
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                    <span>
                      Pos{' '}
                      <span className={`font-semibold ${
                        item.organicPosition <= 3 ? 'text-green-400' : 'text-yellow-400'
                      }`}>
                        {item.organicPosition}
                      </span>
                    </span>
                    <span className="text-slate-700">·</span>
                    <span>{item.organicClicks} organic clicks</span>
                    <span className="text-slate-700">·</span>
                    <span>{item.organicImpressions} impr.</span>
                  </div>
                </div>

                {/* Right: paid metrics + action */}
                <div className="flex items-center gap-3 flex-shrink-0 flex-wrap sm:flex-nowrap">
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Paid spend</p>
                    <p className="text-sm font-semibold text-slate-200">${item.paidCost.toFixed(2)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">ROAS</p>
                    <p className="text-sm font-semibold text-slate-200">
                      {item.paidRoas != null ? `${item.paidRoas}x` : 'N/A'}
                    </p>
                  </div>
                  <ActionChip risk={item.cannibalizationRisk} pos={item.organicPosition} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
