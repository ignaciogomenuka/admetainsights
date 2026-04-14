import { useState, useEffect } from 'react';
import { fetchGscDevices, type GscDevice } from '../../api';
import { useDateRange } from '../../context/DateRangeContext';

function posColor(p: number) {
  return p <= 3 ? 'text-green-400' : p <= 10 ? 'text-yellow-400' : 'text-red-400';
}

const DEVICE_LABEL: Record<string, string> = {
  DESKTOP: 'Desktop',
  MOBILE: 'Mobile',
  TABLET: 'Tablet',
};

const DEVICE_ICON: Record<string, JSX.Element> = {
  DESKTOP: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
        d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  ),
  MOBILE: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
        d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
  ),
  TABLET: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
        d="M12 18h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
  ),
};

const BAR_COLORS = ['bg-brand', 'bg-violet-500', 'bg-indigo-400'];

export default function DevicesPanel() {
  const [data, setData] = useState<GscDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toQueryParams } = useDateRange();
  const params = toQueryParams();

  useEffect(() => {
    setLoading(true);
    fetchGscDevices(params)
      .then(setData)
      .catch(e => setError(e.message || 'Failed to load devices'))
      .finally(() => setLoading(false));
  }, [params]);

  const totalClicks = data.reduce((s, d) => s + d.clicks, 0);
  const maxClicks = data.length > 0 ? Math.max(...data.map(d => d.clicks)) : 1;

  if (loading) return (
    <div className="flex items-center justify-center h-52 text-slate-500 text-sm">Loading…</div>
  );
  if (error) return (
    <div className="p-4 text-sm text-red-400">{error}</div>
  );
  if (data.length === 0) return (
    <div className="flex items-center justify-center h-52 text-slate-500 text-sm">No device data</div>
  );

  return (
    <div className="p-4 space-y-4">
      {/* Mini donut-like share bar at top */}
      <div className="flex h-2 rounded-full overflow-hidden gap-0.5">
        {data.map((d, i) => {
          const pct = totalClicks > 0 ? (d.clicks / totalClicks) * 100 : 0;
          return (
            <div
              key={i}
              className={`${BAR_COLORS[i % BAR_COLORS.length]} h-full transition-all duration-500`}
              style={{ width: `${pct}%` }}
              title={`${DEVICE_LABEL[d.device.toUpperCase()] ?? d.device}: ${pct.toFixed(1)}%`}
            />
          );
        })}
      </div>

      {/* Device cards */}
      {data.map((d, i) => {
        const key = d.device.toUpperCase();
        const label = DEVICE_LABEL[key] ?? d.device;
        const icon = DEVICE_ICON[key];
        const pct = totalClicks > 0 ? ((d.clicks / totalClicks) * 100).toFixed(1) : '0';
        const barWidth = Math.round((d.clicks / maxClicks) * 100);
        const barColor = BAR_COLORS[i % BAR_COLORS.length];

        return (
          <div key={i} className="rounded-xl border border-surface-border bg-surface-elevated/30 p-4">
            {/* Header row */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-slate-300">
                <span className={`${barColor.replace('bg-', 'text-')}`}>{icon}</span>
                <span className="text-sm font-semibold">{label}</span>
              </div>
              <span className={`text-sm font-bold ${barColor.replace('bg-', 'text-')}`}>{pct}%</span>
            </div>

            {/* Metrics grid */}
            <div className="grid grid-cols-3 gap-3 mb-3">
              <div>
                <p className="text-xs text-slate-600 mb-0.5">Clicks</p>
                <p className="text-sm font-semibold text-slate-200 tabular-nums">
                  {d.clicks.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-600 mb-0.5">CTR</p>
                <p className="text-sm font-semibold text-slate-200 tabular-nums">{d.ctr}%</p>
              </div>
              <div>
                <p className="text-xs text-slate-600 mb-0.5">Position</p>
                <p className={`text-sm font-semibold tabular-nums ${posColor(d.position)}`}>
                  {d.position}
                </p>
              </div>
            </div>

            {/* Click share bar */}
            <div className="h-1.5 bg-surface-elevated rounded-full overflow-hidden">
              <div
                className={`h-full ${barColor} rounded-full transition-all duration-500`}
                style={{ width: `${barWidth}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
