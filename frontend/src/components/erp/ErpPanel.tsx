import { useState, useEffect, useCallback } from 'react';
import {
  Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  Line, ComposedChart, CartesianGrid, Cell, LabelList,
  BarChart,
} from 'recharts';
import { useDateRange } from '../../context/DateRangeContext';
import {
  fetchErpResumen, fetchErpMensual, fetchErpVendedores,
  fetchErpCategorias, fetchErpCanales, fetchErpProvincias,
} from '../../api';
import type {
  ErpResumen, ErpMensual, ErpVendedor, ErpCategoria,
  ErpCanal, ErpProvincia,
} from '../../api';

// ── Formatters ────────────────────────────────────────────────────────────────

const fmtARS = (n: number) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);

const fmtM = (n: number) => {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n}`;
};

const fmtPct = (n: number) => `${n.toFixed(1)}%`;

// ── Canal config ──────────────────────────────────────────────────────────────

const CANAL_COLORS: Record<string, string> = {
  COR: '#2563eb',
  SAN: '#7c3aed',
  ECO: '#10b981',
  FER: '#f59e0b',
  '':  '#52525b',
};

// ── Sub-components ────────────────────────────────────────────────────────────

function ChangeChip({ value }: { value: number }) {
  if (value === 0) return null;
  const up = value > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium px-1.5 py-0.5 rounded-full ${
      up ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'
    }`}>
      {up ? (
        <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 24 24"><path d="M7 14l5-5 5 5H7z" /></svg>
      ) : (
        <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 24 24"><path d="M7 10l5 5 5-5H7z" /></svg>
      )}
      {Math.abs(value)}%
    </span>
  );
}

function KpiCard({ label, value, sub, change }: {
  label: string; value: string; sub?: string; change?: number;
}) {
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider leading-tight">{label}</p>
        {change !== undefined && <ChangeChip value={change} />}
      </div>
      <div>
        <p className="text-2xl font-semibold text-zinc-100 leading-none font-tabular tracking-tight">{value}</p>
        {sub && <p className="text-xs text-zinc-500 mt-1.5">{sub}</p>}
      </div>
    </div>
  );
}

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs shadow-modal">
      <p className="text-zinc-300 font-medium mb-1.5">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="text-zinc-500">
          {p.name}:{' '}
          <span className="text-zinc-100 font-medium font-tabular">
            {p.dataKey === 'margenPct' ? fmtPct(p.value) : fmtM(p.value)}
          </span>
        </p>
      ))}
    </div>
  );
};

const CanalTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as ErpCanal;
  return (
    <div className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs shadow-modal">
      <p className="text-zinc-200 font-medium mb-1">{d.label}</p>
      <p className="text-zinc-500">Revenue: <span className="text-zinc-100 font-tabular">{fmtM(d.revenue)}</span></p>
      <p className="text-zinc-500">Margen: <span className="text-zinc-100 font-tabular">{fmtPct(d.margenPct)}</span></p>
      <p className="text-zinc-500">Comprobantes: <span className="text-zinc-100 font-tabular">{d.comprobantes.toLocaleString('es-AR')}</span></p>
    </div>
  );
};

const HBarTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-xs shadow-modal">
      <p className="text-zinc-200 font-medium mb-1">{d.name ?? d.vendedor}</p>
      <p className="text-zinc-500">Revenue: <span className="text-zinc-100 font-tabular">{fmtM(d.revenue)}</span></p>
      {d.margenPct !== undefined && (
        <p className="text-zinc-500">Margen: <span className="text-zinc-100 font-tabular">{fmtPct(d.margenPct)}</span></p>
      )}
    </div>
  );
};

// ── Skeleton ──────────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-11 bg-surface-card border border-surface-border rounded-xl" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <div key={i} className="h-28 bg-surface-card border border-surface-border rounded-xl" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="h-72 bg-surface-card border border-surface-border rounded-xl" />
        <div className="h-72 bg-surface-card border border-surface-border rounded-xl" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="h-72 bg-surface-card border border-surface-border rounded-xl" />
        <div className="h-64 bg-surface-card border border-surface-border rounded-xl" />
      </div>
    </div>
  );
}

// ── Main panel ────────────────────────────────────────────────────────────────

