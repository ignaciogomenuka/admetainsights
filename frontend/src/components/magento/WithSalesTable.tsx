import { useState, useEffect, useMemo } from 'react';
import { fetchWithSalesReport, type WithSalesReport, type WithSalesProduct } from '../../api';
import { useLocalCache, formatCacheAge } from '../../hooks/useLocalCache';

const cache = useLocalCache<WithSalesReport>('with-sales', 12);

type Mode = 'last-year' | 'all-time';
type SortKey = 'revenue' | 'qtySold' | 'price' | 'name';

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
        Historial completo
      </button>
    </div>
  );
}

function SortButton({ label, sortKey, current, onSort }: {
  label: string; sortKey: SortKey; current: SortKey; onSort: (k: SortKey) => void;
}) {
  const active = current === sortKey;
  return (
    <button
      onClick={() => onSort(sortKey)}
      className={`flex items-center gap-1 text-xs font-medium transition-colors ${active ? 'text-brand' : 'text-slate-500 hover:text-slate-300'}`}
    >
      {label}
      {active && <span className="text-brand">↓</span>}
    </button>
  );
}

function downloadCsv(products: WithSalesProduct[], period: { start: string; end: string }, mode: Mode) {
  const BOM = '\uFEFF';
  const title = mode === 'all-time'
    ? '# Productos con ventas (historial completo)'
    : `# Productos con ventas — ${period.start} al ${period.end}`;
  const headers = ['SKU', 'Nombre', 'Categoría', 'Tipo', 'Precio (ARS)', 'Estado', 'Unidades vendidas', 'Revenue (ARS)', 'Fecha creación'];
  const rows = products.map(p => [
    p.sku,
    `"${p.name.replace(/"/g, '""')}"`,
    `"${p.category.replace(/"/g, '""')}"`,
    p.type,
    p.price.toFixed(2),
    p.status,
    p.qtySold,
    p.revenue.toFixed(2),
    p.createdAt.slice(0, 10),
  ]);

  const csv = BOM + [title, headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `productos-con-ventas-${mode === 'all-time' ? 'historico' : period.start + '-' + period.end}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const PAGE_SIZE = 50;

export default function WithSalesTable() {
  const [mode, setMode] = useState<Mode>('last-year');
  const [data, setData] = useState<WithSalesReport | null>(null);
  const [cachedAt, setCachedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('revenue');
  const [filterStatus, setFilterStatus] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [filterCategory, setFilterCategory] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);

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
      const result = await fetchWithSalesReport(mode === 'all-time');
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
    let list = data.products.filter(p => {
      if (filterStatus !== 'all' && p.status !== filterStatus) return false;
      if (filterCategory && p.category !== filterCategory) return false;
      if (search) {
        const q = search.toLowerCase();
        return p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q);
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name);
      return (b[sortKey] as number) - (a[sortKey] as number);
    });
    return list;
  }, [data, filterStatus, filterCategory, search, sortKey]);

  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  const filteredRevenue = filtered.reduce((s, p) => s + p.revenue, 0);
  const filteredQty = filtered.reduce((s, p) => s + p.qtySold, 0);
  const maxRevenue = filtered.length > 0 ? filtered[0]?.revenue ?? 1 : 1;

  return (
    <div className="flex flex-col gap-4">
      {/* Mode toggle + cache */}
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

      {/* Not loaded */}
      {!data && !loading && !error && (
        <div className="bg-surface-card border border-surface-border rounded-xl p-6 flex flex-col items-center gap-3">
          <p className="text-sm text-slate-400 text-center">
            {mode === 'all-time'
              ? 'Todos los productos del catálogo que tuvieron al menos una venta en toda la historia.'
              : 'Productos del catálogo con al menos una venta en el último año.'}
          </p>
          <button
            onClick={() => load()}
            className="flex items-center gap-2 px-4 py-2 bg-brand hover:bg-brand-hover text-white text-sm font-medium rounded-lg transition-colors"
          >
            Cargar productos con ventas ({mode === 'all-time' ? 'historial completo' : 'último año'})
          </button>
        </div>
      )}

      {loading && (
        <div className="bg-surface-card border border-surface-border rounded-xl p-6 flex items-center justify-center gap-3 text-slate-400 text-sm">
          <Spinner />
          Cruzando catálogo con {mode === 'all-time' ? 'historial completo' : 'ventas del último año'}… 30-60 seg
        </div>
      )}

      {error && (
        <div className="bg-surface-card border border-red-700/40 rounded-xl p-4 flex items-center justify-between">
          <p className="text-sm text-red-400">{error}</p>
          <button onClick={() => load(true)} className="text-xs text-slate-400 hover:text-slate-200 underline ml-4">Reintentar</button>
        </div>
      )}

      {data && !loading && (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface-card border border-green-700/40 rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Productos con ventas</p>
              <p className="text-2xl font-semibold text-green-400">{data.withSalesCount.toLocaleString()}</p>
              <p className="text-xs text-slate-500">{Math.round((data.withSalesCount / data.totalCatalog) * 100)}% del catálogo</p>
            </div>
            <div className="bg-surface-card border border-surface-border rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Revenue total</p>
              <p className="text-2xl font-semibold text-slate-100">
                ${data.totalRevenue.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
              </p>
            </div>
            <div className="bg-surface-card border border-surface-border rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Unidades vendidas</p>
              <p className="text-2xl font-semibold text-slate-100">{data.totalQtySold.toLocaleString()}</p>
            </div>
            <div className="bg-surface-card border border-surface-border rounded-xl p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Sin ventas</p>
              <p className="text-2xl font-semibold text-slate-400">
                {(data.totalCatalog - data.withSalesCount).toLocaleString()}
              </p>
              <p className="text-xs text-slate-500">{Math.round(((data.totalCatalog - data.withSalesCount) / data.totalCatalog) * 100)}% del catálogo</p>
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
              className="px-3 py-1.5 bg-surface-base border border-surface-border rounded-lg text-sm text-slate-300 outline-none"
            >
              <option value="all">Todos los estados</option>
              <option value="enabled">Solo habilitados</option>
              <option value="disabled">Solo deshabilitados</option>
            </select>
            <select
              value={filterCategory}
              onChange={e => { setFilterCategory(e.target.value); setPage(0); }}
              className="px-3 py-1.5 bg-surface-base border border-surface-border rounded-lg text-sm text-slate-300 outline-none max-w-[180px]"
            >
              <option value="">Todas las categorías</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <span className="text-xs text-slate-500">
              {filtered.length} productos · ${filteredRevenue.toLocaleString('es-AR', { minimumFractionDigits: 0 })} · {filteredQty.toLocaleString()} uds
            </span>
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
              <p className="text-xs text-slate-500">
                Productos con ventas · {mode === 'all-time' ? 'historial completo' : `${data.period.start} → ${data.period.end}`}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-border">
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-500">SKU</th>
                    <th className="px-4 py-2.5 text-left">
                      <SortButton label="Nombre" sortKey="name" current={sortKey} onSort={k => { setSortKey(k); setPage(0); }} />
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-500">Categoría</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium text-slate-500">Estado</th>
                    <th className="px-4 py-2.5 text-right">
                      <SortButton label="Precio" sortKey="price" current={sortKey} onSort={k => { setSortKey(k); setPage(0); }} />
                    </th>
                    <th className="px-4 py-2.5 text-right">
                      <SortButton label="Unidades" sortKey="qtySold" current={sortKey} onSort={k => { setSortKey(k); setPage(0); }} />
                    </th>
                    <th className="px-3 py-2.5 w-24 text-xs font-medium text-slate-500"></th>
                    <th className="px-4 py-2.5 text-right">
                      <SortButton label="Revenue" sortKey="revenue" current={sortKey} onSort={k => { setSortKey(k); setPage(0); }} />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map(p => (
                    <tr key={p.sku} className="border-b border-surface-border/40 hover:bg-surface-elevated transition-colors">
                      <td className="px-4 py-2 font-mono text-xs text-slate-400">{p.sku}</td>
                      <td className="px-4 py-2 max-w-[220px]">
                        <span className="text-slate-200 truncate block" title={p.name}>{p.name}</span>
                      </td>
                      <td className="px-4 py-2 text-xs text-slate-500">{p.category}</td>
                      <td className="px-4 py-2">
                        <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${p.status === 'enabled' ? 'bg-green-900/30 text-green-400 border border-green-700/30' : 'bg-slate-800 text-slate-500 border border-slate-700/30'}`}>
                          {p.status === 'enabled' ? 'activo' : 'inactivo'}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right text-slate-400 text-xs">
                        ${p.price.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-2 text-right text-slate-300 font-medium">{p.qtySold}</td>
                      <td className="px-3 py-2">
                        <div className="h-1.5 bg-surface-border rounded-full overflow-hidden">
                          <div
                            className="h-full bg-green-500 rounded-full"
                            style={{ width: `${Math.round((p.revenue / maxRevenue) * 100)}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-2 text-right font-semibold text-green-400">
                        ${p.revenue.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                      </td>
                    </tr>
                  ))}
                  {paged.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-500 text-sm">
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
