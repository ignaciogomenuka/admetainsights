import { useState, useEffect } from 'react';
import { fetchGAdsSearchTerms, type GAdsSearchTerm } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

export default function SearchTermsTable() {
  const [data, setData] = useState<GAdsSearchTerm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toQueryParams, startDate, endDate } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setLoading(true);
    fetchGAdsSearchTerms(params)
      .then(setData)
      .catch(e => setError(e.message || 'Failed to load search terms'))
      .finally(() => setLoading(false));
  }, [params]);

  if (error) return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4 text-sm text-red-400">{error}</div>
  );

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-surface-border">
        <h3 className="text-sm font-semibold text-slate-100">Search Terms</h3>
        <p className="text-xs text-slate-500 mt-0.5">{startDate} → {endDate} · Flagged = potential negative keyword</p>
      </div>
      <div className="overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center h-32 text-slate-500 text-sm">Loading…</div>
        ) : data.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-slate-500 text-sm">No search terms found</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-surface-elevated">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Search Term</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Campaign</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Impressions</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Clicks</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">CTR</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Spend</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Conv.</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Flag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {data.map((st, i) => (
                <tr key={i} className={`hover:bg-surface-elevated transition-colors ${st.suggestNegative ? 'bg-orange-950/20' : ''}`}>
                  <td className="px-3 py-2 text-slate-200 max-w-[200px] truncate" title={st.searchTerm}>{st.searchTerm}</td>
                  <td className="px-3 py-2 text-slate-400 text-xs max-w-[120px] truncate" title={st.campaignName}>{st.campaignName}</td>
                  <td className="px-3 py-2 text-slate-300">{st.impressions.toLocaleString()}</td>
                  <td className="px-3 py-2 text-slate-300">{st.clicks.toLocaleString()}</td>
                  <td className="px-3 py-2 text-slate-300">{st.ctr}%</td>
                  <td className="px-3 py-2 text-slate-300">${st.cost.toFixed(2)}</td>
                  <td className="px-3 py-2 text-slate-300">{st.conversions}</td>
                  <td className="px-3 py-2">
                    {st.suggestNegative && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-orange-900 text-orange-300">Add negative</span>
                    )}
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
