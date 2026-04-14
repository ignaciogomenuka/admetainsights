const BASE_URL = process.env.MAGENTO_BASE_URL || 'https://admin.artisticarubens.com.ar';
const ACCESS_TOKEN = process.env.MAGENTO_ACCESS_TOKEN || '';

function headers(): Record<string, string> {
  return {
    Authorization: `Bearer ${ACCESS_TOKEN}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

function dateFilter(startDate?: string, endDate?: string): Record<string, string> {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const from = startDate ?? thirtyDaysAgo.toISOString().slice(0, 10);
  const to = endDate ?? now.toISOString().slice(0, 10);
  return {
    'searchCriteria[filterGroups][0][filters][0][field]': 'created_at',
    'searchCriteria[filterGroups][0][filters][0][value]': `${from} 00:00:00`,
    'searchCriteria[filterGroups][0][filters][0][conditionType]': 'gteq',
    'searchCriteria[filterGroups][1][filters][0][field]': 'created_at',
    'searchCriteria[filterGroups][1][filters][0][value]': `${to} 23:59:59`,
    'searchCriteria[filterGroups][1][filters][0][conditionType]': 'lteq',
  };
}

// ── Raw types ──────────────────────────────────────────────────────────────────

interface MagentoRawOrder {
  entity_id: number;
  increment_id: string;
  status: string;
  state: string;
  grand_total: number;
  subtotal: number;
  tax_amount: number;
  shipping_amount: number;
  discount_amount: number;
  items_count: number;
  total_qty_ordered: number;
  payment?: { method: string };
  customer_id?: number;
  customer_email?: string;
  created_at: string;
  updated_at: string;
  items?: MagentoRawOrderItem[];
  billing_address?: {
    firstname?: string;
    lastname?: string;
    telephone?: string;
    city?: string;
    region?: string;
    region_code?: string;
    postcode?: string;
    country_id?: string;
  };
}

interface MagentoRawOrderItem {
  product_id: number;
  sku: string;
  name: string;
  qty_ordered: number;
  row_total: number;
  product_type: string;
  parent_item_id?: number;
}

interface MagentoCategoryNode {
  id: number;
  name: string;
  parent_id: number;
  level: number;
  children_data?: MagentoCategoryNode[];
}

interface MagentoRawProduct {
  sku: string;
  name: string;
  price: number;
  status: number; // 1=enabled, 2=disabled
  type_id: string;
  created_at: string;
  extension_attributes?: {
    category_links?: Array<{ category_id: string; position: number }>;
  };
}

// ── Public export types ────────────────────────────────────────────────────────

export interface MagentoOrder {
  id: number;
  incrementId: string;
  status: string;
  revenue: number;
  subtotal: number;
  tax: number;
  shipping: number;
  discount: number;
  itemsCount: number;
  qty: number;
  paymentMethod: string;
  customerId: number | null;
  customerEmail: string;
  customerType: 'new' | 'returning';
  createdAt: string;
}

export interface MagentoProductStat {
  sku: string;
  name: string;
  qtySold: number;
  revenue: number;
}

export interface MagentoSalesSummary {
  totalOrders: number;
  completedOrders: number;
  completedRevenue: number;
  totalRevenue: number;
  avgOrderValue: number;
  avgCompletedOrderValue: number;
  newCustomers: number;
  returningCustomers: number;
  statusBreakdown: Record<string, number>;
  topProducts: MagentoProductStat[];
  recentOrders: MagentoOrder[];
  completionRate: number;
}

export interface ProductSalesStat {
  sku: string;
  name: string;
  category: string;
  qtySold: number;
  revenue: number;
}

export interface CategoryStat {
  name: string;
  qtySold: number;
  revenue: number;
  uniqueProducts: number;
}

export interface MonthlyTrend {
  month: string;
  label: string;
  orders: number;
  revenue: number;
  avgTicket: number;
}

export interface YearlySalesAnalysis {
  period: { start: string; end: string };
  totalOrders: number;
  totalRevenue: number;
  avgTicket: number;
  minTicket: number;
  maxTicket: number;
  monthlyTrend: MonthlyTrend[];
  topProductsByQty: ProductSalesStat[];
  topProductsByRevenue: ProductSalesStat[];
  topCategories: CategoryStat[];
}

export interface ZeroSalesProduct {
  sku: string;
  name: string;
  price: number;
  category: string;
  type: string;
  status: string;
  createdAt: string;
}

export interface ZeroSalesReport {
  period: { start: string; end: string };
  totalCatalog: number;
  enabledCatalog: number;
  zeroSalesCount: number;
  zeroSalesEnabled: number;
  products: ZeroSalesProduct[];
}

export interface WithSalesProduct {
  sku: string;
  name: string;
  price: number;
  category: string;
  type: string;
  status: string;
  createdAt: string;
  qtySold: number;
  revenue: number;
}

export interface WithSalesReport {
  period: { start: string; end: string };
  totalCatalog: number;
  withSalesCount: number;
  totalRevenue: number;
  totalQtySold: number;
  products: WithSalesProduct[];
}

// ── Internal helpers ───────────────────────────────────────────────────────────

function normalizeOrder(o: MagentoRawOrder): MagentoOrder {
  return {
    id: o.entity_id,
    incrementId: o.increment_id,
    status: o.status,
    revenue: o.grand_total ?? 0,
    subtotal: o.subtotal ?? 0,
    tax: o.tax_amount ?? 0,
    shipping: o.shipping_amount ?? 0,
    discount: Math.abs(o.discount_amount ?? 0),
    itemsCount: o.items_count ?? 0,
    qty: o.total_qty_ordered ?? 0,
    paymentMethod: o.payment?.method ?? 'unknown',
    customerId: o.customer_id ?? null,
    customerEmail: o.customer_email ?? '',
    customerType: o.customer_id ? 'returning' : 'new',
    createdAt: o.created_at,
  };
}

async function fetchAllOrders(startDate?: string, endDate?: string): Promise<MagentoOrder[]> {
  const allOrders: MagentoOrder[] = [];
  let page = 1;
  const pageSize = 100;

  while (true) {
    const params = new URLSearchParams({
      ...dateFilter(startDate, endDate),
      'searchCriteria[pageSize]': String(pageSize),
      'searchCriteria[currentPage]': String(page),
      'searchCriteria[sortOrders][0][field]': 'created_at',
      'searchCriteria[sortOrders][0][direction]': 'DESC',
    });

    const res = await fetch(`${BASE_URL}/rest/V1/orders?${params}`, { headers: headers() });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Magento API error ${res.status}: ${text.slice(0, 200)}`);
    }

    const data = await res.json() as { items: MagentoRawOrder[]; total_count: number };
    const items = data.items ?? [];

    for (const o of items) {
      allOrders.push(normalizeOrder(o));
    }

    if (allOrders.length >= data.total_count || items.length < pageSize) break;
    page++;
  }

  return allOrders;
}

