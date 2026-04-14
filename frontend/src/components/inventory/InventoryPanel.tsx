import { useState, useEffect, useCallback } from 'react';
import {
  Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  Cell, ReferenceLine, ComposedChart, CartesianGrid,
} from 'recharts';
import {
  fetchInventoryAbc, fetchInventorySeasonality, fetchInventoryVelocity,
} from '../../api';
import type { AbcResult, SeasonalityResult, VelocityResult, AbcClass, VelocityArticle } from '../../api';

// ── Formatters ────────────────────────────────────────────────────────────────

const fmtM = (n: number) => {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n}`;
};

// ── Shared sub-components ─────────────────────────────────────────────────────

function KpiCard({ label, value, sub, accent }: {
  label: string; value: string; sub?: string; accent?: string;
}) {
  return (
    <div className="bg-surface-card border border-surface-border rounded-2xl p-5 flex flex-col gap-2">
      <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{label}</p>
      <p className={`text-2xl font-bold leading-none ${accent ?? 'text-slate-100'}`}>{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

const AbcBadge = ({ cls }: { cls: AbcClass }) => {
  const styles: Record<AbcClass, string> = {
    A: 'bg-emerald-500/20 text-emerald-400',
    B: 'bg-amber-500/20 text-amber-400',
    C: 'bg-rose-500/20 text-rose-400',
  };
  return (
    <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${styles[cls]}`}>
      {cls}
    </span>
  );
};

function SectionSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="bg-surface-card border border-surface-border rounded-2xl p-5 animate-pulse">
      <div className="h-4 w-32 bg-slate-800 rounded mb-4" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-6 bg-slate-800/60 rounded mb-2" />
      ))}
    </div>
  );
}

// ── ABC Section ───────────────────────────────────────────────────────────────

function AbcSection({ data }: { data: AbcResult }) {
  const [view, setView] = useState<'categories' | 'articles'>('categories');
  const items = view === 'categories' ? data.categories.slice(0, 12) : data.articles.slice(0, 15);
  const maxRevenue = Math.max(...items.map(i => i.revenue), 1);

  const abcColor: Record<AbcClass, string> = { A: '#10b981', B: '#f59e0b', C: '#f43f5e' };

  return (
    <div className="bg-surface-card border border-surface-border rounded-2xl p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-200">Clasificación ABC</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Últimos 12 meses · {view === 'categories' ? 'por línea' : 'por artículo'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-2 text-xs text-slate-500">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />A = 80%</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />B = 15%</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400 inline-block" />C = 5%</span>
          </div>
          <div className="flex gap-1">
            {(['categories', 'articles'] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  view === v ? 'bg-brand text-white' : 'bg-surface-elevated text-slate-400 hover:text-slate-200'
                }`}>
                {v === 'categories' ? 'Líneas' : 'Artículos'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        {items.map((item) => {
          const name = 'name' in item ? item.name : item.article;
          const cls  = item.class as AbcClass;
          return (
            <div key={name} className="flex items-center gap-3">
              <AbcBadge cls={cls} />
              <div className="w-36 text-xs text-slate-400 truncate flex-shrink-0" title={name}>{name}</div>
              <div className="flex-1 h-4 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${(item.revenue / maxRevenue) * 100}%`,
                    backgroundColor: abcColor[cls],
                    opacity: 0.7,
                  }}
                />
              </div>
              <div className="text-xs text-slate-300 w-14 text-right font-medium tabular-nums">{fmtM(item.revenue)}</div>
              <div className="text-xs text-slate-500 w-10 text-right tabular-nums">{item.pct.toFixed(1)}%</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Seasonality Section ───────────────────────────────────────────────────────

const SeasonTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const signal = payload[0]?.payload?.signal as string;
  const signalLabel: Record<string, string> = { peak: 'Temporada alta', low: 'Temporada baja', normal: 'Normal' };
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs shadow-xl">
      <p className="text-slate-300 font-medium mb-1">{label}</p>
      <p className="text-indigo-300">Índice: <span className="font-bold text-slate-100">{payload[0]?.value?.toFixed(2)}</span></p>
      <p className="text-slate-500 mt-0.5">{signalLabel[signal] ?? ''}</p>
      <p className="text-slate-500">Revenue prom: {fmtM(payload[0]?.payload?.avgRevenue)}</p>
    </div>
  );
};

