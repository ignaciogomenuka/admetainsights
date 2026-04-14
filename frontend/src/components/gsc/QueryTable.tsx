import { useState, useEffect, useMemo } from 'react';
import { fetchGscQueries, type GscQuery } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

type SortKey = keyof Pick<GscQuery, 'query' | 'clicks' | 'impressions' | 'ctr' | 'position'>;

function PositionBadge({ pos }: { pos: number }) {
  const cls =
    pos <= 3
      ? 'bg-green-900/50 text-green-400 ring-green-700/60'
      : pos <= 10
      ? 'bg-yellow-900/50 text-yellow-400 ring-yellow-700/60'
      : 'bg-red-900/50 text-red-400 ring-red-700/60';
  return (
    <span className={`inline-flex items-center justify-center w-11 h-6 rounded-md text-xs font-semibold ring-1 ${cls}`}>
      {pos}
    </span>
  );
}

function SortIcon({ active, asc }: { active: boolean; asc: boolean }) {
  if (!active) return <span className="text-slate-700 ml-0.5">↕</span>;
  return <span className="text-brand ml-0.5">{asc ? '↑' : '↓'}</span>;
}

export default function QueryTable() {
  const [data, setData] = useState<GscQuery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('clicks');
  const [sortAsc, setSortAsc] = useState(false);
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const { toQueryParams } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setLoading(true);
    setShowAll(false);
    fetchGscQueries(params)
      .then(setData)
      .catch(e => setError(e.message || 'Failed to load queries'))
      .finally(() => setLoading(false));
  }, [params]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(a => !a);
    else { setSortKey(key); setSortAsc(false); }
  };

  const filtered = useMemo(
    () => data.filter(q => q.query.toLowerCase().includes(search.toLowerCase())),
    [data, search]
  );

  const sorted = useMemo(
    () =>
      [...filtered].sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (typeof av === 'string')
          return sortAsc ? av.localeCompare(bv as string) : (bv as string).localeCompare(av);
        return sortAsc ? (av as number) - (bv as number) : (bv as number) - (av as number);
      }),
    [filtered, sortKey, sortAsc]
  );

  const maxClicks = useMemo(() => Math.max(...sorted.map(q => q.clicks), 1), [sorted]);
  const visible = showAll ? sorted : sorted.slice(0, 25);

  const Th = ({ label, k }: { label: string; k: SortKey }) => (
    <th
      onClick={() => handleSort(k)}
      className="px-3 py-2.5 text-left text-xs font-medium text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-200 whitespace-nowrap select-none"
    >
      <span className="inline-flex items-center">
        {label}
        <SortIcon active={sortKey === k} asc={sortAsc} />
      </span>
    </th>
  );

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-surface-border flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Organic Queries</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {loading ? 'Loading…' : `${sorted.length} queries`}
          </p>
        </div>
        <div className="relative">
          <svg
            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600"
            fill="none" viewBox="0 0 24 24" stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Filter queries…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 pr-3 py-1.5 text-xs bg-surface-elevated border border-surface-border rounded-lg text-slate-300 placeholder:text-slate-600 outline-none focus:ring-1 focus:ring-brand/50 w-44"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center h-48 text-slate-500 text-sm">Loading…</div>
        ) : error ? (
          <div className="p-4 text-sm text-red-400">{error}</div>
        ) : sorted.length === 0 ? (
          <div className="flex items-center justify-center h-48 text-slate-500 text-sm">No results</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-surface-elevated sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2.5 text-left text-xs font-medium text-slate-600 w-8">#</th>
                <Th label="Query" k="query" />
                <Th label="Clicks" k="clicks" />
                <Th label="Impr." k="impressions" />
                <Th label="CTR" k="ctr" />
                <Th label="Pos." k="position" />
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {visible.map((q, i) => {
                const barWidth = Math.round((q.clicks / maxClicks) * 100);
                return (
                  <tr key={i} className="hover:bg-surface-elevated/60 transition-colors">
                    <td className="px-3 py-2.5 text-xs text-slate-600 align-top pt-3.5">{i + 1}</td>
                    <td className="px-3 py-2 max-w-[200px]">
                      <div className="truncate text-slate-200 text-xs font-medium" title={q.query}>
                        {q.query}
                      </div>
                      <div className="mt-1.5 h-1 bg-surface-elevated rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brand/50 rounded-full"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-slate-200">
                      {q.clicks.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-400">
                      {q.impressions.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-400">{q.ctr}%</td>
                    <td className="px-3 py-2.5 text-right">
                      <PositionBadge pos={q.position} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Show more / less */}
      {!loading && !error && sorted.length > 25 && (
        <div className="px-4 py-2.5 border-t border-surface-border flex items-center justify-between">
          <span className="text-xs text-slate-600">
            Showing {showAll ? sorted.length : Math.min(25, sorted.length)} of {sorted.length}
          </span>
          <button
            onClick={() => setShowAll(v => !v)}
            className="text-xs text-brand hover:text-brand/80 transition-colors font-medium"
          >
            {showAll ? 'Show less ↑' : `Show all ${sorted.length} ↓`}
          </button>
        </div>
      )}
    </div>
  );
}