// Fetch complete orders WITH their items (for product/category analysis)
async function fetchCompleteOrdersWithItems(
  startDate: string,
  endDate: string,
): Promise<MagentoRawOrder[]> {
  const all: MagentoRawOrder[] = [];
  let page = 1;
  const pageSize = 100;

  while (true) {
    const params = new URLSearchParams({
      ...dateFilter(startDate, endDate),
      'searchCriteria[filterGroups][2][filters][0][field]': 'status',
      'searchCriteria[filterGroups][2][filters][0][value]': 'complete',
      'searchCriteria[filterGroups][2][filters][0][conditionType]': 'eq',
      'searchCriteria[pageSize]': String(pageSize),
      'searchCriteria[currentPage]': String(page),
      'searchCriteria[sortOrders][0][field]': 'created_at',
      'searchCriteria[sortOrders][0][direction]': 'ASC',
    });

    const res = await fetch(`${BASE_URL}/rest/V1/orders?${params}`, { headers: headers() });
    if (!res.ok) throw new Error(`Magento orders error ${res.status}`);

    const data = await res.json() as { items: MagentoRawOrder[]; total_count: number };
    all.push(...(data.items ?? []));

    if (all.length >= data.total_count || (data.items ?? []).length < pageSize) break;
    page++;
  }

  return all;
}