function SeasonalitySection({ data }: { data: SeasonalityResult }) {
  const currentMonthNum = new Date().getMonth() + 1;
  const { signal, index } = data.currentMonth;

  const signalInfo: Record<string, { label: string; color: string }> = {
    peak:   { label: 'Mes de alta demanda', color: 'text-emerald-400' },
    low:    { label: 'Mes de baja demanda', color: 'text-rose-400' },
    normal: { label: 'Demanda normal',      color: 'text-slate-400' },
  };
  const info = signalInfo[signal] ?? signalInfo.normal;

  const barColor = (s: string) => s === 'peak' ? '#10b981' : s === 'low' ? '#f43f5e' : '#6366f1';

  return (
    <div className="bg-surface-card border border-surface-border rounded-2xl p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-200">Estacionalidad mensual</h2>
          <p className="text-xs text-slate-500 mt-0.5">Índice relativo al promedio mensual · últimos 24 meses</p>
        </div>
        <div className="text-right">
          <p className={`text-xs font-semibold ${info.color}`}>{info.label}</p>
          <p className="text-xs text-slate-500 mt-0.5">Índice actual: <span className="text-slate-300 font-medium">{index.toFixed(2)}</span></p>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={200}>
        <ComposedChart data={data.indices} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false}
            tickFormatter={v => v.toFixed(1)} domain={[0, 'auto']} width={30}
          />
          <Tooltip content={<SeasonTooltip />} />
          <ReferenceLine y={1} stroke="#475569" strokeDasharray="4 4" />
          <Bar dataKey="index" radius={[3, 3, 0, 0]}>
            {data.indices.map(entry => (
              <Cell
                key={entry.month}
                fill={barColor(entry.signal)}
                opacity={entry.month === currentMonthNum ? 1 : 0.55}
                stroke={entry.month === currentMonthNum ? '#fff' : 'transparent'}
                strokeWidth={entry.month === currentMonthNum ? 1.5 : 0}
              />
            ))}
          </Bar>
        </ComposedChart>
      </ResponsiveContainer>

      <div className="flex items-center justify-center gap-4 mt-2 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-emerald-400 inline-block" />Alta (≥ 1.1)</span>
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-indigo-400 inline-block" />Normal</span>
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-rose-400 inline-block" />Baja (≤ 0.9)</span>
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm border border-slate-400 inline-block" />Mes actual</span>
      </div>
    </div>
  );
}

// ── Velocity Section ──────────────────────────────────────────────────────────

function VelocityRow({ item, rank }: { item: VelocityArticle; rank: number }) {
  const isHot  = item.class === 'hot';
  const isSlow = item.class === 'slow';
  return (
    <tr className="hover:bg-surface-elevated/50 transition-colors">
      <td className="py-2.5 pr-3 text-xs text-slate-500 font-bold">{rank}</td>
      <td className="py-2.5 text-slate-200 max-w-[220px]">
        <span className="truncate block text-xs" title={item.article}>{item.article}</span>
        <span className="text-[10px] text-slate-500">{item.category}</span>
      </td>
      <td className="py-2.5 text-right text-slate-300 tabular-nums text-xs">{item.qty30d.toLocaleString('es-AR')}</td>
      <td className="py-2.5 text-right text-slate-300 tabular-nums text-xs">{item.qty90d.toLocaleString('es-AR')}</td>
      <td className="py-2.5 text-right text-xs tabular-nums">
        <span className={`font-semibold ${isHot ? 'text-emerald-400' : isSlow ? 'text-rose-400' : 'text-slate-400'}`}>
          {item.velocityRatio.toFixed(2)}x
        </span>
      </td>
    </tr>
  );
}

