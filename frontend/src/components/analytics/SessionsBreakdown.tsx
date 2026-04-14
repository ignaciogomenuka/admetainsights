import { useState, useEffect } from 'react';
import {
  fetchTrafficSources,
  fetchSessionsByPlatform,
  fetchSessionsByCampaign,
  type TrafficSource,
  type SessionsByPlatform,
  type SessionsByCampaign,
} from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

function SessionTable<T extends { sessions: number }>({
  title,
  rows,
  nameKey,
  loading,
  error,
}: {
  title: string;
  rows: T[];
  nameKey: keyof T;
  loading: boolean;
  error: string | null;
}) {
  const max = rows.length > 0 ? Math.max(...rows.map(r => r.sessions)) : 1;
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4 flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-slate-300">{title}</h3>
      {loading && (
        <div className="space-y-2">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-24 h-3 bg-surface-elevated rounded animate-pulse" />
              <div className="flex-1 h-3 bg-surface-elevated rounded animate-pulse" />
              <div className="w-10 h-3 bg-surface-elevated rounded animate-pulse" />
            </div>
          ))}
        </div>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
      {!loading && !error && rows.length === 0 && (
        <p className="text-xs text-slate-500">No data</p>
      )}
      {!loading && !error && rows.length > 0 && (
        <div className="space-y-2">
          {rows.map((row, i) => {
            const name = String(row[nameKey]);
            return (
              <div key={i} className="flex items-center gap-3">
                <span className="w-28 text-xs text-slate-400 truncate flex-shrink-0" title={name}>
                  {name}
                </span>
                <div className="flex-1 bg-surface-elevated rounded-full h-1.5 overflow-hidden">
                  <div
                    className="h-1.5 rounded-full bg-brand"
                    style={{ width: `${(row.sessions / max) * 100}%` }}
                  />
                </div>
                <span className="w-12 text-right text-xs text-slate-400 flex-shrink-0">
                  {row.sessions.toLocaleString()}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function SessionsBreakdown() {
  const { toQueryParams } = useDateRange();
  const params = toQueryParams();

  const [platforms, setPlatforms] = useState<SessionsByPlatform[]>([]);
  const [platformLoading, setPlatformLoading] = useState(true);
  const [platformError, setPlatformError] = useState<string | null>(null);

  const [channels, setChannels] = useState<TrafficSource[]>([]);
  const [channelLoading, setChannelLoading] = useState(true);
  const [channelError, setChannelError] = useState<string | null>(null);

  const [campaigns, setCampaigns] = useState<SessionsByCampaign[]>([]);
  const [campaignLoading, setCampaignLoading] = useState(true);
  const [campaignError, setCampaignError] = useState<string | null>(null);

  useEffect(() => {
    setPlatformLoading(true);
    setPlatformError(null);
    fetchSessionsByPlatform(params)
      .then(setPlatforms)
      .catch(e => setPlatformError(e.message))
      .finally(() => setPlatformLoading(false));

    setChannelLoading(true);
    setChannelError(null);
    fetchTrafficSources(params)
      .then(setChannels)
      .catch(e => setChannelError(e.message))
      .finally(() => setChannelLoading(false));

    setCampaignLoading(true);
    setCampaignError(null);
    fetchSessionsByCampaign(params)
      .then(setCampaigns)
      .catch(e => setCampaignError(e.message))
      .finally(() => setCampaignLoading(false));
  }, [params]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <SessionTable
        title="Sessions by Platform"
        rows={platforms}
        nameKey="platform"
        loading={platformLoading}
        error={platformError}
      />
      <SessionTable
        title="Sessions by Channel Group"
        rows={channels}
        nameKey="channel"
        loading={channelLoading}
        error={channelError}
      />
      <SessionTable
        title="Sessions by Campaign"
        rows={campaigns}
        nameKey="campaign"
        loading={campaignLoading}
        error={campaignError}
      />
    </div>
  );
}