// Flatten Magento category tree into id→name map
async function fetchCategoryMap(): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  try {
    const res = await fetch(`${BASE_URL}/rest/V1/categories`, { headers: headers() });
    if (!res.ok) return map;
    const tree = await res.json() as MagentoCategoryNode;

    function walk(node: MagentoCategoryNode) {
      if (node.id && node.name && node.level > 1) {
        map.set(node.id, node.name);
      }
      for (const child of node.children_data ?? []) walk(child);
    }
    walk(tree);
  } catch {
    // non-fatal
  }
  return map;
}

// Fetch full product catalog with category links
async function fetchAllCatalogProducts(categoryMap: Map<number, string>): Promise<{
  sku: string;
  name: string;
  price: number;
  status: string;
  type: string;
  category: string;
  createdAt: string;
}[]> {
  const all: ReturnType<typeof fetchAllCatalogProducts> extends Promise<infer T> ? T : never = [];
  let page = 1;
  const pageSize = 200;

  while (true) {
    const params = new URLSearchParams({
      'searchCriteria[pageSize]': String(pageSize),
      'searchCriteria[currentPage]': String(page),
      'fields': 'items[sku,name,price,status,type_id,created_at,extension_attributes[category_links]],total_count',
    });

    const res = await fetch(`${BASE_URL}/rest/V1/products?${params}`, { headers: headers() });
    if (!res.ok) throw new Error(`Magento products error ${res.status}`);

    const data = await res.json() as { items: MagentoRawProduct[]; total_count: number };
    for (const p of data.items ?? []) {
      const catIds = (p.extension_attributes?.category_links ?? []).map(cl => parseInt(cl.category_id));
      const category = catIds.length > 0
        ? (categoryMap.get(catIds[catIds.length - 1]) ?? categoryMap.get(catIds[0]) ?? 'Sin categoría')
        : 'Sin categoría';

      all.push({
        sku: p.sku,
        name: p.name ?? p.sku,
        price: p.price ?? 0,
        status: p.status === 1 ? 'enabled' : 'disabled',
        type: p.type_id ?? 'simple',
        category,
        createdAt: p.created_at ?? '',
      });
    }

    if (all.length >= data.total_count || (data.items ?? []).length < pageSize) break;
    page++;
  }

  return all;
}

// ── Public API ─────────────────────────────────────────────────────────────────

