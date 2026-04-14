import { useState, useEffect } from 'react';
import { fetchMetaOverview, type MetaAccountOverview } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface-elevated rounded-lg px-4 py-3">
      <div className="text-xs text-slate-500 mb-1">{label}</div>
      <div className="text-lg font-semibold text-slate-100">{value}</div>
    </div>
  );
}

function RoasBadge({ roas }: { roas: number | null }) {
  if (roas === null) return <span className="text-slate-500">—</span>;
  const color = roas >= 3 ? 'text-green-400' : roas >= 1 ? 'text-yellow-400' : 'text-red-400';
  return <span className={color}>{roas}x</span>;
}

export default function AccountOverview() {
  const [data, setData] = useState<MetaAccountOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toQueryParams, startDate, endDate } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setLoading(true);
    fetchMetaOverview(params)
      .then(setData)
      .catch(e => setError(e.message || 'Failed to load overview'))
      .finally(() => setLoading(false));
  }, [params]);

  if (error) return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4 text-sm text-red-400">{error}</div>
  );

  if (loading) return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4 flex items-center justify-center h-28 text-slate-500 text-sm">Loading…</div>
  );

  const s = data?.summary;

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-surface-border flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            {data?.account?.name || 'Meta Ads Account'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">{startDate} → {endDate}</p>
        </div>
        <span className="text-xs px-2 py-0.5 rounded bg-blue-900 text-blue-300">Meta Ads</span>
      </div>

      {s ? (
        <div className="p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label="Spend" value={`$${Number(s.spend).toFixed(2)}`} />
          <StatCard label="Impressions" value={Number(s.impressions).toLocaleString()} />
          <StatCard label="Clicks" value={Number(s.clicks).toLocaleString()} />
          <StatCard label="CTR" value={`${(Number(s.ctr) * 100).toFixed(2)}%`} />
          <div className="bg-surface-elevated rounded-lg px-4 py-3">
            <div className="text-xs text-slate-500 mb-1">ROAS</div>
            <div className="text-lg font-semibold"><RoasBadge roas={s.roas} /></div>
          </div>
          <StatCard label="Purchases" value={String(s.total_purchases)} />
        </div>
      ) : (
        <div className="p-4 text-sm text-slate-500">No summary data available</div>
      )}

      {data?.top_campaigns_by_spend && data.top_campaigns_by_spend.length > 0 && (
        <div className="border-t border-surface-border">
          <div className="px-4 py-2 text-xs font-medium text-slate-500 uppercase tracking-wider">Top campaigns by spend</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-elevated">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Campaign</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Spend</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Impressions</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Clicks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {data.top_campaigns_by_spend.map((c, i) => (
                  <tr key={i} className="hover:bg-surface-elevated transition-colors">
                    <td className="px-3 py-2 text-slate-200 font-medium max-w-[200px] truncate" title={c.campaign_name}>{c.campaign_name}</td>
                    <td className="px-3 py-2 text-slate-300">${Number(c.spend).toFixed(2)}</td>
                    <td className="px-3 py-2 text-slate-300">{Number(c.impressions).toLocaleString()}</td>
                    <td className="px-3 py-2 text-slate-300">{Number(c.clicks).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
