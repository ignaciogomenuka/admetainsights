import { Router, Request, Response } from 'express';
import {
  fetchVentas,
  fetchErpResumen,
  fetchErpMensual,
  fetchErpVendedores,
  fetchErpCategorias,
  fetchErpCanales,
  fetchErpProvincias,
} from '../erpClient';
import { withCache } from '../middleware/withCache';

const router = Router();

function dates(req: Request) {
  const { startDate, endDate } = req.query as Record<string, string>;
  return { startDate: startDate || undefined, endDate: endDate || undefined };
}

function deposito(req: Request): string | undefined {
  const d = (req.query as Record<string, string>).deposito;
  return d || undefined;
}

function cacheKey(prefix: string) {
  return (req: Request) => {
    const { startDate, endDate } = dates(req);
    const dep = deposito(req) ?? 'all';
    return `${prefix}:${startDate ?? 'all'}:${endDate ?? 'all'}:${dep}`;
  };
}

router.get('/resumen', withCache(cacheKey('erp:resumen'), 15), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = dates(req);
    res.json(await fetchErpResumen(startDate, endDate, deposito(req)));
  } catch (err: any) {
    console.error('[ERP /resumen]', err.message);
    res.status(502).json({ error: err.message });
  }
});

router.get('/mensual', withCache((req) => `erp:mensual:${deposito(req) ?? 'all'}`, 60), async (req: Request, res: Response) => {
  try {
    res.json(await fetchErpMensual(12, deposito(req)));
  } catch (err: any) {
    console.error('[ERP /mensual]', err.message);
    res.status(502).json({ error: err.message });
  }
});

router.get('/vendedores', withCache(cacheKey('erp:vendedores'), 15), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = dates(req);
    res.json(await fetchErpVendedores(startDate, endDate, deposito(req)));
  } catch (err: any) {
    console.error('[ERP /vendedores]', err.message);
    res.status(502).json({ error: err.message });
  }
});

router.get('/categorias', withCache(cacheKey('erp:categorias'), 15), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = dates(req);
    res.json(await fetchErpCategorias(startDate, endDate, deposito(req)));
  } catch (err: any) {
    console.error('[ERP /categorias]', err.message);
    res.status(502).json({ error: err.message });
  }
});

router.get('/canales', withCache(() => 'erp:canales', 60), async (_req: Request, res: Response) => {
  try {
    res.json(await fetchErpCanales());
  } catch (err: any) {
    console.error('[ERP /canales]', err.message);
    res.status(502).json({ error: err.message });
  }
});

router.get('/provincias', withCache(cacheKey('erp:provincias'), 30), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = dates(req);
    res.json(await fetchErpProvincias(startDate, endDate, deposito(req)));
  } catch (err: any) {
    console.error('[ERP /provincias]', err.message);
    res.status(502).json({ error: err.message });
  }
});

router.get('/ventas', async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, limit, offset } = req.query as Record<string, string>;
    res.json(await fetchVentas({
      startDate: startDate || undefined,
      endDate:   endDate   || undefined,
      limit:     limit  ? parseInt(limit,  10) : 200,
      offset:    offset ? parseInt(offset, 10) : 0,
    }));
  } catch (err: any) {
    console.error('[ERP /ventas]', err.message);
    res.status(502).json({ error: err.message });
  }
});

export default router;
