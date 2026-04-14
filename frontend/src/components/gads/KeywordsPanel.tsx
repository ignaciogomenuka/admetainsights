import { useState, useEffect } from 'react';
import { fetchGAdsKeywords, type GAdsKeyword } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

function QualityBadge({ score }: { score: number | null }) {
  if (score === null) return <span className="text-slate-500">—</span>;
  const color = score >= 7 ? 'bg-green-900 text-green-300' : score >= 4 ? 'bg-yellow-900 text-yellow-300' : 'bg-red-900 text-red-300';
  return <span className={`text-xs px-1.5 py-0.5 rounded ${color}`}>{score}/10</span>;
}

function KeywordRow({ kw }: { kw: GAdsKeyword }) {
  const isUnderperforming = kw.roas !== null && kw.roas < 1;
  return (
    <tr className={`hover:bg-surface-elevated transition-colors ${isUnderperforming ? 'bg-red-950/20' : ''}`}>
      <td className="px-3 py-2 text-slate-200 max-w-[160px] truncate" title={kw.text}>{kw.text}</td>
      <td className="px-3 py-2 text-slate-400 text-xs">{kw.matchType?.replace('_', ' ')}</td>
      <td className="px-3 py-2"><QualityBadge score={kw.qualityScore} /></td>
      <td className="px-3 py-2 text-slate-300">${kw.cost.toFixed(2)}</td>
      <td className="px-3 py-2">
        {kw.roas !== null
          ? <span className={kw.roas < 1 ? 'text-red-400' : kw.roas >= 3 ? 'text-green-400' : 'text-yellow-400'}>{kw.roas}x</span>
          : <span className="text-slate-500">—</span>}
      </td>
    </tr>
  );
}

export default function KeywordsPanel() {
  const [data, setData] = useState<GAdsKeyword[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'top' | 'bottom'>('top');
  const { toQueryParams, startDate, endDate } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setLoading(true);
    fetchGAdsKeywords(params)
      .then(setData)
      .catch(e => setError(e.message || 'Failed to load keywords'))
      .finally(() => setLoading(false));
  }, [params]);

  const withRoas = data.filter(k => k.roas !== null && k.cost > 0);
  const top10 = [...withRoas].sort((a, b) => (b.roas ?? 0) - (a.roas ?? 0)).slice(0, 10);
  const bottom10 = [...withRoas].sort((a, b) => (a.roas ?? 0) - (b.roas ?? 0)).slice(0, 10);
  const displayed = tab === 'top' ? top10 : bottom10;

  if (error) return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4 text-sm text-red-400">{error}</div>
  );

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-surface-border flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Keywords</h3>
          <p className="text-xs text-slate-500 mt-0.5">{startDate} → {endDate} · Red = ROAS &lt; 1x</p>
        </div>
        <div className="flex gap-1 text-xs">
          <button
            onClick={() => setTab('top')}
            className={`px-2 py-1 rounded ${tab === 'top' ? 'bg-brand text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >Top 10</button>
          <button
            onClick={() => setTab('bottom')}
            className={`px-2 py-1 rounded ${tab === 'bottom' ? 'bg-brand text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >Bottom 10</button>
        </div>
      </div>
      <div className="overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center h-32 text-slate-500 text-sm">Loading…</div>
        ) : displayed.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-slate-500 text-sm">No keyword data</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-surface-elevated">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Keyword</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Match</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">QS</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Spend</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {displayed.map((kw, i) => <KeywordRow key={i} kw={kw} />)}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
