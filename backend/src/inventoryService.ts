import sql from 'mssql';

const config: sql.config = {
  user: process.env.ERP_DB_USER,
  password: process.env.ERP_DB_PASSWORD,
  server: process.env.ERP_DB_SERVER || '190.210.24.131',
  port: parseInt(process.env.ERP_DB_PORT || '50322', 10),
  database: process.env.ERP_DB_NAME || 'factu_rubens',
  options: { trustServerCertificate: true, connectTimeout: 30000, requestTimeout: 60000 },
};

let pool: sql.ConnectionPool | null = null;
let connecting = false;

async function getPool(): Promise<sql.ConnectionPool> {
  if (pool && pool.connected) return pool;
  if (connecting) {
    for (let i = 0; i < 100; i++) {
      await new Promise(r => setTimeout(r, 100));
      if (pool && pool.connected) return pool;
    }
  }
  connecting = true;
  try {
    pool = await new sql.ConnectionPool(config).connect();
    pool.on('error', () => { pool = null; });
    return pool;
  } finally {
    connecting = false;
  }
}

const BASE_FILTER = `ESTADO = 'CAN' AND grupo_compro_descrip = 'Fiscales'`;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ── Types ──────────────────────────────────────────────────────────────────────

export type AbcClass = 'A' | 'B' | 'C';

export interface AbcCategory {
  name: string;
  revenue: number;
  qty: number;
  pct: number;
  cumPct: number;
  class: AbcClass;
}

export interface AbcArticle {
  article: string;
  category: string;
  revenue: number;
  qty: number;
  pct: number;
  cumPct: number;
  class: AbcClass;
}

export interface AbcResult {
  categories: AbcCategory[];
  articles: AbcArticle[];
  summary: {
    totalCategories: number;
    totalArticles: number;
    classA: number;
    classB: number;
    classC: number;
    classARevenuePct: number;
    periodMonths: number;
  };
}

export interface SeasonalityMonth {
  month: number;
  label: string;
  index: number;
  avgRevenue: number;
  signal: 'peak' | 'normal' | 'low';
}

export interface SeasonalityResult {
  indices: SeasonalityMonth[];
  currentMonth: SeasonalityMonth;
  overallMonthlyAvg: number;
  dataPointsPerMonth: number;
}

export interface VelocityArticle {
  article: string;
  category: string;
  qty30d: number;
  qty90d: number;
  qty12m: number;
  dailyAvg: number;
  velocityRatio: number;
  class: 'hot' | 'normal' | 'slow';
}

export interface VelocityResult {
  hot: VelocityArticle[];
  slow: VelocityArticle[];
  summary: {
    totalArticles: number;
    hotCount: number;
    slowCount: number;
    normalCount: number;
    avgDailyUnits: number;
  };
}

// ── ABC Classification ─────────────────────────────────────────────────────────

function assignAbc<T extends { revenue: number }>(
  items: T[],
  totalRevenue: number
): (T & { pct: number; cumPct: number; class: AbcClass })[] {
  let cumulative = 0;
  return items.map(item => {
    cumulative += item.revenue;
    const cumPct = round2((cumulative / totalRevenue) * 100);
    const pct    = round2((item.revenue / totalRevenue) * 100);
    const cls: AbcClass = cumPct <= 80 ? 'A' : cumPct <= 95 ? 'B' : 'C';
    return { ...item, pct, cumPct, class: cls };
  });
}

