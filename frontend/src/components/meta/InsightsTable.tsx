import { useState, useEffect } from 'react';
import { fetchMetaInsights, type MetaCampaignInsight } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

type SortKey = 'campaign_name' | 'spend' | 'impressions' | 'clicks' | 'ctr' | 'roas' | 'cost_per_purchase';

function RoasBadge({ roas }: { roas: number | null }) {
  if (roas === null) return <span className="text-slate-500">—</span>;
  const color = roas >= 3 ? 'text-green-400' : roas >= 1 ? 'text-yellow-400' : 'text-red-400';
  return <span className={color}>{roas}x</span>;
}

export default function InsightsTable() {
  const [data, setData] = useState<MetaCampaignInsight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('spend');
  const [sortAsc, setSortAsc] = useState(false);
  const { toQueryParams, startDate, endDate } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setLoading(true);
    fetchMetaInsights(params)
      .then(setData)
      .catch(e => setError(e.message || 'Failed to load insights'))
      .finally(() => setLoading(false));
  }, [params]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(a => !a);
    else { setSortKey(key); setSortAsc(false); }
  };

  const sorted = [...data].sort((a, b) => {
    const av = sortKey === 'campaign_name' ? a[sortKey] : Number(a[sortKey] ?? -Infinity);
    const bv = sortKey === 'campaign_name' ? b[sortKey] : Number(b[sortKey] ?? -Infinity);
    if (typeof av === 'string') return sortAsc ? av.localeCompare(bv as string) : (bv as string).localeCompare(av);
    return sortAsc ? (av as number) - (bv as number) : (bv as number) - (av as number);
  });

  const th = (label: string, key: SortKey) => (
    <th
      className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-200 whitespace-nowrap"
      onClick={() => handleSort(key)}
    >
      {label}{sortKey === key ? (sortAsc ? ' ↑' : ' ↓') : ''}
    </th>
  );

  if (error) return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4 text-sm text-red-400">{error}</div>
  );

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-surface-border">
        <h3 className="text-sm font-semibold text-slate-100">Campaign Insights</h3>
        <p className="text-xs text-slate-500 mt-0.5">{startDate} → {endDate}</p>
      </div>
      <div className="overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center h-32 text-slate-500 text-sm">Loading…</div>
        ) : sorted.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-slate-500 text-sm">No insights available</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-surface-elevated">
              <tr>
                {th('Campaign', 'campaign_name')}
                {th('Spend', 'spend')}
                {th('Impressions', 'impressions')}
                {th('Clicks', 'clicks')}
                {th('CTR', 'ctr')}
                {th('ROAS', 'roas')}
                {th('Cost/Purchase', 'cost_per_purchase')}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {sorted.map((c, i) => (
                <tr key={c.campaign_id ?? i} className="hover:bg-surface-elevated transition-colors">
                  <td className="px-3 py-2 text-slate-200 font-medium max-w-[200px] truncate" title={c.campaign_name}>{c.campaign_name}</td>
                  <td className="px-3 py-2 text-slate-300">${Number(c.spend).toFixed(2)}</td>
                  <td className="px-3 py-2 text-slate-300">{Number(c.impressions).toLocaleString()}</td>
                  <td className="px-3 py-2 text-slate-300">{Number(c.clicks).toLocaleString()}</td>
                  <td className="px-3 py-2 text-slate-300">{(Number(c.ctr) * 100).toFixed(2)}%</td>
                  <td className="px-3 py-2"><RoasBadge roas={c.roas} /></td>
                  <td className="px-3 py-2 text-slate-300">
                    {c.cost_per_purchase != null ? `$${c.cost_per_purchase.toFixed(2)}` : <span className="text-slate-500">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