export async function fetchSalesSummary(startDate?: string, endDate?: string): Promise<MagentoSalesSummary> {
  if (!ACCESS_TOKEN) throw new Error('MAGENTO_ACCESS_TOKEN not configured');

  const orders = await fetchAllOrders(startDate, endDate);

  const statusBreakdown: Record<string, number> = {};
  let totalRevenue = 0;
  let completedRevenue = 0;
  let completedOrders = 0;
  const seenCustomers = new Set<number>();
  let newCustomers = 0;
  let returningCustomers = 0;
  const productMap = new Map<string, MagentoProductStat>();

  for (const o of orders) {
    statusBreakdown[o.status] = (statusBreakdown[o.status] ?? 0) + 1;
    totalRevenue += o.revenue;

    if (o.status === 'complete') {
      completedRevenue += o.revenue;
      completedOrders++;
    }

    if (o.customerId !== null) {
      if (!seenCustomers.has(o.customerId)) {
        seenCustomers.add(o.customerId);
        if (o.customerType === 'new') newCustomers++;
        else returningCustomers++;
      }
    } else {
      newCustomers++;
    }
  }

  try {
    if (completedOrders > 0) {
      const itemParams = new URLSearchParams({
        ...dateFilter(startDate, endDate),
        'searchCriteria[filterGroups][2][filters][0][field]': 'status',
        'searchCriteria[filterGroups][2][filters][0][value]': 'complete',
        'searchCriteria[filterGroups][2][filters][0][conditionType]': 'eq',
        'searchCriteria[pageSize]': '100',
        'searchCriteria[currentPage]': '1',
      });
      const itemsRes = await fetch(`${BASE_URL}/rest/V1/orders?${itemParams}`, { headers: headers() });
      if (itemsRes.ok) {
        const itemsData = await itemsRes.json() as { items: MagentoRawOrder[] };
        for (const o of itemsData.items ?? []) {
          for (const item of o.items ?? []) {
            if (item.product_type === 'configurable') continue;
            const existing = productMap.get(item.sku);
            if (existing) {
              existing.qtySold += item.qty_ordered;
              existing.revenue += item.row_total;
            } else {
              productMap.set(item.sku, { sku: item.sku, name: item.name, qtySold: item.qty_ordered, revenue: item.row_total });
            }
          }
        }
      }
    }
  } catch { /* non-fatal */ }

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const completionRate = orders.length > 0 ? Math.round((completedOrders / orders.length) * 100) : 0;

  return {
    totalOrders: orders.length,
    completedOrders,
    completedRevenue: Math.round(completedRevenue * 100) / 100,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    avgOrderValue: orders.length > 0 ? Math.round((totalRevenue / orders.length) * 100) / 100 : 0,
    avgCompletedOrderValue: completedOrders > 0 ? Math.round((completedRevenue / completedOrders) * 100) / 100 : 0,
    newCustomers,
    returningCustomers,
    statusBreakdown,
    topProducts,
    recentOrders: orders.slice(0, 20),
    completionRate,
  };
}

export async function fetchRecentOrders(startDate?: string, endDate?: string): Promise<MagentoOrder[]> {
  if (!ACCESS_TOKEN) throw new Error('MAGENTO_ACCESS_TOKEN not configured');
  const orders = await fetchAllOrders(startDate, endDate);
  return orders.slice(0, 50);
}

const MONTH_LABELS: Record<string, string> = {
  '01': 'Ene', '02': 'Feb', '03': 'Mar', '04': 'Abr',
  '05': 'May', '06': 'Jun', '07': 'Jul', '08': 'Ago',
  '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dic',
};