export async function fetchAbcClassification(months = 12): Promise<AbcResult> {
  const p = await getPool();

  const [catResult, artResult] = await Promise.all([
    p.request().query(`
      SELECT
        agrupacion_1              AS category,
        SUM(sub_total)            AS revenue,
        SUM(ISNULL(cantidad, 0))  AS qty
      FROM powerbi_ventas_vista
      WHERE ${BASE_FILTER}
        AND agrupacion_1 NOT IN ('S/C', 'Sin Agrupacion', 'Varios')
        AND CAST(fecha AS DATE) >= CAST(DATEADD(month, -${months}, GETDATE()) AS DATE)
      GROUP BY agrupacion_1
      ORDER BY revenue DESC
    `),
    p.request().query(`
      SELECT TOP 300
        LTRIM(RTRIM(descrip_arti)) AS article,
        agrupacion_1               AS category,
        SUM(sub_total)             AS revenue,
        SUM(ISNULL(cantidad, 0))   AS qty
      FROM powerbi_ventas_vista
      WHERE ${BASE_FILTER}
        AND CAST(fecha AS DATE) >= CAST(DATEADD(month, -${months}, GETDATE()) AS DATE)
        AND descrip_arti IS NOT NULL
        AND LTRIM(RTRIM(descrip_arti)) != ''
      GROUP BY LTRIM(RTRIM(descrip_arti)), agrupacion_1
      ORDER BY revenue DESC
    `),
  ]);

  const rawCats = catResult.recordset as { category: string; revenue: number; qty: number }[];
  const rawArts = artResult.recordset as { article: string; category: string; revenue: number; qty: number }[];

  const totalCatRevenue = rawCats.reduce((s, c) => s + (c.revenue ?? 0), 0);
  const totalArtRevenue = rawArts.reduce((s, a) => s + (a.revenue ?? 0), 0);

  const categories = assignAbc(
    rawCats.map(c => ({ name: c.category, revenue: round2(c.revenue ?? 0), qty: c.qty ?? 0 })),
    totalCatRevenue
  );

  const articles = assignAbc(
    rawArts.map(a => ({ article: a.article, category: a.category, revenue: round2(a.revenue ?? 0), qty: a.qty ?? 0 })),
    totalArtRevenue
  );

  const classA = articles.filter(a => a.class === 'A').length;
  const classB = articles.filter(a => a.class === 'B').length;
  const classC = articles.filter(a => a.class === 'C').length;
  const classARevenuePct = round2(articles.filter(a => a.class === 'A').reduce((s, a) => s + a.revenue, 0) / totalArtRevenue * 100);

  return {
    categories,
    articles,
    summary: {
      totalCategories: categories.length,
      totalArticles:   articles.length,
      classA,
      classB,
      classC,
      classARevenuePct,
      periodMonths: months,
    },
  };
}

// ── Seasonality Index ──────────────────────────────────────────────────────────

const MONTH_LABELS: Record<number, string> = {
  1: 'Ene', 2: 'Feb', 3: 'Mar', 4: 'Abr', 5: 'May', 6: 'Jun',
  7: 'Jul', 8: 'Ago', 9: 'Sep', 10: 'Oct', 11: 'Nov', 12: 'Dic',
};

export async function fetchSeasonalityIndex(months = 24): Promise<SeasonalityResult> {
  const p = await getPool();

  const result = await p.request().query(`
    SELECT
      periodo,
      SUM(sub_total) AS revenue
    FROM powerbi_ventas_vista
    WHERE ${BASE_FILTER}
      AND CAST(fecha AS DATE) >= CAST(DATEADD(month, -${months}, GETDATE()) AS DATE)
    GROUP BY periodo
    ORDER BY periodo ASC
  `);

  const rows = result.recordset as { periodo: string; revenue: number }[];
  if (rows.length === 0) {
    const now = new Date();
    const empty: SeasonalityMonth = { month: now.getMonth() + 1, label: MONTH_LABELS[now.getMonth() + 1], index: 1, avgRevenue: 0, signal: 'normal' };
    return { indices: [], currentMonth: empty, overallMonthlyAvg: 0, dataPointsPerMonth: 0 };
  }

  // Group revenue by month-number across all years
  const byMonth: Record<number, number[]> = {};
  for (const row of rows) {
    const monthNum = parseInt(String(row.periodo).slice(4, 6), 10);
    if (!byMonth[monthNum]) byMonth[monthNum] = [];
    byMonth[monthNum].push(row.revenue ?? 0);
  }

  const overallMonthlyAvg = rows.reduce((s, r) => s + (r.revenue ?? 0), 0) / rows.length;
  const avgPointsPerMonth = round2(rows.length / Object.keys(byMonth).length);

  const indices: SeasonalityMonth[] = Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const revenues = byMonth[month] ?? [];
    const avgRevenue = revenues.length > 0
      ? round2(revenues.reduce((s, v) => s + v, 0) / revenues.length)
      : 0;
    const index = overallMonthlyAvg > 0 ? round2(avgRevenue / overallMonthlyAvg) : 0;
    const signal: SeasonalityMonth['signal'] = index >= 1.1 ? 'peak' : index <= 0.9 ? 'low' : 'normal';
    return { month, label: MONTH_LABELS[month], index, avgRevenue, signal };
  });

  const currentMonthNum = new Date().getMonth() + 1;
  const currentMonth = indices.find(i => i.month === currentMonthNum) ?? indices[0];

  return {
    indices,
    currentMonth,
    overallMonthlyAvg: round2(overallMonthlyAvg),
    dataPointsPerMonth: avgPointsPerMonth,
  };
}

