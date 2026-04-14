import { useState, useEffect } from 'react';
import {
  fetchMetaInsights, fetchMetaAdSets, fetchMetaAds,
  type MetaCampaignInsight, type MetaAdSetInsight, type MetaAdInsight,
} from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

type Level = 'campaigns' | 'adsets' | 'ads';

interface Crumb { label: string; level: Level }

function RoasBadge({ roas }: { roas: number | null }) {
  if (roas === null) return <span className="text-slate-500">—</span>;
  const color = roas >= 3 ? 'text-green-400' : roas >= 1 ? 'text-yellow-400' : 'text-red-400';
  return <span className={color}>{roas}x</span>;
}

const cols = ['Name', 'Spend', 'Impressions', 'Clicks', 'CTR', 'CPC', 'ROAS', 'Cost/Purchase'];

function InsightsGrid<T extends { spend: string; impressions: string; clicks: string; ctr: string; cpc: string; roas: number | null; cost_per_purchase: number | null }>({
  rows, nameKey, onClick, loading,
}: {
  rows: T[];
  nameKey: keyof T;
  onClick?: (row: T) => void;
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-10 bg-surface-elevated rounded animate-pulse" />
        ))}
      </div>
    );
  }

  if (!rows.length) {
    return <p className="text-sm text-slate-500 py-4">No data available.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-surface-border">
            {cols.map(c => (
              <th key={c} className="px-3 py-2 text-left text-xs text-slate-500 font-medium uppercase tracking-wider first:pl-0">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={i}
              onClick={() => onClick?.(row)}
              className={`border-b border-surface-border/50 transition-colors ${onClick ? 'hover:bg-surface-elevated cursor-pointer' : ''}`}
            >
              <td className="px-3 py-2.5 text-slate-200 max-w-[200px] truncate first:pl-0" title={String(row[nameKey])}>
                {String(row[nameKey])}
              </td>
              <td className="px-3 py-2.5 text-slate-300">${Number(row.spend).toFixed(2)}</td>
              <td className="px-3 py-2.5 text-slate-300">{Number(row.impressions).toLocaleString()}</td>
              <td className="px-3 py-2.5 text-slate-300">{Number(row.clicks).toLocaleString()}</td>
              <td className="px-3 py-2.5 text-slate-300">{(Number(row.ctr) * 100).toFixed(2)}%</td>
              <td className="px-3 py-2.5 text-slate-300">${Number(row.cpc).toFixed(2)}</td>
              <td className="px-3 py-2.5"><RoasBadge roas={row.roas} /></td>
              <td className="px-3 py-2.5 text-slate-300">
                {row.cost_per_purchase !== null ? `$${row.cost_per_purchase.toFixed(2)}` : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function MetaDrilldown() {
  const { toQueryParams, startDate, endDate } = useDateRange();
  const params = toQueryParams();

  const [level, setLevel] = useState<Level>('campaigns');
  const [selectedCampaign, setSelectedCampaign] = useState<{ id: string; name: string } | null>(null);
  const [selectedAdSet, setSelectedAdSet] = useState<{ id: string; name: string } | null>(null);

  const [campaigns, setCampaigns] = useState<MetaCampaignInsight[]>([]);
  const [adsets, setAdsets] = useState<MetaAdSetInsight[]>([]);
  const [ads, setAds] = useState<MetaAdInsight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    if (level === 'campaigns') {
      fetchMetaInsights(params)
        .then(setCampaigns)
        .catch(e => setError(e.message))
        .finally(() => setLoading(false));
    } else if (level === 'adsets' && selectedCampaign) {
      fetchMetaAdSets(selectedCampaign.id, params)
        .then(setAdsets)
        .catch(e => setError(e.message))
        .finally(() => setLoading(false));
    } else if (level === 'ads' && selectedAdSet) {
      fetchMetaAds(selectedAdSet.id, params)
        .then(setAds)
        .catch(e => setError(e.message))
        .finally(() => setLoading(false));
    }
  }, [level, selectedCampaign, selectedAdSet, params]);

  const crumbs: Crumb[] = [{ label: 'Campaigns', level: 'campaigns' }];
  if (selectedCampaign) crumbs.push({ label: selectedCampaign.name, level: 'adsets' });
  if (selectedAdSet) crumbs.push({ label: selectedAdSet.name, level: 'ads' });

  function navigateTo(crumb: Crumb) {
    if (crumb.level === 'campaigns') {
      setSelectedCampaign(null);
      setSelectedAdSet(null);
    } else if (crumb.level === 'adsets') {
      setSelectedAdSet(null);
    }
    setLevel(crumb.level);
  }

  const title = level === 'campaigns' ? 'Campaign Insights'
    : level === 'adsets' ? 'Ad Set Insights'
    : 'Ad Insights';

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{startDate} → {endDate}</p>
        </div>
      </div>

      {/* Breadcrumb */}
      {crumbs.length > 1 && (
        <nav className="flex items-center gap-1 text-xs mb-4">
          {crumbs.map((crumb, i) => (
            <span key={crumb.level} className="flex items-center gap-1">
              {i > 0 && <span className="text-slate-600">›</span>}
              {i < crumbs.length - 1 ? (
                <button
                  onClick={() => navigateTo(crumb)}
                  className="text-brand hover:underline truncate max-w-[140px]"
                  title={crumb.label}
                >
                  {crumb.label}
                </button>
              ) : (
                <span className="text-slate-300 truncate max-w-[140px]" title={crumb.label}>
                  {crumb.label}
                </span>
              )}
            </span>
          ))}
        </nav>
      )}

      {error && <p className="text-sm text-red-400 mb-4">{error}</p>}

      {level === 'campaigns' && (
        <InsightsGrid
          rows={campaigns}
          nameKey="campaign_name"
          loading={loading}
          onClick={row => {
            setSelectedCampaign({ id: row.campaign_id, name: row.campaign_name });
            setLevel('adsets');
          }}
        />
      )}

      {level === 'adsets' && (
        <InsightsGrid
          rows={adsets}
          nameKey="adset_name"
          loading={loading}
          onClick={row => {
            setSelectedAdSet({ id: row.adset_id, name: row.adset_name });
            setLevel('ads');
          }}
        />
      )}

      {level === 'ads' && (
        <InsightsGrid<MetaAdInsight>
          rows={ads}
          nameKey="ad_name"
          loading={loading}
        />
      )}
    </div>
  );
}