export async function fetchYearlySalesAnalysis(startDate?: string, endDate?: string): Promise<YearlySalesAnalysis> {
  if (!ACCESS_TOKEN) throw new Error('MAGENTO_ACCESS_TOKEN not configured');

  const now = new Date();
  const yearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
  const from = startDate ?? yearAgo.toISOString().slice(0, 10);
  const to = endDate ?? now.toISOString().slice(0, 10);

  // Parallel: categories + complete orders with items
  const [categoryMap, rawOrders] = await Promise.all([
    fetchCategoryMap(),
    fetchCompleteOrdersWithItems(from, to),
  ]);

  // Monthly trend
  const monthMap = new Map<string, { orders: number; revenue: number }>();
  const tickets: number[] = [];
  const productMap = new Map<string, ProductSalesStat>();
  const categoryMap2 = new Map<string, { qtySold: number; revenue: number; skus: Set<string> }>();

  for (const o of rawOrders) {
    const month = o.created_at.slice(0, 7);
    const revenue = o.grand_total ?? 0;
    tickets.push(revenue);
    const m = monthMap.get(month) ?? { orders: 0, revenue: 0 };
    monthMap.set(month, { orders: m.orders + 1, revenue: m.revenue + revenue });

    for (const item of o.items ?? []) {
      if (item.product_type === 'configurable' || item.parent_item_id) continue;
      const existing = productMap.get(item.sku);
      if (existing) {
        existing.qtySold += item.qty_ordered;
        existing.revenue += item.row_total;
      } else {
        productMap.set(item.sku, {
          sku: item.sku,
          name: item.name,
          category: '',
          qtySold: item.qty_ordered,
          revenue: item.row_total,
        });
      }
    }
  }

  // Enrich products with categories from catalog (best effort)
  try {
    const catalog = await fetchAllCatalogProducts(categoryMap);
    const catalogBySku = new Map(catalog.map(p => [p.sku, p]));

    for (const [sku, stat] of productMap) {
      const catInfo = catalogBySku.get(sku);
      if (catInfo) stat.category = catInfo.category;
    }

    // Build category stats
    for (const stat of productMap.values()) {
      const cat = stat.category || 'Sin categoría';
      const c = categoryMap2.get(cat) ?? { qtySold: 0, revenue: 0, skus: new Set() };
      c.qtySold += stat.qtySold;
      c.revenue += stat.revenue;
      c.skus.add(stat.sku);
      categoryMap2.set(cat, c);
    }
  } catch {
    // Category enrichment failed — proceed without
  }

  const monthlyTrend: MonthlyTrend[] = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, { orders, revenue }]) => {
      const [year, mm] = month.split('-');
      return {
        month,
        label: `${MONTH_LABELS[mm] ?? mm} ${year}`,
        orders,
        revenue: Math.round(revenue * 100) / 100,
        avgTicket: orders > 0 ? Math.round((revenue / orders) * 100) / 100 : 0,
      };
    });

  const totalRevenue = tickets.reduce((s, t) => s + t, 0);
  const avgTicket = tickets.length > 0 ? Math.round((totalRevenue / tickets.length) * 100) / 100 : 0;
  const minTicket = tickets.length > 0 ? Math.round(Math.min(...tickets) * 100) / 100 : 0;
  const maxTicket = tickets.length > 0 ? Math.round(Math.max(...tickets) * 100) / 100 : 0;

  const productsArr = Array.from(productMap.values());
  const topProductsByQty = [...productsArr].sort((a, b) => b.qtySold - a.qtySold).slice(0, 20);
  const topProductsByRevenue = [...productsArr].sort((a, b) => b.revenue - a.revenue).slice(0, 20);

  const topCategories: CategoryStat[] = Array.from(categoryMap2.entries())
    .map(([name, { qtySold, revenue, skus }]) => ({
      name,
      qtySold,
      revenue: Math.round(revenue * 100) / 100,
      uniqueProducts: skus.size,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 20);

  return {
    period: { start: from, end: to },
    totalOrders: rawOrders.length,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    avgTicket,
    minTicket,
    maxTicket,
    monthlyTrend,
    topProductsByQty,
    topProductsByRevenue,
    topCategories,
  };
}

// Shared: fetch full catalog with categories resolved in a single pass
interface CatalogProduct {
  sku: string;
  name: string;
  price: number;
  status: string;
  type: string;
  category: string;
  createdAt: string;
}

async function fetchCatalog(categoryMap: Map<number, string>): Promise<CatalogProduct[]> {
  const all: CatalogProduct[] = [];
  let page = 1;
  const pageSize = 200;
  while (true) {
    const params = new URLSearchParams({
      'searchCriteria[pageSize]': String(pageSize),
      'searchCriteria[currentPage]': String(page),
      'fields': 'items[sku,name,price,status,type_id,created_at,extension_attributes[category_links]],total_count',
    });
    const res = await fetch(`${BASE_URL}/rest/V1/products?${params}`, { headers: headers() });
    if (!res.ok) throw new Error(`Products fetch ${res.status}`);
    const data = await res.json() as { items: MagentoRawProduct[]; total_count: number };
    for (const p of data.items ?? []) {
      const catIds = (p.extension_attributes?.category_links ?? []).map(cl => parseInt(cl.category_id));
      const category = catIds.length > 0
        ? (categoryMap.get(catIds[catIds.length - 1]) ?? categoryMap.get(catIds[0]) ?? 'Sin categoría')
        : 'Sin categoría';
      all.push({
        sku: p.sku,
        name: p.name ?? p.sku,
        price: p.price ?? 0,
        status: p.status === 1 ? 'enabled' : 'disabled',
        type: p.type_id ?? 'simple',
        category,
        createdAt: p.created_at ?? '',
      });
    }
    if (all.length >= data.total_count || (data.items ?? []).length < pageSize) break;
    page++;
  }
  return all;
}

// Shared: build SKU → {qtySold, revenue} map from complete order items
function buildSoldMap(rawOrders: MagentoRawOrder[]): Map<string, { qtySold: number; revenue: number }> {
  const map = new Map<string, { qtySold: number; revenue: number }>();
  for (const o of rawOrders) {
    for (const item of o.items ?? []) {
      if (item.product_type === 'configurable' || item.parent_item_id) continue;
      const existing = map.get(item.sku) ?? { qtySold: 0, revenue: 0 };
      map.set(item.sku, {
        qtySold: existing.qtySold + item.qty_ordered,
        revenue: existing.revenue + item.row_total,
      });
    }
  }
  return map;
}

function defaultPeriod(startDate?: string, endDate?: string) {
  const now = new Date();
  const yearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
  return {
    from: startDate ?? yearAgo.toISOString().slice(0, 10),
    to: endDate ?? now.toISOString().slice(0, 10),
  };
}

export async function fetchZeroSalesReport(startDate?: string, endDate?: string): Promise<ZeroSalesReport> {
  if (!ACCESS_TOKEN) throw new Error('MAGENTO_ACCESS_TOKEN not configured');
  const { from, to } = defaultPeriod(startDate, endDate);

  const categoryMap = await fetchCategoryMap();
  const [rawOrders, catalogProducts] = await Promise.all([
    fetchCompleteOrdersWithItems(from, to),
    fetchCatalog(categoryMap),
  ]);

  const soldMap = buildSoldMap(rawOrders);

  const zeroSalesProducts: ZeroSalesProduct[] = catalogProducts
    .filter(p => !soldMap.has(p.sku))
    .map(p => ({ sku: p.sku, name: p.name, price: p.price, category: p.category, type: p.type, status: p.status, createdAt: p.createdAt }));

  return {
    period: { start: from, end: to },
    totalCatalog: catalogProducts.length,
    enabledCatalog: catalogProducts.filter(p => p.status === 'enabled').length,
    zeroSalesCount: zeroSalesProducts.length,
    zeroSalesEnabled: zeroSalesProducts.filter(p => p.status === 'enabled').length,
    products: zeroSalesProducts,
  };
}

export async function fetchWithSalesReport(startDate?: string, endDate?: string): Promise<WithSalesReport> {
  if (!ACCESS_TOKEN) throw new Error('MAGENTO_ACCESS_TOKEN not configured');
  const { from, to } = defaultPeriod(startDate, endDate);

  const categoryMap = await fetchCategoryMap();
  const [rawOrders, catalogProducts] = await Promise.all([
    fetchCompleteOrdersWithItems(from, to),
    fetchCatalog(categoryMap),
  ]);

  const soldMap = buildSoldMap(rawOrders);
  const catalogBySku = new Map(catalogProducts.map(p => [p.sku, p]));

  // Products in catalog that have sales — enriched with catalog info
  const withSalesProducts: WithSalesProduct[] = [];
  for (const [sku, { qtySold, revenue }] of soldMap) {
    const cat = catalogBySku.get(sku);
    withSalesProducts.push({
      sku,
      name: cat?.name ?? sku,
      price: cat?.price ?? 0,
      category: cat?.category ?? 'Sin categoría',
      type: cat?.type ?? 'simple',
      status: cat?.status ?? 'unknown',
      createdAt: cat?.createdAt ?? '',
      qtySold,
      revenue: Math.round(revenue * 100) / 100,
    });
  }

  // Sort by revenue descending by default
  withSalesProducts.sort((a, b) => b.revenue - a.revenue);

  const totalRevenue = withSalesProducts.reduce((s, p) => s + p.revenue, 0);
  const totalQtySold = withSalesProducts.reduce((s, p) => s + p.qtySold, 0);

  return {
    period: { start: from, end: to },
    totalCatalog: catalogProducts.length,
    withSalesCount: withSalesProducts.length,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalQtySold,
    products: withSalesProducts,
  };
}

// ── Dashboard metrics ──────────────────────────────────────────────────────────

export interface DashboardMonthStat {
  period: string; // YYYY-MM
  orders: number;
  revenue: number;
  avgTicket: number;
}

export interface DashboardMetrics {
  currentMonth: DashboardMonthStat;
  lastMonth: DashboardMonthStat;
  allTimeHigh: DashboardMonthStat;
  monthlyTrend: DashboardMonthStat[]; // last 24 months
  vsLastMonth: { ordersChange: number; revenueChange: number; avgTicketChange: number };
  vsATH: { revenueProgress: number; ordersProgress: number };
}

async function fetchOrdersByPeriod(
  startDate: string,
  endDate: string,
  fields?: string,
): Promise<MagentoRawOrder[]> {
  const all: MagentoRawOrder[] = [];
  let page = 1;
  const pageSize = 300;

  while (true) {
    const params = new URLSearchParams({
      'searchCriteria[filterGroups][0][filters][0][field]':         'created_at',
      'searchCriteria[filterGroups][0][filters][0][value]':         `${startDate} 00:00:00`,
      'searchCriteria[filterGroups][0][filters][0][conditionType]': 'gteq',
      'searchCriteria[filterGroups][1][filters][0][field]':         'created_at',
      'searchCriteria[filterGroups][1][filters][0][value]':         `${endDate} 23:59:59`,
      'searchCriteria[filterGroups][1][filters][0][conditionType]': 'lteq',
      'searchCriteria[pageSize]':                                    String(pageSize),
      'searchCriteria[currentPage]':                                 String(page),
      'searchCriteria[sortOrders][0][field]':                        'created_at',
      'searchCriteria[sortOrders][0][direction]':                    'ASC',
    });
    if (fields) params.set('fields', `items[${fields}],total_count`);

    const res = await fetch(`${BASE_URL}/rest/V1/orders?${params}`, { headers: headers() });
    if (!res.ok) throw new Error(`Magento orders error ${res.status}`);

    const data = await res.json() as { items: MagentoRawOrder[]; total_count: number };
    all.push(...(data.items ?? []));
    if (all.length >= data.total_count || (data.items ?? []).length < pageSize) break;
    page++;
  }
  return all;
}

function groupByMonth(orders: MagentoRawOrder[]): Map<string, { orders: number; revenue: number }> {
  const map = new Map<string, { orders: number; revenue: number }>();
  for (const o of orders) {
    const month = o.created_at.slice(0, 7);
    const prev = map.get(month) ?? { orders: 0, revenue: 0 };
    map.set(month, { orders: prev.orders + 1, revenue: prev.revenue + (o.grand_total ?? 0) });
  }
  return map;
}

function toStat(period: string, data: { orders: number; revenue: number }): DashboardMonthStat {
  return {
    period,
    orders: data.orders,
    revenue: Math.round(data.revenue),
    avgTicket: data.orders > 0 ? Math.round(data.revenue / data.orders) : 0,
  };
}

function pctChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100 * 10) / 10;
}