// ── Velocity Analysis ──────────────────────────────────────────────────────────

export async function fetchVelocityAnalysis(): Promise<VelocityResult> {
  const p = await getPool();

  const result = await p.request().query(`
    SELECT TOP 500
      LTRIM(RTRIM(descrip_arti))  AS article,
      agrupacion_1                AS category,
      SUM(CASE
        WHEN CAST(fecha AS DATE) >= CAST(DATEADD(day, -30, GETDATE()) AS DATE)
        THEN ISNULL(cantidad, 0) ELSE 0
      END) AS qty30d,
      SUM(CASE
        WHEN CAST(fecha AS DATE) >= CAST(DATEADD(day, -90, GETDATE()) AS DATE)
        THEN ISNULL(cantidad, 0) ELSE 0
      END) AS qty90d,
      SUM(ISNULL(cantidad, 0)) AS qty12m
    FROM powerbi_ventas_vista
    WHERE ${BASE_FILTER}
      AND CAST(fecha AS DATE) >= CAST(DATEADD(month, -12, GETDATE()) AS DATE)
      AND descrip_arti IS NOT NULL
      AND LTRIM(RTRIM(descrip_arti)) != ''
    GROUP BY LTRIM(RTRIM(descrip_arti)), agrupacion_1
    HAVING SUM(ISNULL(cantidad, 0)) > 0
    ORDER BY SUM(CASE
      WHEN CAST(fecha AS DATE) >= CAST(DATEADD(day, -30, GETDATE()) AS DATE)
      THEN ISNULL(cantidad, 0) ELSE 0
    END) DESC
  `);

  const rows = result.recordset as {
    article: string; category: string;
    qty30d: number; qty90d: number; qty12m: number;
  }[];

  if (rows.length === 0) {
    return { hot: [], slow: [], summary: { totalArticles: 0, hotCount: 0, slowCount: 0, normalCount: 0, avgDailyUnits: 0 } };
  }

  // Daily avg based on 90-day window (more stable than 30d)
  const dailyAvgs = rows.map(r => (r.qty90d ?? 0) / 90);
  const overallAvg = dailyAvgs.reduce((s, v) => s + v, 0) / dailyAvgs.length;

  const articles: VelocityArticle[] = rows.map((r, i) => {
    const dailyAvg   = round2(dailyAvgs[i]);
    const velocityRatio = overallAvg > 0 ? round2(dailyAvg / overallAvg) : 0;
    const cls = velocityRatio >= 2 ? 'hot' : (velocityRatio <= 0.25 || r.qty90d === 0) ? 'slow' : 'normal';
    return {
      article:  r.article,
      category: r.category ?? '',
      qty30d:   r.qty30d  ?? 0,
      qty90d:   r.qty90d  ?? 0,
      qty12m:   r.qty12m  ?? 0,
      dailyAvg,
      velocityRatio,
      class: cls,
    };
  });

  const hot    = articles.filter(a => a.class === 'hot').sort((a, b) => b.velocityRatio - a.velocityRatio);
  const slow   = articles.filter(a => a.class === 'slow').sort((a, b) => a.qty90d - b.qty90d);

  return {
    hot,
    slow,
    summary: {
      totalArticles: articles.length,
      hotCount:      hot.length,
      slowCount:     slow.length,
      normalCount:   articles.filter(a => a.class === 'normal').length,
      avgDailyUnits: round2(overallAvg),
    },
  };
}
