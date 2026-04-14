import { useState, useEffect } from 'react';
import { fetchGscPages, type GscPage } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

function posColor(p: number) {
  return p <= 3 ? 'text-green-400' : p <= 10 ? 'text-yellow-400' : 'text-red-400';
}

export default function PagesPanel() {
  const [data, setData] = useState<GscPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toQueryParams } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setLoading(true);
    fetchGscPages(params)
      .then(d => setData(d.slice(0, 15)))
      .catch(e => setError(e.message || 'Failed to load pages'))
      .finally(() => setLoading(false));
  }, [params]);

  const maxClicks = data.length > 0 ? Math.max(...data.map(p => p.clicks)) : 1;

  if (loading) return (
    <div className="flex items-center justify-center h-52 text-slate-500 text-sm">Loading…</div>
  );
  if (error) return (
    <div className="p-4 text-sm text-red-400">{error}</div>
  );
  if (data.length === 0) return (
    <div className="flex items-center justify-center h-52 text-slate-500 text-sm">No page data</div>
  );

  return (
    <div className="p-3 space-y-0.5 overflow-y-auto max-h-[520px]">
      {/* Column header */}
      <div className="flex items-center justify-between px-2 pb-2 border-b border-surface-border mb-1">
        <span className="text-xs text-slate-600 uppercase tracking-wider">Page</span>
        <div className="flex items-center gap-4">
          <span className="text-xs text-slate-600 uppercase tracking-wider w-12 text-right">CTR</span>
          <span className="text-xs text-slate-600 uppercase tracking-wider w-8 text-right">Pos</span>
        </div>
      </div>

      {data.map((p, i) => {
        const slug = p.page.replace(/^https?:\/\/[^/]+/, '') || '/';
        const barWidth = Math.round((p.clicks / maxClicks) * 100);
        return (
          <div
            key={i}
            className="rounded-lg px-2 py-2 hover:bg-surface-elevated/50 transition-colors group"
          >
            {/* Row 1: slug + CTR + position */}
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <a
                href={p.page}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-slate-300 hover:text-brand truncate flex-1 flex items-center gap-1 min-w-0"
                title={p.page}
              >
                <svg
                  className="w-3 h-3 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-slate-500"
                  fill="none" viewBox="0 0 24 24" stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
                <span className="truncate">{slug}</span>
              </a>
              <div className="flex items-center gap-4 flex-shrink-0">
                <span className="text-xs text-slate-400 w-12 text-right tabular-nums">{p.ctr}%</span>
                <span className={`text-xs font-semibold w-8 text-right tabular-nums ${posColor(p.position)}`}>
                  {p.position}
                </span>
              </div>
            </div>

            {/* Row 2: click bar + count */}
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-surface-elevated rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand rounded-full transition-all duration-500"
                  style={{ width: `${barWidth}%` }}
                />
              </div>
              <span className="text-xs text-slate-500 w-20 text-right tabular-nums flex-shrink-0">
                {p.clicks.toLocaleString()} clicks
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