export async function fetchDashboardMetrics(): Promise<DashboardMetrics> {
  if (!ACCESS_TOKEN) throw new Error('MAGENTO_ACCESS_TOKEN not configured');

  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth(); // 0-based

  const currentMonthStart = `${y}-${String(m + 1).padStart(2, '0')}-01`;
  const currentMonthEnd   = today.toISOString().slice(0, 10);

  const lastMonthDate  = new Date(y, m - 1, 1);
  const lastMonthStart = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}-01`;
  const lastMonthEnd   = new Date(y, m, 0).toISOString().slice(0, 10);

  // Single fetch for 24 months — current month is included in the range
  const trendStart = new Date(y, m - 23, 1);
  const trendStartStr = `${trendStart.getFullYear()}-${String(trendStart.getMonth() + 1).padStart(2, '0')}-01`;

  const trendOrders = await fetchOrdersByPeriod(
    trendStartStr,
    currentMonthEnd,
    'entity_id,created_at,grand_total,billing_address[region]',
  );

  const trendMap = groupByMonth(trendOrders);

  // Build monthly trend (last 24 months)
  const monthlyTrend: DashboardMonthStat[] = [];
  for (let i = 23; i >= 0; i--) {
    const d = new Date(y, m - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const data = trendMap.get(key) ?? { orders: 0, revenue: 0 };
    monthlyTrend.push(toStat(key, data));
  }

  // Current month — derived from the same trend dataset
  const currentKey = `${y}-${String(m + 1).padStart(2, '0')}`;
  const currentData = trendMap.get(currentKey) ?? { orders: 0, revenue: 0 };
  const currentMonth = toStat(currentKey, currentData);

  // Last month
  const lastKey = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;
  const lastData = trendMap.get(lastKey) ?? { orders: 0, revenue: 0 };
  const lastMonth = toStat(lastKey, lastData);

  // ATH (best month in trend)
  let athKey = '';
  let athData = { orders: 0, revenue: 0 };
  for (const [key, data] of trendMap) {
    if (data.revenue > athData.revenue) { athData = data; athKey = key; }
  }
  const allTimeHigh = toStat(athKey || currentKey, athData);

  return {
    currentMonth,
    lastMonth,
    allTimeHigh,
    monthlyTrend,
    vsLastMonth: {
      ordersChange:    pctChange(currentMonth.orders,    lastMonth.orders),
      revenueChange:   pctChange(currentMonth.revenue,   lastMonth.revenue),
      avgTicketChange: pctChange(currentMonth.avgTicket, lastMonth.avgTicket),
    },
    vsATH: {
      revenueProgress: allTimeHigh.revenue > 0 ? Math.round((currentMonth.revenue  / allTimeHigh.revenue)  * 100) : 0,
      ordersProgress:  allTimeHigh.orders  > 0 ? Math.round((currentMonth.orders   / allTimeHigh.orders)   * 100) : 0,
    },
  };
}

// ── Demand by province (last 180 days) ────────────────────────────────────────

export interface ProvinceData {
  province: string;
  orders: number;
  revenue: number;
}

export async function fetchDemandByProvince(): Promise<ProvinceData[]> {
  if (!ACCESS_TOKEN) throw new Error('MAGENTO_ACCESS_TOKEN not configured');

  const today = new Date();
  const from180 = new Date(today.getTime() - 180 * 24 * 60 * 60 * 1000);
  const startDate = from180.toISOString().slice(0, 10);
  const endDate   = today.toISOString().slice(0, 10);

  const orders = await fetchOrdersByPeriod(
    startDate,
    endDate,
    'entity_id,created_at,grand_total,billing_address[region]',
  );

  const map = new Map<string, { orders: number; revenue: number }>();
  for (const o of orders) {
    const province = o.billing_address?.region?.trim() || 'Sin provincia';
    const prev = map.get(province) ?? { orders: 0, revenue: 0 };
    map.set(province, { orders: prev.orders + 1, revenue: prev.revenue + (o.grand_total ?? 0) });
  }

  return Array.from(map.entries())
    .map(([province, data]) => ({ province, orders: data.orders, revenue: Math.round(data.revenue) }))
    .sort((a, b) => b.revenue - a.revenue);
}
