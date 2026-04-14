import { useState, useEffect } from 'react';
import { useDateRange } from '../../context/DateRangeContext';
import { fetchMagentoSummary, type MagentoSalesSummary, type MagentoOrder } from '../../api';
import YearlySalesAnalysisPanel from './YearlySalesAnalysis';
import ZeroSalesTable from './ZeroSalesTable';
import WithSalesTable from './WithSalesTable';

type Section = 'overview' | 'yearly' | 'zero-sales' | 'con-ventas';

function KpiCard({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div className={`bg-surface-card border rounded-xl p-4 ${highlight ? 'border-green-700/50' : 'border-surface-border'}`}>
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-2xl font-semibold ${highlight ? 'text-green-400' : 'text-slate-100'}`}>{value}</p>
      {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    complete: 'bg-green-900/40 text-green-400 border-green-700/30',
    processing: 'bg-blue-900/40 text-blue-400 border-blue-700/30',
    pending: 'bg-yellow-900/40 text-yellow-400 border-yellow-700/30',
    canceled: 'bg-red-900/40 text-red-400 border-red-700/30',
    holded: 'bg-slate-800 text-slate-400 border-slate-600/30',
  };
  const cls = colors[status] ?? 'bg-slate-800 text-slate-400 border-slate-600/30';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${cls}`}>
      {status}
    </span>
  );
}

function RecentOrdersTable({ orders }: { orders: MagentoOrder[] }) {
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-surface-border">
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Órdenes recientes</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-surface-border">
              <th className="px-4 py-2 text-left text-xs font-medium text-slate-500">Orden #</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-slate-500">Fecha</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-slate-500">Estado</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-slate-500">Cliente</th>
              <th className="px-4 py-2 text-right text-xs font-medium text-slate-500">Revenue</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-slate-500">Pago</th>
            </tr>
          </thead>
          <tbody>
            {orders.slice(0, 15).map(o => (
              <tr key={o.id} className="border-b border-surface-border/50 hover:bg-surface-elevated transition-colors">
                <td className="px-4 py-2 text-slate-300 font-mono text-xs">#{o.incrementId}</td>
                <td className="px-4 py-2 text-slate-400 text-xs">{new Date(o.createdAt).toLocaleDateString('es-AR')}</td>
                <td className="px-4 py-2"><StatusBadge status={o.status} /></td>
                <td className="px-4 py-2">
                  <span className={`inline-block px-1.5 py-0.5 rounded text-xs ${o.customerType === 'new' ? 'bg-purple-900/30 text-purple-400' : 'bg-slate-800 text-slate-500'}`}>
                    {o.customerType === 'new' ? 'nuevo' : 'recurrente'}
                  </span>
                </td>
                <td className="px-4 py-2 text-right text-slate-100 font-medium">
                  ${o.revenue.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                </td>
                <td className="px-4 py-2 text-slate-500 text-xs">{o.paymentMethod.replace(/_/g, ' ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusBreakdown({ breakdown, total }: { breakdown: Record<string, number>; total: number }) {
  const entries = Object.entries(breakdown).sort((a, b) => b[1] - a[1]);
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl p-4">
      <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">Órdenes por estado</p>
      <div className="space-y-2">
        {entries.map(([status, count]) => (
          <div key={status} className="flex items-center gap-3">
            <div className="w-24 flex-shrink-0"><StatusBadge status={status} /></div>
            <div className="flex-1">
              <div className="h-1.5 bg-surface-border rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${status === 'complete' ? 'bg-green-500' : status === 'processing' ? 'bg-blue-500' : status === 'canceled' ? 'bg-red-500' : 'bg-slate-500'}`}
                  style={{ width: `${(count / total) * 100}%` }}
                />
              </div>
            </div>
            <span className="text-xs text-slate-400 w-20 text-right flex-shrink-0">
              {count} ({Math.round((count / total) * 100)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TopProductsTable({ products }: { products: MagentoSalesSummary['topProducts'] }) {
  if (products.length === 0) return null;
  const maxRevenue = products[0]?.revenue ?? 1;
  return (
    <div className="bg-surface-card border border-surface-border rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-surface-border">
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Top productos (ventas efectivas)</p>
      </div>
      <div className="divide-y divide-surface-border/50">
        {products.map(p => (
          <div key={p.sku} className="px-4 py-3 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm text-slate-200 truncate">{p.name}</p>
              <p className="text-xs text-slate-500">{p.sku} · {p.qtySold} unidades</p>
            </div>
            <div className="w-24 flex-shrink-0">
              <div className="h-1.5 bg-surface-border rounded-full overflow-hidden">
                <div className="h-full bg-green-500 rounded-full" style={{ width: `${(p.revenue / maxRevenue) * 100}%` }} />
              </div>
            </div>
            <p className="text-sm font-medium text-slate-100 w-24 text-right flex-shrink-0">
              ${p.revenue.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SalesPanel() {
  const { toQueryParams } = useDateRange();
  const [data, setData] = useState<MagentoSalesSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [section, setSection] = useState<Section>('overview');

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchMagentoSummary(toQueryParams())
      .then(setData)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [toQueryParams]);

  const tabs: { id: Section; label: string }[] = [
    { id: 'overview', label: 'Resumen' },
    { id: 'yearly', label: 'Análisis anual' },
    { id: 'zero-sales', label: 'Sin ventas' },
    { id: 'con-ventas', label: 'Con ventas' },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">E-commerce Sales</h2>
          <p className="text-sm text-slate-500 mt-0.5">Ventas efectivas · Magento · Artística Rubens</p>
        </div>
        <div className="flex gap-1 bg-surface-card border border-surface-border rounded-lg p-1">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setSection(t.id)}
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${section === t.id ? 'bg-brand text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Overview section */}
      {section === 'overview' && (
        <>
          {loading ? (
            <div className="flex items-center justify-center h-32 text-slate-500 text-sm">Cargando…</div>
          ) : error || !data ? (
            <div className="bg-surface-card border border-red-700/40 rounded-xl p-4 text-sm text-red-400">
              {error || 'Sin datos disponibles'}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard
                  label="Ventas Efectivas"
                  value={`$${data.completedRevenue.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`}
                  sub={`${data.completedOrders} órdenes completadas`}
                  highlight
                />
                <KpiCard
                  label="Revenue Total"
                  value={`$${data.totalRevenue.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`}
                  sub={`${data.totalOrders} órdenes totales`}
                />
                <KpiCard
                  label="Ticket Promedio"
                  value={`$${data.avgCompletedOrderValue.toFixed(2)}`}
                  sub="Solo órdenes completadas"
                />
                <KpiCard
                  label="Tasa de completitud"
                  value={`${data.completionRate}%`}
                  sub={`${data.newCustomers} nuevos · ${data.returningCustomers} recurrentes`}
                  highlight={data.completionRate >= 50}
                />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <StatusBreakdown breakdown={data.statusBreakdown} total={data.totalOrders} />
                <TopProductsTable products={data.topProducts} />
              </div>
              <RecentOrdersTable orders={data.recentOrders} />
            </>
          )}
        </>
      )}

      {/* Yearly analysis section */}
      {section === 'yearly' && <YearlySalesAnalysisPanel />}

      {/* Zero sales section */}
      {section === 'zero-sales' && <ZeroSalesTable />}

      {/* Con ventas section */}
      {section === 'con-ventas' && <WithSalesTable />}
    </div>
  );
}