function VelocitySection({ data }: { data: VelocityResult }) {
  const [tab, setTab] = useState<'hot' | 'slow'>('hot');
  const items = tab === 'hot' ? data.hot.slice(0, 20) : data.slow.slice(0, 20);

  return (
    <div className="bg-surface-card border border-surface-border rounded-2xl p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-200">Velocidad de rotación</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ratio vs. promedio del catálogo · ventana 90 días
          </p>
        </div>
        <div className="flex gap-1">
          <button onClick={() => setTab('hot')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
              tab === 'hot' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-surface-elevated text-slate-400 hover:text-slate-200'
            }`}>
            Hot <span className="bg-emerald-500/30 text-emerald-300 rounded-full px-1.5 text-[10px]">{data.summary.hotCount}</span>
          </button>
          <button onClick={() => setTab('slow')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
              tab === 'slow' ? 'bg-rose-500/20 text-rose-400' : 'bg-surface-elevated text-slate-400 hover:text-slate-200'
            }`}>
            Slow movers <span className="bg-rose-500/30 text-rose-300 rounded-full px-1.5 text-[10px]">{data.summary.slowCount}</span>
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-slate-500 py-4 text-center">Sin artículos en esta categoría</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-surface-border">
                <th className="pb-2 text-left text-xs font-medium text-slate-500 uppercase tracking-wider w-6">#</th>
                <th className="pb-2 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Artículo</th>
                <th className="pb-2 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Uds 30d</th>
                <th className="pb-2 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Uds 90d</th>
                <th className="pb-2 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Ratio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border/50">
              {items.map((item, i) => (
                <VelocityRow key={`${item.article}-${i}`} item={item} rank={i + 1} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Main Panel ────────────────────────────────────────────────────────────────

export default function InventoryPanel() {
  const [abc,         setAbc]         = useState<AbcResult | null>(null);
  const [seasonality, setSeasonality] = useState<SeasonalityResult | null>(null);
  const [velocity,    setVelocity]    = useState<VelocityResult | null>(null);
  const [loading, setLoading]         = useState(true);
  const [error,   setError]           = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [a, s, v] = await Promise.all([
        fetchInventoryAbc(),
        fetchInventorySeasonality(),
        fetchInventoryVelocity(),
      ]);
      setAbc(a);
      setSeasonality(s);
      setVelocity(v);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-24 bg-surface-card border border-surface-border rounded-2xl" />)}
        </div>
        <SectionSkeleton rows={6} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionSkeleton rows={4} />
          <SectionSkeleton rows={4} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-950/50 border border-red-800/50 rounded-xl p-5 text-sm text-red-300">
        <p className="font-medium mb-1">Error al cargar el módulo de inventario</p>
        <p className="text-red-400/80">{error}</p>
        <button onClick={load} className="mt-3 px-3 py-1.5 bg-red-800/40 hover:bg-red-800/60 rounded-lg text-xs transition-colors">
          Reintentar
        </button>
      </div>
    );
  }

  if (!abc || !seasonality || !velocity) return null;

  return (
    <div className="space-y-6">

      {/* KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Artículos analizados"
          value={abc.summary.totalArticles.toLocaleString('es-AR')}
          sub={`${abc.summary.totalCategories} líneas · últimos 12 meses`}
        />
        <KpiCard
          label="Clase A"
          value={abc.summary.classA.toString()}
          sub={`~${abc.summary.classARevenuePct}% del revenue total`}
          accent="text-emerald-400"
        />
        <KpiCard
          label="Hot sellers"
          value={velocity.summary.hotCount.toString()}
          sub={`Rotación ≥ 2× promedio del catálogo`}
          accent="text-emerald-400"
        />
        <KpiCard
          label="Slow movers"
          value={velocity.summary.slowCount.toString()}
          sub={`Rotación ≤ 0.25× promedio · posible sobrestock`}
          accent="text-rose-400"
        />
      </div>

      {/* ABC Classification */}
      <AbcSection data={abc} />

      {/* Seasonality + Velocity side by side on large screens */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SeasonalitySection data={seasonality} />
        <VelocitySection data={velocity} />
      </div>

    </div>
  );
}
