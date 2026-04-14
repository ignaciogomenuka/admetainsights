import { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  LabelList,
} from 'recharts';
import { fetchDashboardMetrics, fetchDemandMap } from '../../api';
import type { DashboardMetrics, ProvinceData } from '../../api';
import { LiveBadge } from '../ui/Badge';

const fmt = (n: number) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);

const fmtK = (n: number) => {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n}`;
};

const MONTH_LABELS: Record<string, string> = {
  '01': 'Ene', '02': 'Feb', '03': 'Mar', '04': 'Abr',
  '05': 'May', '06': 'Jun', '07': 'Jul', '08': 'Ago',
  '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dic',
};

function monthLabel(period: string): string {
  const [y, m] = period.split('-');
  return `${MONTH_LABELS[m] ?? m} ${y.slice(2)}`;
}

function Delta({ value }: { value: number }) {
  const up = value >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium px-1.5 py-0.5 rounded-full ${
      up ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
    }`}>
      {up ? (
        <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M7 14l5-5 5 5H7z" />
        </svg>
      ) : (
        <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M7 10l5 5 5-5H7z" />
        </svg>
      )}
      {Math.abs(value)}%
    </span>
  );
}

function ProgressBar({ value, label, color = '#2563eb' }: { value: number; label: string; color?: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-zinc-500">
        <span>{label}</span>
        <span className="font-medium font-tabular text-zinc-300">{value}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-zinc-700 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${Math.min(value, 100)}%`, background: color }}
        />
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub, change, children }: {
  label: string; value: string; sub?: string; change?: number; children?: React.ReactNode;
}) {
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-5 flex flex-col gap-3" data-testid="kpi-card">
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider leading-tight">{label}</p>
        {change !== undefined && <Delta value={change} />}
      </div>
      <div>
        <p className="text-2xl font-semibold text-zinc-100 leading-none font-tabular tracking-tight">{value}</p>
        {sub && <p className="text-xs text-zinc-600 mt-1.5">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs shadow-modal">
      <p className="text-zinc-300 font-medium mb-1.5">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="text-zinc-500">
          {p.name}:{' '}
          <span className="text-zinc-100 font-medium font-tabular">
            {p.dataKey === 'revenue' ? fmtK(p.value) : p.value}
          </span>
        </p>
      ))}
    </div>
  );
};

const ProvinceTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as ProvinceData;
  return (
    <div className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs shadow-modal">
      <p className="text-zinc-200 font-medium mb-1">{d.province}</p>
      <p className="text-zinc-500">Revenue: <span className="text-zinc-100 font-tabular">{fmtK(d.revenue)}</span></p>
      <p className="text-zinc-500">Órdenes: <span className="text-zinc-100 font-tabular">{d.orders}</span></p>
    </div>
  );
};

function ProvinceChart({ demand }: { demand: ProvinceData[] }) {
  const top = demand.slice(0, 10);
  const maxRev = Math.max(...top.map(d => d.revenue), 1);
  return (
    <ResponsiveContainer width="100%" height={340}>
      <BarChart
        data={top}
        layout="vertical"
        margin={{ top: 0, right: 64, left: 0, bottom: 0 }}
        barCategoryGap="28%"
      >
        <XAxis type="number" hide domain={[0, maxRev]} />
        <YAxis
          type="category"
          dataKey="province"
          width={140}
          tick={{ fontSize: 11, fill: '#a1a1aa' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v: string) => v.length > 18 ? v.slice(0, 17) + '…' : v}
        />
        <Tooltip content={<ProvinceTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
        <Bar dataKey="revenue" radius={[0, 3, 3, 0]}>
          {top.map((d, i) => (
            <Cell
              key={d.province}
              fill={i === 0 ? '#2563eb' : `rgba(37,99,235,${Math.max(0.25, 1 - i * 0.08).toFixed(2)})`}
            />
          ))}
          <LabelList
            dataKey="revenue"
            position="right"
            formatter={(v: unknown) => fmtK(Number(v))}
            style={{ fontSize: 10, fill: '#71717a', fontVariantNumeric: 'tabular-nums' }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-6" data-testid="dashboard-skeleton">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-36 bg-surface-card border border-surface-border rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="h-72 bg-surface-card border border-surface-border rounded-xl" />
        <div className="h-72 bg-surface-card border border-surface-border rounded-xl" />
      </div>
    </div>
  );
}

type ChartMode = 'revenue' | 'orders';

export default function DashboardHome() {
  const [metrics, setMetrics]               = useState<DashboardMetrics | null>(null);
  const [demand, setDemand]                 = useState<ProvinceData[]>([]);
  const [loading, setLoading]               = useState(true);
  const [refreshing, setRefreshing]         = useState(false);
  const [error, setError]                   = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<ChartMode>('revenue');

  const loadData = (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    Promise.all([fetchDashboardMetrics(refresh), fetchDemandMap()])
      .then(([m, d]) => {
        if (!m) throw new Error('El dashboard no devolvió datos');
        setMetrics(m);
        setDemand(d);
        setError(null);
      })
      .catch(err => setError(err?.message || 'Error al cargar el dashboard'))
      .finally(() => { setLoading(false); setRefreshing(false); });
  };

  useEffect(() => { loadData(); }, []);

  if (loading) return <Skeleton />;

  if (error !== null) {
    return (
      <div className="flex items-center justify-center py-24" data-testid="dashboard-error">
        <div className="text-center space-y-2">
          <p className="text-red-400 font-medium text-sm">Error al cargar el dashboard</p>
          <p className="text-zinc-600 text-xs">{error}</p>
          <button
            onClick={() => loadData()}
            className="mt-3 px-4 py-2 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-medium transition-colors"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  if (!metrics) return null;

  const { currentMonth, lastMonth, allTimeHigh, monthlyTrend, vsLastMonth, vsATH } = metrics;

  return (
    <div className="space-y-5" data-testid="dashboard-home">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-zinc-100 tracking-tight">Artística Rubens</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <LiveBadge label="Magento" />
          <button
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-200 bg-surface-card border border-surface-border rounded-lg px-3 py-1.5 transition-colors disabled:opacity-50"
          >
            <svg className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {refreshing ? 'Actualizando…' : 'Actualizar'}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" data-testid="kpi-grid">
        <KpiCard
          label="Revenue este mes"
          value={fmtK(currentMonth.revenue)}
          sub={`vs ${fmt(lastMonth.revenue)} mes anterior`}
          change={vsLastMonth.revenueChange}
        />
        <KpiCard
          label="Órdenes"
          value={String(currentMonth.orders)}
          sub={`vs ${lastMonth.orders} mes anterior`}
          change={vsLastMonth.ordersChange}
        />
        <KpiCard
          label="Ticket promedio"
          value={fmtK(currentMonth.avgTicket)}
          sub={`vs ${fmtK(lastMonth.avgTicket)} mes anterior`}
          change={vsLastMonth.avgTicketChange}
        />
        <KpiCard
          label="Progreso al ATH"
          value={`${vsATH.revenueProgress}%`}
          sub={`ATH: ${fmtK(allTimeHigh.revenue)} · ${monthLabel(allTimeHigh.period)}`}
        >
          <div className="space-y-2">
            <ProgressBar value={vsATH.revenueProgress} label="Revenue" color="#2563eb" />
            <ProgressBar value={vsATH.ordersProgress}  label="Órdenes" color="#7c3aed" />
          </div>
        </KpiCard>
      </div>

      {/* Province chart + Monthly chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5" data-testid="dashboard-charts">
        {/* Top provinces horizontal bar */}
        <div className="bg-surface-card border border-surface-border rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-zinc-200">Demanda por provincia</h2>
            <p className="text-xs text-zinc-600 mt-0.5">Top 10 · últimos 180 días</p>
          </div>
          {demand.length > 0
            ? <ProvinceChart demand={demand} />
            : <div className="flex items-center justify-center h-[340px] text-xs text-zinc-600">Sin datos de demanda</div>
          }
        </div>

        {/* Revenue chart */}
        <div className="bg-surface-card border border-surface-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-200">Evolución mensual</h2>
              <p className="text-xs text-zinc-600 mt-0.5">Últimos 24 meses</p>
            </div>
            <div className="flex rounded-lg overflow-hidden border border-surface-border text-xs">
              <button
                onClick={() => setChartMode('revenue')}
                className={`px-3 py-1.5 transition-colors ${chartMode === 'revenue' ? 'bg-brand text-white' : 'text-zinc-500 hover:text-zinc-200'}`}
              >
                Revenue
              </button>
              <button
                onClick={() => setChartMode('orders')}
                className={`px-3 py-1.5 transition-colors ${chartMode === 'orders' ? 'bg-brand text-white' : 'text-zinc-500 hover:text-zinc-200'}`}
              >
                Órdenes
              </button>
            </div>
          </div>

          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={monthlyTrend.map(m => ({ ...m, label: monthLabel(m.period) }))}
              margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
            >
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#71717a' }} tickLine={false} axisLine={false} interval={3} />
              <YAxis
                tick={{ fontSize: 10, fill: '#71717a' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={chartMode === 'revenue' ? (v) => fmtK(v) : String}
                width={chartMode === 'revenue' ? 48 : 30}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
              <Bar dataKey={chartMode} name={chartMode === 'revenue' ? 'Revenue' : 'Órdenes'} radius={[3, 3, 0, 0]}>
                {monthlyTrend.map((m) => {
                  const isCurrent = m.period === currentMonth.period;
                  const isATH     = m.period === allTimeHigh.period;
                  return (
                    <Cell key={m.period} fill={isCurrent ? '#2563eb' : isATH ? '#d97706' : '#3f3f46'} />
                  );
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>

          <div className="flex gap-4 mt-3 pt-3 border-t border-surface-border text-[10px] text-zinc-600">
            <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-blue-600" />Mes actual</div>
            <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-amber-600" />All-time high</div>
            <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-zinc-500" />Histórico</div>
          </div>
        </div>
      </div>

      {/* Alerts */}
      <div className="bg-surface-card border border-surface-border rounded-xl p-5">
        <h2 className="text-sm font-semibold text-zinc-200 mb-3">Alertas</h2>
        <div className="flex flex-wrap gap-2">
          {vsLastMonth.revenueChange < -20 && (
            <Alert type="warn" text={`Revenue cayó ${Math.abs(vsLastMonth.revenueChange)}% vs mes anterior`} />
          )}
          {vsLastMonth.revenueChange >= 0 && (
            <Alert type="ok" text={`Revenue +${vsLastMonth.revenueChange}% vs mes anterior`} />
          )}
          {vsLastMonth.ordersChange < -20 && (
            <Alert type="warn" text={`Órdenes -${Math.abs(vsLastMonth.ordersChange)}% vs mes anterior`} />
          )}
          {vsATH.revenueProgress < 30 && (
            <Alert type="warn" text={`Al ${vsATH.revenueProgress}% del all-time high`} />
          )}
          {vsATH.revenueProgress >= 80 && (
            <Alert type="ok" text={`Al ${vsATH.revenueProgress}% del ATH — récord cerca`} />
          )}
          {currentMonth.orders < 20 && (
            <Alert type="warn" text={`Solo ${currentMonth.orders} órdenes este mes`} />
          )}
          {demand.length > 0 && demand[0].orders > 0 && (
            <Alert type="info" text={`Mayor demanda: ${demand[0].province} (${demand[0].orders} órd.)`} />
          )}
        </div>
      </div>
    </div>
  );
}

function Alert({ type, text }: { type: 'ok' | 'warn' | 'info'; text: string }) {
  const cfg = {
    ok:   { dot: 'bg-emerald-400', text: 'text-emerald-300', bg: 'bg-emerald-500/[0.07] border-emerald-500/15' },
    warn: { dot: 'bg-amber-400',   text: 'text-amber-300',   bg: 'bg-amber-500/[0.07] border-amber-500/15'     },
    info: { dot: 'bg-blue-400',    text: 'text-blue-300',    bg: 'bg-blue-500/[0.07] border-blue-500/15'       },
  }[type];
  return (
    <div className={`flex items-start gap-2.5 px-3 py-2.5 rounded-lg border ${cfg.bg}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 mt-0.5 ${cfg.dot}`} />
      <p className={`text-xs leading-snug ${cfg.text}`}>{text}</p>
    </div>
  );
}
