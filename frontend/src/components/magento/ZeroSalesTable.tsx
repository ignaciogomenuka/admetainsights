import { useState, useEffect, useMemo } from 'react';
import { fetchZeroSalesReport, type ZeroSalesReport, type ZeroSalesProduct } from '../../api';
import { useLocalCache, formatCacheAge } from '../../hooks/useLocalCache';

const cache = useLocalCache<ZeroSalesReport>('zero-sales', 12);

type Mode = 'last-year' | 'all-time';

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4 text-brand" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
    </svg>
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
        Nunca vendidos
      </button>
    </div>
  );
}

function downloadCsv(products: ZeroSalesProduct[], period: { start: string; end: string }, mode: Mode) {
  const BOM = '\uFEFF';
  const title = mode === 'all-time'
    ? '# Productos NUNCA vendidos (historial completo)'
    : `# Productos sin ventas — ${period.start} al ${period.end}`;
  const headers = ['SKU', 'Nombre', 'Categoría', 'Tipo', 'Precio (ARS)', 'Estado', 'Fecha creación'];
  const rows = products.map(p => [
    p.sku,
    `"${p.name.replace(/"/g, '""')}"`,
    `"${p.category.replace(/"/g, '""')}"`,
    p.type,
    p.price.toFixed(2),
    p.status,
    p.createdAt.slice(0, 10),
  ]);

  const csv = BOM + [title, headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `productos-sin-ventas-${mode === 'all-time' ? 'nunca' : period.start + '-' + period.end}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const PAGE_SIZE = 50;

export default function ZeroSalesTable() {
  const [mode, setMode] = useState<Mode>('last-year');
  const [data, setData] = useState<ZeroSalesReport | null>(null);
  const [cachedAt, setCachedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'enabled' | 'disabled'>('enabled');
  const [filterCategory, setFilterCategory] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);

  // Load from localStorage on mount / mode change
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
    setPage(0);
    setSearch('');
    setFilterCategory('');
  }, [mode]);

  async function load(force = false) {
    if (force) cache.clear(mode);
    setLoading(true);
    setError(null);
    try {
      const result = await fetchZeroSalesReport(mode === 'all-time');
      cache.write(mode, result);
      setData(result);
      setCachedAt(Date.now());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const categories = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.products.map(p => p.category))).sort();
  }, [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.products.filter(p => {
      if (filterStatus !== 'all' && p.status !== filterStatus) return false;
      if (filterCategory && p.category !== filterCategory) return false;
      if (search) {
        const q = search.toLowerCase();
        return p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q);
      }
      return true;
    });
  }, [data, filterStatus, filterCategory, search]);

  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  const modeLabel = mode === 'all-time' ? 'nunca vendidos (historial completo)' : 'sin ventas en el último año';

  return (
    <div className="flex flex-col gap-4">
      {/* Mode toggle */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <ModeToggle mode={mode} onChange={setMode} />
        {cachedAt && data && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">Caché · {formatCacheAge(cachedAt)}</span>
            <button
              onClick={() => load(true)}
              className="text-xs text-slate-400 hover:text-slate-200 border border-surface-border hover:border-slate-500 px-2 py-1 rounded transition-colors"
            >
              Actualizar
            </button>
          </div>
        )}
      </div>

      {/* Not loaded yet */}
      {!data && !loading && !error && (
        <div className="bg-surface-card border border-surface-border rounded-xl p-6 flex flex-col items-center gap-3">
          <p className="text-sm text-slate-400 text-center">
            {mode === 'all-time'
              ? 'Productos del catálogo que nunca tuvieron ninguna venta en toda la historia del negocio.'
              : 'Productos del catálogo sin ventas en los últimos 12 meses.'}
          </p>
          <button
            onClick={() => load()}
            className="flex items-center gap-2 px-4 py-2 bg-brand hover:bg-brand-hover text-white text-sm font-medium rounded-lg transition-colors"
          >
            Analizar catálogo ({mode === 'all-time' ? 'historial completo' : 'último año'})
          </button>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="bg-surface-card border border-surface-border rounded-xl p-6 flex items-center justify-center gap-3 text-slate-400 text-sm">
          <Spinner />
          Descargando catálogo y cruzando con {mode === 'all-time' ? 'historial completo' : 'ventas del último año'}… 30-60 seg
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-surface-card border border-red-700/40 rounded-xl p-4 flex items-center justify-between">
          <p className="text-sm text-red-400">{error}</p>
          <button onClick={() => load(true)} className="text-xs text-slate-400 hover:text-slate-200 underline ml-4">Reintentar</button>
        </div>
      )}

      {/* Data */}
      {data && !loading && (
        <>
          {/* Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface-card border border-surface-border rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Total catálogo</p>
              <p className="text-2xl font-semibold text-slate-100">{data.totalCatalog.toLocaleString()}</p>
              <p className="text-xs text-slate-500">{data.enabledCatalog} habilitados</p>
            </div>
            <div className="bg-surface-card border border-red-700/30 rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{mode === 'all-time' ? 'Nunca vendidos' : 'Sin ventas'}</p>
              <p className="text-2xl font-semibold text-red-400">{data.zeroSalesCount.toLocaleString()}</p>
              <p className="text-xs text-slate-500">{Math.round((data.zeroSalesCount / data.totalCatalog) * 100)}% del catálogo</p>
            </div>
            <div className="bg-surface-card border border-yellow-700/30 rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Activos sin ventas</p>
              <p className="text-2xl font-semibold text-yellow-400">{data.zeroSalesEnabled.toLocaleString()}</p>
              <p className="text-xs text-slate-500">publicados sin conversión</p>
            </div>
            <div className="bg-surface-card border border-green-700/30 rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Con ventas</p>
              <p className="text-2xl font-semibold text-green-400">{(data.totalCatalog - data.zeroSalesCount).toLocaleString()}</p>
              <p className="text-xs text-slate-500">{Math.round(((data.totalCatalog - data.zeroSalesCount) / data.totalCatalog) * 100)}% del catálogo</p>
            </div>
          </div>

          {/* Filters + download */}
          <div className="bg-surface-card border border-surface-border rounded-xl p-3 flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Buscar SKU o nombre…"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(0); }}
              className="flex-1 min-w-[160px] px-3 py-1.5 bg-surface-base border border-surface-border rounded-lg text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-brand"
            />
            <select
              value={filterStatus}
              onChange={e => { setFilterStatus(e.target.value as typeof filterStatus); setPage(0); }}
              className="px-3 py-1.5 bg-surface-base border border-surface-border rounded-lg text-sm text-slate-300 outline-none focus:border-brand"
            >
              <option value="all">Todos los estados</option>
              <option value="enabled">Solo habilitados</option>
              <option value="disabled">Solo deshabilitados</option>
            </select>
            <select
              value={filterCategory}
              onChange={e => { setFilterCategory(e.target.value); setPage(0); }}
              className="px-3 py-1.5 bg-surface-base border border-surface-border rounded-lg text-sm text-slate-300 outline-none focus:border-brand max-w-[180px]"
            >
              <option value="">Todas las categorías</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <span className="text-xs text-slate-500">{filtered.length} productos</span>
            <button
              onClick={() => downloadCsv(filtered, data.period, mode)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-700 hover:bg-green-600 text-white text-xs font-medium rounded-lg transition-colors ml-auto"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Descargar Excel (CSV)
            </button>
          </div>

          {/* Table */}
          <div className="bg-surface-card border border-surface-border rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-surface-border bg-surface-elevated">
              <p className="text-xs text-slate-500">Productos {modeLabel} · {data.period.start} → {data.period.end}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-border">
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-500">SKU</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-500">Nombre</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-500">Categoría</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-500">Tipo</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium text-slate-500">Precio</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-500">Estado</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-500">Creado</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map(p => (
                    <tr key={p.sku} className="border-b border-surface-border/40 hover:bg-surface-elevated transition-colors">
                      <td className="px-4 py-2 font-mono text-xs text-slate-400">{p.sku}</td>
                      <td className="px-4 py-2 text-slate-200 max-w-[260px]">
                        <span className="truncate block" title={p.name}>{p.name}</span>
                      </td>
                      <td className="px-4 py-2 text-xs text-slate-500">{p.category}</td>
                      <td className="px-4 py-2 text-xs text-slate-500">{p.type}</td>
                      <td className="px-4 py-2 text-right text-slate-300">${p.price.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</td>
                      <td className="px-4 py-2">
                        <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${p.status === 'enabled' ? 'bg-yellow-900/40 text-yellow-400 border border-yellow-700/30' : 'bg-slate-800 text-slate-500 border border-slate-700/30'}`}>
                          {p.status === 'enabled' ? 'activo' : 'inactivo'}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-xs text-slate-600">{p.createdAt.slice(0, 10)}</td>
                    </tr>
                  ))}
                  {paged.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500 text-sm">
                        No hay productos con los filtros aplicados
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-surface-border">
                <span className="text-xs text-slate-500">
                  Página {page + 1} de {totalPages} · {filtered.length} resultados
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(0, p - 1))}
                    disabled={page === 0}
                    className="px-3 py-1 rounded text-xs text-slate-400 hover:text-slate-200 disabled:opacity-30 border border-surface-border hover:border-slate-500 transition-colors"
                  >
                    ← Anterior
                  </button>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                    disabled={page >= totalPages - 1}
                    className="px-3 py-1 rounded text-xs text-slate-400 hover:text-slate-200 disabled:opacity-30 border border-surface-border hover:border-slate-500 transition-colors"
                  >
                    Siguiente →
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
