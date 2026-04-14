import sql from 'mssql';

const config: sql.config = {
  user: process.env.ERP_DB_USER,
  password: process.env.ERP_DB_PASSWORD,
  server: process.env.ERP_DB_SERVER || '190.210.24.131',
  port: parseInt(process.env.ERP_DB_PORT || '50322', 10),
  database: process.env.ERP_DB_NAME || 'factu_rubens',
  options: {
    trustServerCertificate: true,
    connectTimeout: 30000,
    requestTimeout: 60000,
  },
};

let pool: sql.ConnectionPool | null = null;
let connecting = false;

async function getPool(): Promise<sql.ConnectionPool> {
  if (pool && pool.connected) return pool;
  if (connecting) {
    // Wait up to 10s for in-progress connection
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

// Only real sales: invoiced (CAN) + external (Fiscales)
const BASE_FILTER = `ESTADO = 'CAN' AND grupo_compro_descrip = 'Fiscales'`;

function dateFilter(startDate?: string, endDate?: string): string {
  let w = '';
  if (startDate) w += ` AND CAST(fecha AS DATE) >= '${startDate}'`;
  if (endDate)   w += ` AND CAST(fecha AS DATE) <= '${endDate}'`;
  return w;
}

function depositoFilter(deposito?: string): string {
  if (!deposito) return '';
  return ` AND deposito = '${deposito}'`;
}

const CANAL_LABELS: Record<string, string> = {
  COR: 'Córdoba',
  SAN: 'San Telmo',
  ECO: 'Ecommerce',
  FER: 'Feria',
  '':  'Sin canal',
};

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ErpVenta {
  [key: string]: string | number | Date | null;
}

export interface ErpCanal {
  deposito: string;
  label: string;
  revenue: number;
  margen: number;
  margenPct: number;
  comprobantes: number;
  clientes: number;
}

export interface ErpProvincia {
  provincia: string;
  revenue: number;
  margen: number;
  margenPct: number;
  comprobantes: number;
}

export interface ErpResumen {
  revenue: number;
  margen: number;
  margenPct: number;
  comprobantes: number;
  clientes: number;
  ticketPromedio: number;
  revenueChange: number;
  margenChange: number;
  comprobantesChange: number;
}

export interface ErpMensual {
  periodo: string;
  label: string;
  revenue: number;
  margen: number;
  margenPct: number;
  comprobantes: number;
}

export interface ErpVendedor {
  vendedor: string;
  revenue: number;
  margen: number;
  margenPct: number;
  comprobantes: number;
  clientes: number;
}

export interface ErpCategoria {
  agrupacion1: string;
  agrupacion2: string;
  revenue: number;
  margen: number;
  margenPct: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function pct(a: number, b: number): number {
  if (b === 0) return a > 0 ? 100 : 0;
  return Math.round(((a - b) / b) * 1000) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function periodLabel(p: string): string {
  const MONTHS: Record<string, string> = {
    '01': 'Ene', '02': 'Feb', '03': 'Mar', '04': 'Abr',
    '05': 'May', '06': 'Jun', '07': 'Jul', '08': 'Ago',
    '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dic',
  };
  const y = p.slice(2, 4);
  const m = p.slice(4, 6);
  return `${MONTHS[m] ?? m} ${y}`;
}

// ── Queries ───────────────────────────────────────────────────────────────────

export async function fetchErpResumen(startDate?: string, endDate?: string, deposito?: string): Promise<ErpResumen> {
  const p = await getPool();
  const df = dateFilter(startDate, endDate);
  const dd = depositoFilter(deposito);

  const cur = await p.request().query(`
    SELECT
      SUM(sub_total)       AS revenue,
      SUM(importe_margen)  AS margen,
      COUNT(DISTINCT compro_nro) AS comprobantes,
      COUNT(DISTINCT CLIENTE)    AS clientes
    FROM powerbi_ventas_vista
    WHERE ${BASE_FILTER}${df}${dd}
  `);
  const c = cur.recordset[0];
  const revenue      = round2(c.revenue ?? 0);
  const margen       = round2(c.margen  ?? 0);
  const comprobantes = c.comprobantes ?? 0;
  const clientes     = c.clientes ?? 0;

  let prevRevenue = 0, prevMargen = 0, prevComprobantes = 0;
  if (startDate && endDate) {
    const start = new Date(startDate);
    const end   = new Date(endDate);
    const days  = Math.round((end.getTime() - start.getTime()) / 86400000);
    const prevEnd   = new Date(start.getTime() - 86400000);
    const prevStart = new Date(prevEnd.getTime() - days * 86400000);
    const ps = prevStart.toISOString().slice(0, 10);
    const pe = prevEnd.toISOString().slice(0, 10);
    const prev = await p.request().query(`
      SELECT SUM(sub_total) AS revenue, SUM(importe_margen) AS margen,
             COUNT(DISTINCT compro_nro) AS comprobantes
      FROM powerbi_ventas_vista
      WHERE ${BASE_FILTER}${dd} AND CAST(fecha AS DATE) >= '${ps}' AND CAST(fecha AS DATE) <= '${pe}'
    `);
    prevRevenue      = prev.recordset[0]?.revenue ?? 0;
    prevMargen       = prev.recordset[0]?.margen  ?? 0;
    prevComprobantes = prev.recordset[0]?.comprobantes ?? 0;
  }

  return {
    revenue,
    margen,
    margenPct:         revenue > 0 ? round2((margen / revenue) * 100) : 0,
    comprobantes,
    clientes,
    ticketPromedio:    comprobantes > 0 ? round2(revenue / comprobantes) : 0,
    revenueChange:     pct(revenue,      prevRevenue),
    margenChange:      pct(margen,       prevMargen),
    comprobantesChange:pct(comprobantes, prevComprobantes),
  };
}

export async function fetchErpMensual(months = 12, deposito?: string): Promise<ErpMensual[]> {
  const p = await getPool();
  const dd = depositoFilter(deposito);
  const result = await p.request().query(`
    SELECT TOP ${months * 2}
      periodo,
      SUM(sub_total)      AS revenue,
      SUM(importe_margen) AS margen,
      COUNT(DISTINCT compro_nro) AS comprobantes
    FROM powerbi_ventas_vista
    WHERE ${BASE_FILTER}${dd}
    GROUP BY periodo
    ORDER BY periodo DESC
  `);

  return result.recordset
    .slice(0, months)
    .reverse()
    .map(r => ({
      periodo:     String(r.periodo),
      label:       periodLabel(String(r.periodo)),
      revenue:     round2(r.revenue ?? 0),
      margen:      round2(r.margen  ?? 0),
      margenPct:   r.revenue > 0 ? round2((r.margen / r.revenue) * 100) : 0,
      comprobantes: r.comprobantes ?? 0,
    }));
}

export async function fetchErpVendedores(startDate?: string, endDate?: string, deposito?: string): Promise<ErpVendedor[]> {
  const p = await getPool();
  const df = dateFilter(startDate, endDate);
  const dd = depositoFilter(deposito);
  const result = await p.request().query(`
    SELECT
      vendedor,
      SUM(sub_total)      AS revenue,
      SUM(importe_margen) AS margen,
      COUNT(DISTINCT compro_nro) AS comprobantes,
      COUNT(DISTINCT CLIENTE)    AS clientes
    FROM powerbi_ventas_vista
    WHERE ${BASE_FILTER}${df}${dd}
    GROUP BY vendedor
    ORDER BY revenue DESC
  `);

  return result.recordset.map(r => ({
    vendedor:    String(r.vendedor ?? '').trim(),
    revenue:     round2(r.revenue ?? 0),
    margen:      round2(r.margen  ?? 0),
    margenPct:   r.revenue > 0 ? round2((r.margen / r.revenue) * 100) : 0,
    comprobantes: r.comprobantes ?? 0,
    clientes:    r.clientes ?? 0,
  }));
}

export async function fetchErpCategorias(startDate?: string, endDate?: string, deposito?: string): Promise<ErpCategoria[]> {
  const p = await getPool();
  const df = dateFilter(startDate, endDate);
  const dd = depositoFilter(deposito);
  const result = await p.request().query(`
    SELECT
      agrupacion_1,
      agrupacion_2,
      SUM(sub_total)      AS revenue,
      SUM(importe_margen) AS margen
    FROM powerbi_ventas_vista
    WHERE ${BASE_FILTER}${df}${dd}
      AND agrupacion_1 NOT IN ('S/C', 'Sin Agrupacion', 'Varios')
    GROUP BY agrupacion_1, agrupacion_2
    ORDER BY revenue DESC
  `);

  return result.recordset.map(r => ({
    agrupacion1: String(r.agrupacion_1 ?? '').trim(),
    agrupacion2: String(r.agrupacion_2 ?? '').trim(),
    revenue:     round2(r.revenue ?? 0),
    margen:      round2(r.margen  ?? 0),
    margenPct:   r.revenue > 0 ? round2((r.margen / r.revenue) * 100) : 0,
  }));
}

export async function fetchErpCanales(): Promise<ErpCanal[]> {
  const p = await getPool();
  const result = await p.request().query(`
    SELECT
      ISNULL(deposito, '') AS deposito,
      SUM(sub_total)       AS revenue,
      SUM(importe_margen)  AS margen,
      COUNT(DISTINCT compro_nro) AS comprobantes,
      COUNT(DISTINCT CLIENTE)    AS clientes
    FROM powerbi_ventas_vista
    WHERE ${BASE_FILTER}
    GROUP BY deposito
    ORDER BY revenue DESC
  `);

  return result.recordset.map(r => {
    const dep = String(r.deposito ?? '').trim();
    const rev = round2(r.revenue ?? 0);
    const mar = round2(r.margen  ?? 0);
    return {
      deposito:     dep,
      label:        CANAL_LABELS[dep] ?? dep,
      revenue:      rev,
      margen:       mar,
      margenPct:    rev > 0 ? round2((mar / rev) * 100) : 0,
      comprobantes: r.comprobantes ?? 0,
      clientes:     r.clientes ?? 0,
    };
  });
}

export async function fetchErpProvincias(startDate?: string, endDate?: string, deposito?: string): Promise<ErpProvincia[]> {
  const p = await getPool();
  const df = dateFilter(startDate, endDate);
  const dd = depositoFilter(deposito);
  const result = await p.request().query(`
    SELECT
      COALESCE(NULLIF(TRIM(provincia), ''), 'Sin provincia') AS provincia,
      SUM(sub_total)      AS revenue,
      SUM(importe_margen) AS margen,
      COUNT(DISTINCT compro_nro) AS comprobantes
    FROM powerbi_ventas_vista
    WHERE ${BASE_FILTER}${df}${dd}
    GROUP BY TRIM(provincia)
    ORDER BY revenue DESC
  `);

  return result.recordset.map(r => {
    const rev = round2(r.revenue ?? 0);
    const mar = round2(r.margen  ?? 0);
    return {
      provincia:    String(r.provincia ?? 'Sin provincia'),
      revenue:      rev,
      margen:       mar,
      margenPct:    rev > 0 ? round2((mar / rev) * 100) : 0,
      comprobantes: r.comprobantes ?? 0,
    };
  });
}

// ── Raw ventas table (existing, kept for detail view) ────────────────────────

export async function fetchVentas(params: {
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
}): Promise<{ rows: ErpVenta[]; columns: string[]; total: number }> {
  const p = await getPool();
  const { startDate, endDate, limit = 200, offset = 0 } = params;
  const df = dateFilter(startDate, endDate);
  const where = `${BASE_FILTER}${df}`;

  const countResult = await p.request().query(
    `SELECT COUNT(*) AS total FROM powerbi_ventas_vista WHERE ${where}`
  );
  const total = countResult.recordset[0]?.total ?? 0;

  const dataReq = p.request();
  dataReq.input('limit',  sql.Int, limit);
  dataReq.input('offset', sql.Int, offset);
  const dataResult = await dataReq.query(`
    SELECT compro_nro, fecha, razon_social, nom_fantasia, vendedor,
           agrupacion_1, agrupacion_2, descrip_arti, cantidad,
           precio_neto, sub_total, importe_margen, provincia, ESTADO
    FROM powerbi_ventas_vista
    WHERE ${where}
    ORDER BY fecha DESC
    OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
  `);

  return {
    rows:    dataResult.recordset,
    columns: dataResult.recordset.length > 0 ? Object.keys(dataResult.recordset[0]) : [],
    total,
  };
}

export async function testConnection(): Promise<boolean> {
  try {
    const p = await getPool();
    await p.request().query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
