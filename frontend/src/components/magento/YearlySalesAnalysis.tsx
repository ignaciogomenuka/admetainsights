import { useState, useEffect } from 'react';
import { fetchYearlySalesAnalysis, type YearlySalesAnalysis } from '../../api';
import { useLocalCache, formatCacheAge } from '../../hooks/useLocalCache';

const cache = useLocalCache<YearlySalesAnalysis>('yearly-analysis', 12);

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4 text-brand" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
    </svg>
  );
}

function Bar({ value, max, color = 'bg-brand' }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="h-1.5 bg-surface-border rounded-full overflow-hidden">
      <div className={`h-full ${color} rounded-full`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">{children}</p>;
}

type Mode = 'last-year' | 'all-time';

export default function YearlySalesAnalysisPanel() {
  const [mode, setMode] = useState<Mode>('last-year');
  const [data, setData] = useState<YearlySalesAnalysis | null>(null);
  const [cachedAt, setCachedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'qty' | 'revenue'>('revenue');

  // Load from localStorage cache on mount / mode change
  useEffect(() => {
    const entry = cache.read(mode);
    if (entry) {
      setData(entry.data);
      setCachedAt(entry.cachedAt);
      setError(null);
    } else {
      setData(null);
      setCachedAt(null);
    }
  }, [mode]);

  async function load(force = false) {
    if (force) cache.clear(mode);
    setLoading(true);
    setError(null);
    try {
      const result = await fetchYearlySalesAnalysis(mode === 'all-time');
      cache.write(mode, result);
      setData(result);
      setCachedAt(Date.now());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  if (!data && !loading && !error) {
    return (
      <div className="flex flex-col gap-4">
        <ModeToggle mode={mode} onChange={setMode} />
        <div className="bg-surface-card border border-surface-border rounded-xl p-6 flex flex-col items-center gap-3">
          <p className="text-sm text-slate-400">
            {mode === 'last-year'
              ? 'Ticket promedio, top productos y categorías del último año'
              : 'Análisis completo de toda la historia del negocio'}
          </p>
          <button
            onClick={() => load()}
            className="flex items-center gap-2 px-4 py-2 bg-brand hover:bg-brand-hover text-white text-sm font-medium rounded-lg transition-colors"
          >
            Cargar análisis {mode === 'all-time' ? '(historial completo)' : '(último año)'}
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <ModeToggle mode={mode} onChange={setMode} />
        <div className="bg-surface-card border border-surface-border rounded-xl p-6 flex items-center justify-center gap-3 text-slate-400 text-sm">
          <Spinner />
          Procesando {mode === 'all-time' ? 'historial completo' : 'último año'} de órdenes y catálogo… 20-60 seg
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <ModeToggle mode={mode} onChange={setMode} />
        <div className="bg-surface-card border border-red-700/40 rounded-xl p-4 flex items-center justify-between">
          <p className="text-sm text-red-400">{error}</p>
          <button onClick={() => load(true)} className="text-xs text-slate-400 hover:text-slate-200 underline">Reintentar</button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const maxMonthRevenue = Math.max(...data.monthlyTrend.map(m => m.revenue), 1);
  const topProducts = tab === 'revenue' ? data.topProductsByRevenue : data.topProductsByQty;
  const maxProdValue = tab === 'revenue'
    ? Math.max(...topProducts.map(p => p.revenue), 1)
    : Math.max(...topProducts.map(p => p.qtySold), 1);
  const maxCatRevenue = Math.max(...data.topCategories.map(c => c.revenue), 1);

  return (
    <div className="flex flex-col gap-6">
      {/* Mode toggle + cache status */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <ModeToggle mode={mode} onChange={setMode} />
        <div className="flex items-center gap-3">
          {cachedAt && (
            <span className="text-xs text-slate-500">
              Datos en caché · {formatCacheAge(cachedAt)}
            </span>
          )}
          <button
            onClick={() => load(true)}
            className="text-xs text-slate-400 hover:text-slate-200 border border-surface-border hover:border-slate-500 px-2 py-1 rounded transition-colors"
          >
            Actualizar
          </button>
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-card border border-green-700/40 rounded-xl p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Ticket Promedio</p>
          <p className="text-2xl font-semibold text-green-400">
            ${data.avgTicket.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">{data.totalOrders.toLocaleString()} órdenes · {data.period.start} → {data.period.end}</p>
        </div>
        <div className="bg-surface-card border border-surface-border rounded-xl p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Revenue Total</p>
          <p className="text-2xl font-semibold text-slate-100">
            ${data.totalRevenue.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
          </p>
        </div>
        <div className="bg-surface-card border border-surface-border rounded-xl p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Ticket Mínimo</p>
          <p className="text-2xl font-semibold text-slate-100">
            ${data.minTicket.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-surface-card border border-surface-border rounded-xl p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Ticket Máximo</p>
          <p className="text-2xl font-semibold text-slate-100">
            ${data.maxTicket.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Monthly trend */}
      <div className="bg-surface-card border border-surface-border rounded-xl p-4">
        <SectionTitle>Ticket promedio mensual</SectionTitle>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="border-b border-surface-border">
                <th className="text-left py-2 px-2 text-xs text-slate-500 font-medium">Mes</th>
                <th className="text-right py-2 px-2 text-xs text-slate-500 font-medium">Órdenes</th>
                <th className="text-right py-2 px-2 text-xs text-slate-500 font-medium">Revenue</th>
                <th className="py-2 px-2 text-xs text-slate-500 font-medium w-28">Barra</th>
                <th className="text-right py-2 px-2 text-xs text-slate-500 font-medium">Ticket Prom.</th>
              </tr>
            </thead>
            <tbody>
              {data.monthlyTrend.map(m => (
                <tr key={m.month} className="border-b border-surface-border/40">
                  <td className="py-2 px-2 text-slate-300 font-medium">{m.label}</td>
                  <td className="py-2 px-2 text-right text-slate-400">{m.orders}</td>
                  <td className="py-2 px-2 text-right text-slate-200">${m.revenue.toLocaleString('es-AR', { minimumFractionDigits: 0 })}</td>
                  <td className="py-2 px-2"><Bar value={m.revenue} max={maxMonthRevenue} color="bg-brand" /></td>
                  <td className={`py-2 px-2 text-right font-semibold ${m.avgTicket > data.avgTicket ? 'text-green-400' : 'text-slate-300'}`}>
                    ${m.avgTicket.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-600 mt-2">Verde = por encima del promedio general (${data.avgTicket.toLocaleString('es-AR', { minimumFractionDigits: 2 })})</p>
      </div>

      {/* Top products */}
      <div className="bg-surface-card border border-surface-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <SectionTitle>Top 20 productos más vendidos</SectionTitle>
          <div className="flex gap-1">
            {(['revenue', 'qty'] as const).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${tab === t ? 'bg-brand text-white' : 'text-slate-400 hover:text-slate-200'}`}
              >
                {t === 'revenue' ? 'Por revenue' : 'Por unidades'}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-surface-border">
                <th className="text-left py-2 px-2 text-xs text-slate-500 font-medium">#</th>
                <th className="text-left py-2 px-2 text-xs text-slate-500 font-medium">Producto</th>
                <th className="text-left py-2 px-2 text-xs text-slate-500 font-medium">Categoría</th>
                <th className="text-right py-2 px-2 text-xs text-slate-500 font-medium">Unidades</th>
                <th className="py-2 px-2 text-xs text-slate-500 font-medium w-24">Barra</th>
                <th className="text-right py-2 px-2 text-xs text-slate-500 font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {topProducts.map((p, i) => (
                <tr key={p.sku} className="border-b border-surface-border/40 hover:bg-surface-elevated">
                  <td className="py-2 px-2 text-slate-600 text-xs">{i + 1}</td>
                  <td className="py-2 px-2">
                    <p className="text-slate-200 truncate max-w-[240px]" title={p.name}>{p.name}</p>
                    <p className="text-xs text-slate-600">{p.sku}</p>
                  </td>
                  <td className="py-2 px-2 text-xs text-slate-500">{p.category || '—'}</td>
                  <td className="py-2 px-2 text-right text-slate-300">{p.qtySold}</td>
                  <td className="py-2 px-2">
                    <Bar value={tab === 'revenue' ? p.revenue : p.qtySold} max={maxProdValue} color="bg-green-500" />
                  </td>
                  <td className="py-2 px-2 text-right font-medium text-slate-100">
                    ${p.revenue.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top categories */}
      {data.topCategories.length > 0 && (
        <div className="bg-surface-card border border-surface-border rounded-xl p-4">
          <SectionTitle>Top categorías</SectionTitle>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-border">
                  <th className="text-left py-2 px-2 text-xs text-slate-500 font-medium">Categoría</th>
                  <th className="text-right py-2 px-2 text-xs text-slate-500 font-medium">Productos</th>
                  <th className="text-right py-2 px-2 text-xs text-slate-500 font-medium">Unidades</th>
                  <th className="py-2 px-2 text-xs text-slate-500 font-medium w-28">Barra</th>
                  <th className="text-right py-2 px-2 text-xs text-slate-500 font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {data.topCategories.map(c => (
                  <tr key={c.name} className="border-b border-surface-border/40 hover:bg-surface-elevated">
                    <td className="py-2 px-2 text-slate-200 font-medium">{c.name}</td>
                    <td className="py-2 px-2 text-right text-slate-400">{c.uniqueProducts}</td>
                    <td className="py-2 px-2 text-right text-slate-300">{c.qtySold}</td>
                    <td className="py-2 px-2"><Bar value={c.revenue} max={maxCatRevenue} color="bg-purple-500" /></td>
                    <td className="py-2 px-2 text-right font-semibold text-slate-100">
                      ${c.revenue.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                    </td>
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

function ModeToggle({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  return (
    <div className="flex gap-1 bg-surface-card border border-surface-border rounded-lg p-1 self-start">
      <button
        onClick={() => onChange('last-year')}
        className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${mode === 'last-year' ? 'bg-surface-elevated text-slate-100' : 'text-slate-500 hover:text-slate-300'}`}
      >
        Último año
      </button>
      <button
        onClick={() => onChange('all-time')}
        className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${mode === 'all-time' ? 'bg-surface-elevated text-slate-100' : 'text-slate-500 hover:text-slate-300'}`}
      >
        Historial completo
      </button>
    </div>
  );
}