export default function ErpPanel() {
  const { toQueryParams } = useDateRange();

  const [canal, setCanal]         = useState('');
  const [canales, setCanales]     = useState<ErpCanal[]>([]);
  const [resumen, setResumen]     = useState<ErpResumen | null>(null);
  const [mensual, setMensual]     = useState<ErpMensual[]>([]);
  const [vendedores, setVendedores] = useState<ErpVendedor[]>([]);
  const [categorias, setCategorias] = useState<ErpCategoria[]>([]);
  const [provincias, setProvincias] = useState<ErpProvincia[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<'revenue' | 'margen'>('revenue');
  const [catView, setCatView]     = useState<'agrupacion1' | 'agrupacion2'>('agrupacion1');

  // Fetch canales once on mount
  useEffect(() => {
    fetchErpCanales().then(setCanales).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = toQueryParams();
      const [r, m, v, c, p] = await Promise.all([
        fetchErpResumen(qs, canal),
        fetchErpMensual(canal),
        fetchErpVendedores(qs, canal),
        fetchErpCategorias(qs, canal),
        fetchErpProvincias(qs, canal),
      ]);
      setResumen(r);
      setMensual(m);
      setVendedores(v);
      setCategorias(c);
      setProvincias(p);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [toQueryParams, canal]);

  useEffect(() => { load(); }, [load]);

  // ── Derived data ─────────────────────────────────────────────────────────────

  const totalRevenue = canales.reduce((s, c) => s + c.revenue, 0);

  const cat1 = (() => {
    const map = new Map<string, { revenue: number; margen: number }>();
    for (const c of categorias) {
      const prev = map.get(c.agrupacion1) ?? { revenue: 0, margen: 0 };
      map.set(c.agrupacion1, { revenue: prev.revenue + c.revenue, margen: prev.margen + c.margen });
    }
    return Array.from(map.entries())
      .map(([name, d]) => ({
        name,
        revenue: d.revenue,
        margen: d.margen,
        margenPct: d.revenue > 0 ? Math.round((d.margen / d.revenue) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);
  })();

  const cat2 = categorias
    .map(c => ({ name: c.agrupacion2, revenue: c.revenue, margen: c.margen, margenPct: c.margenPct }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const catData = catView === 'agrupacion1' ? cat1 : cat2;
  const maxCat  = Math.max(...catData.map(c => c.revenue), 1);

  const vendBar = vendedores.slice(0, 6).map(v => ({
    name: v.vendedor || 'Sin vendedor',
    revenue: v.revenue,
    margenPct: v.margenPct,
  }));

  // ── Render ────────────────────────────────────────────────────────────────────

  if (loading) return <Skeleton />;

  if (error) {
    return (
      <div className="bg-red-950/40 border border-red-800/40 rounded-xl p-5 text-sm text-red-300">
        <p className="font-medium mb-1">Error al conectar con el ERP</p>
        <p className="text-red-400/80 text-xs mb-3">{error}</p>
        <button onClick={load} className="px-3 py-1.5 rounded-lg bg-red-900/50 hover:bg-red-900 text-red-300 text-xs transition-colors">
          Reintentar
        </button>
      </div>
    );
  }

  if (!resumen) return null;

  return (
    <div className="space-y-5">

      {/* ── Canal selector ─────────────────────────────────────────────────── */}
      <div className="bg-surface-card border border-surface-border rounded-xl p-1.5 flex flex-wrap gap-1">
        {[{ deposito: '', label: 'Todos', revenue: totalRevenue } as ErpCanal,
          ...canales.filter(c => c.deposito !== '')]
          .map(c => {
            const active = canal === c.deposito;
            const share  = totalRevenue > 0 ? Math.round((c.revenue / totalRevenue) * 100) : 0;
            return (
              <button
                key={c.deposito}
                onClick={() => setCanal(c.deposito)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{ background: CANAL_COLORS[c.deposito] ?? '#52525b' }}
                />
                {c.deposito === '' ? 'Todos' : c.label}
                {c.deposito !== '' && canales.length > 0 && (
                  <span className="text-[10px] font-tabular text-zinc-600">{share}%</span>
                )}
              </button>
            );
          })
        }
      </div>

      {/* ── KPI Cards ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Revenue neto"
          value={fmtM(resumen.revenue)}
          sub={fmtARS(resumen.revenue)}
          change={resumen.revenueChange}
        />
        <KpiCard
          label="Margen bruto"
          value={fmtM(resumen.margen)}
          sub={`${fmtPct(resumen.margenPct)} sobre ventas`}
          change={resumen.margenChange}
        />
        <KpiCard
          label="Comprobantes"
          value={resumen.comprobantes.toLocaleString('es-AR')}
          sub={`${resumen.clientes.toLocaleString('es-AR')} clientes únicos`}
          change={resumen.comprobantesChange}
        />
        <KpiCard
          label="Ticket promedio"
          value={fmtM(resumen.ticketPromedio)}
          sub="por comprobante"
        />
      </div>

      {/* ── Evolución mensual + Canal/Vendedores ───────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Evolución mensual */}
        <div className="bg-surface-card border border-surface-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-200">Evolución mensual</h2>
              <p className="text-xs text-zinc-500 mt-0.5">Últimos 12 meses · solo Fiscales</p>
            </div>
            <div className="flex rounded-lg overflow-hidden border border-surface-border text-xs">
              {(['revenue', 'margen'] as const).map(m => (
                <button key={m} onClick={() => setChartMode(m)}
                  className={`px-3 py-1.5 transition-colors ${
                    chartMode === m ? 'bg-brand text-white' : 'text-zinc-500 hover:text-zinc-200'
                  }`}>
                  {m === 'revenue' ? 'Revenue' : 'Margen'}
                </button>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={mensual} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis dataKey="label" tick={{ fill: '#71717a', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#71717a', fontSize: 10 }} axisLine={false} tickLine={false}
                tickFormatter={v => fmtM(v)} width={54} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
              <Bar dataKey={chartMode} name={chartMode === 'revenue' ? 'Revenue' : 'Margen'}
                fill={chartMode === 'revenue' ? '#2563eb' : '#10b981'} radius={[3, 3, 0, 0]} />
              {chartMode === 'revenue' && (
                <Line dataKey="margenPct" name="% Margen" dot={false}
                  stroke="#f59e0b" strokeWidth={1.5} />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Canal breakdown (Todos) OR Top vendedores (canal específico) */}
        {canal === '' ? (
          <div className="bg-surface-card border border-surface-border rounded-xl p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-zinc-200">Distribución por canal</h2>
              <p className="text-xs text-zinc-500 mt-0.5">Revenue total · período seleccionado</p>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={canales.filter(c => c.deposito !== '' && c.revenue > 0)}
                layout="vertical"
                margin={{ top: 0, right: 72, left: 0, bottom: 0 }}
                barCategoryGap="30%"
              >
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="label" width={90}
                  tick={{ fontSize: 11, fill: '#a1a1aa' }} tickLine={false} axisLine={false} />
                <Tooltip content={<CanalTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                <Bar dataKey="revenue" radius={[0, 3, 3, 0]}>
                  {canales.filter(c => c.deposito !== '' && c.revenue > 0).map(c => (
                    <Cell key={c.deposito} fill={CANAL_COLORS[c.deposito] ?? '#52525b'} />
                  ))}
                  <LabelList
                    dataKey="revenue"
                    position="right"
                    formatter={(v: unknown) => fmtM(Number(v))}
                    style={{ fontSize: 10, fill: '#71717a', fontVariantNumeric: 'tabular-nums' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="flex gap-4 mt-3 pt-3 border-t border-surface-border flex-wrap">
              {canales.filter(c => c.deposito !== '' && c.revenue > 0).map(c => (
                <div key={c.deposito} className="flex items-center gap-1.5 text-[10px] text-zinc-600">
                  <span className="w-2 h-2 rounded-sm" style={{ background: CANAL_COLORS[c.deposito] }} />
                  {c.label} · {fmtPct(c.margenPct)} margen
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-surface-card border border-surface-border rounded-xl p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-zinc-200">Top vendedores</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {canales.find(c => c.deposito === canal)?.label ?? canal} · período seleccionado
              </p>
            </div>
            {vendBar.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={vendBar} layout="vertical"
                  margin={{ top: 0, right: 64, left: 0, bottom: 0 }} barCategoryGap="28%">
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={120}
                    tick={{ fontSize: 11, fill: '#a1a1aa' }} tickLine={false} axisLine={false}
                    tickFormatter={(v: string) => v.length > 16 ? v.slice(0, 15) + '…' : v} />
                  <Tooltip content={<HBarTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                  <Bar dataKey="revenue" fill="#2563eb" radius={[0, 3, 3, 0]}>
                    <LabelList dataKey="revenue" position="right"
                      formatter={(v: unknown) => fmtM(Number(v))}
                      style={{ fontSize: 10, fill: '#71717a', fontVariantNumeric: 'tabular-nums' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[220px] text-xs text-zinc-600">
                Sin datos de vendedores
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Categorías + Tabla vendedores ──────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Por categoría */}
        <div className="bg-surface-card border border-surface-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-200">Por categoría</h2>
              <p className="text-xs text-zinc-500 mt-0.5">Revenue · período seleccionado</p>
            </div>
            <div className="flex rounded-lg overflow-hidden border border-surface-border text-xs">
              <button onClick={() => setCatView('agrupacion1')}
                className={`px-3 py-1.5 transition-colors ${catView === 'agrupacion1' ? 'bg-brand text-white' : 'text-zinc-500 hover:text-zinc-200'}`}>
                Línea
              </button>
              <button onClick={() => setCatView('agrupacion2')}
                className={`px-3 py-1.5 transition-colors ${catView === 'agrupacion2' ? 'bg-brand text-white' : 'text-zinc-500 hover:text-zinc-200'}`}>
                Familia
              </button>
            </div>
          </div>
          {catData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={catData} layout="vertical"
                margin={{ top: 0, right: 64, left: 0, bottom: 0 }} barCategoryGap="28%">
                <XAxis type="number" hide domain={[0, maxCat]} />
                <YAxis type="category" dataKey="name" width={100}
                  tick={{ fontSize: 11, fill: '#a1a1aa' }} tickLine={false} axisLine={false}
                  tickFormatter={(v: string) => v.length > 14 ? v.slice(0, 13) + '…' : v} />
                <Tooltip content={<HBarTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                <Bar dataKey="revenue" radius={[0, 3, 3, 0]}>
                  {catData.map((_, i) => (
                    <Cell key={i}
                      fill={`rgba(37,99,235,${Math.max(0.25, 1 - i * 0.1).toFixed(2)})`} />
                  ))}
                  <LabelList dataKey="revenue" position="right"
                    formatter={(v: unknown) => fmtM(Number(v))}
                    style={{ fontSize: 10, fill: '#71717a', fontVariantNumeric: 'tabular-nums' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[260px] text-xs text-zinc-600">
              Sin datos de categorías
            </div>
          )}
        </div>

        {/* Tabla vendedores completa */}
        <div className="bg-surface-card border border-surface-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-zinc-200 mb-4">Ranking vendedores</h2>
          {vendedores.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-surface-border">
                    {['#', 'Vendedor', 'Revenue', 'Margen', '% Mg', 'Cptes', 'Cli'].map(h => (
                      <th key={h} className={`pb-2 font-medium text-zinc-500 uppercase tracking-wider ${
                        h === 'Vendedor' || h === '#' ? 'text-left' : 'text-right'
                      }`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border/50">
                  {vendedores.map((v, i) => (
                    <tr key={v.vendedor} className="hover:bg-surface-elevated/40 transition-colors">
                      <td className="py-2.5 pr-3 text-zinc-600 font-bold font-tabular">{i + 1}</td>
                      <td className="py-2.5 text-zinc-200 font-medium max-w-[120px] truncate" title={v.vendedor}>
                        {v.vendedor || 'Sin vendedor'}
                      </td>
                      <td className="py-2.5 text-right text-zinc-100 font-semibold font-tabular">{fmtM(v.revenue)}</td>
                      <td className="py-2.5 text-right text-zinc-400 font-tabular">{fmtM(v.margen)}</td>
                      <td className="py-2.5 text-right font-tabular">
                        <span className={`text-xs font-medium ${
                          v.margenPct >= 45 ? 'text-emerald-400' :
                          v.margenPct >= 35 ? 'text-amber-400' : 'text-red-400'
                        }`}>{fmtPct(v.margenPct)}</span>
                      </td>
                      <td className="py-2.5 text-right text-zinc-500 font-tabular">{v.comprobantes.toLocaleString('es-AR')}</td>
                      <td className="py-2.5 text-right text-zinc-500 font-tabular">{v.clientes.toLocaleString('es-AR')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex items-center justify-center h-[260px] text-xs text-zinc-600">
              Sin datos de vendedores
            </div>
          )}
        </div>
      </div>

      {/* ── Provincias ─────────────────────────────────────────────────────── */}
      {provincias.length > 0 && (
        <div className="bg-surface-card border border-surface-border rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-zinc-200">Revenue por provincia</h2>
            <p className="text-xs text-zinc-500 mt-0.5">ERP · período seleccionado</p>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={provincias.slice(0, 12)}
              layout="vertical"
              margin={{ top: 0, right: 72, left: 0, bottom: 0 }}
              barCategoryGap="28%"
            >
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="provincia" width={150}
                tick={{ fontSize: 11, fill: '#a1a1aa' }} tickLine={false} axisLine={false}
                tickFormatter={(v: string) => v.length > 20 ? v.slice(0, 19) + '…' : v} />
              <Tooltip content={<HBarTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
              <Bar dataKey="revenue" radius={[0, 3, 3, 0]}>
                {provincias.slice(0, 12).map((_, i) => (
                  <Cell key={i}
                    fill={`rgba(37,99,235,${Math.max(0.2, 1 - i * 0.075).toFixed(2)})`} />
                ))}
                <LabelList dataKey="revenue" position="right"
                  formatter={(v: unknown) => fmtM(Number(v))}
                  style={{ fontSize: 10, fill: '#71717a', fontVariantNumeric: 'tabular-nums' }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

    </div>
  );
}
