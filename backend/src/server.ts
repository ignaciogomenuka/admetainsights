import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'path';
import { testConnection, fetchErpMensual } from './erpClient';
import { fetchDashboardMetrics } from './magentoClient';
import conversationsRouter from './routes/conversations';
import chatRouter from './routes/chat';
import analyticsRouter from './routes/analytics';
import googleAdsRouter from './routes/googleAds';
import searchConsoleRouter from './routes/searchConsole';
import metaAdsRouter from './routes/metaAds';
import strategyRouter from './routes/strategy';
import magentoRouter from './routes/magento';
import erpRouter from './routes/erp';
import calendarRouter from './routes/calendar';
import inventoryRouter from './routes/inventory';
import authRouter from './routes/auth';
import { requireAuth } from './middleware/requireAuth';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRouter);

app.use('/api/conversations', requireAuth, conversationsRouter);
app.use('/api/conversations', requireAuth, chatRouter);
app.use('/api/analytics', requireAuth, analyticsRouter);
app.use('/api/gads', requireAuth, googleAdsRouter);
app.use('/api/gsc', requireAuth, searchConsoleRouter);
app.use('/api/meta', requireAuth, metaAdsRouter);
app.use('/api/strategy', requireAuth, strategyRouter);
app.use('/api/magento', requireAuth, magentoRouter);
app.use('/api/erp', requireAuth, erpRouter);
app.use('/api/calendar', requireAuth, calendarRouter);
app.use('/api/inventory', requireAuth, inventoryRouter);

// Serve built frontend in production
const frontendDist = path.join(__dirname, '../../frontend/dist');
app.use(express.static(frontendDist));
app.get('*', (_req, res) => {
  res.sendFile(path.join(frontendDist, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`AdMeta Insights backend running on http://localhost:${PORT}`);
  console.log(`Magento: ${process.env.MAGENTO_ACCESS_TOKEN ? 'configured' : 'NOT SET'}`);
  console.log(`ERP SQL Server: ${process.env.ERP_DB_USER ? 'configured' : 'NOT SET'}`);

  // Pre-warm critical connections & caches in background — reduces first-user latency
  setImmediate(() => {
    // ERP: open SQL Server pool + prime monthly trend cache
    testConnection()
      .then(ok => {
        console.log(`[warmup] ERP connection: ${ok ? 'OK' : 'FAILED'}`);
        if (ok) return fetchErpMensual(12);
      })
      .then(() => console.log('[warmup] ERP monthly cache primed'))
      .catch(err => console.warn('[warmup] ERP:', err.message));

    // Magento: prime dashboard cache
    fetchDashboardMetrics()
      .then(() => console.log('[warmup] Magento dashboard cache primed'))
      .catch(err => console.warn('[warmup] Magento:', err.message));
  });
});
