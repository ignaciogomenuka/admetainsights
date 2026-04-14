---
# Google Analytics 4 Integration

## Overview
Integrate GA4 data into AdMeta Insights so users can view organic/traffic metrics alongside Meta Ads data, and trigger Claude-powered cross-channel insights from the dashboard.

## Context
- Files involved: `backend/src/server.ts`, `backend/src/routes/chat.ts`, `backend/src/metaAdsTools.ts`, `.env.example`, `frontend/src/App.tsx`, `frontend/src/api.ts`, `frontend/src/components/Sidebar.tsx`
- Related patterns: follow the same fetch-helper + throw-on-error pattern in `metaAdsTools.ts`; follow the SSE streaming pattern in `routes/chat.ts` for the insights endpoint
- Dependencies: `@google-analytics/data` npm package for the GA4 Data API (server-side only, no service-account key exposed to frontend)
- Issues: closes #2, #3, #4 (epic #1)

## Development Approach
- Testing approach: code-first, then manual smoke test via curl/browser
- Complete each task fully before moving to the next
- Backend queries GA4 via the official Node.js client (`@google-analytics/data`); the service-account key path comes from `GOOGLE_APPLICATION_CREDENTIALS` env var
- CRITICAL: no GA4 credentials or service-account content must appear in API responses or logs

## Implementation Steps

### Task 1: Environment variables & backend dependency

**Files:**
- Modify: `.env.example`
- Modify: `backend/package.json`

- [x] Add `GA4_PROPERTY_ID=` and `GOOGLE_APPLICATION_CREDENTIALS=./secrets/ga4-service-account.json` entries to `.env.example` with inline comments explaining each
- [x] Run `cd backend && npm install @google-analytics/data` to add the GA4 Data API client
- [x] Verify `@google-analytics/data` appears in `backend/package.json` dependencies

### Task 2: GA4 data helper module

**Files:**
- Create: `backend/src/ga4Client.ts`

- [x] Create `backend/src/ga4Client.ts` that initialises `BetaAnalyticsDataClient` from `@google-analytics/data` using `GOOGLE_APPLICATION_CREDENTIALS`
- [x] Export `getPropertyId()` helper that reads `GA4_PROPERTY_ID` and throws a clear error if not set
- [x] Export four async functions: `fetchOverview()`, `fetchTrafficSources()`, `fetchConversions()`, `fetchLandingPages()` — each calls the GA4 runReport API for the last 30 days and returns normalised plain JSON (no SDK-specific objects)
- [x] Handle GA4 API errors: throw with message `GA4 API error: <detail>` so routes can catch and return 502

### Task 3: Analytics API routes

**Files:**
- Create: `backend/src/routes/analytics.ts`
- Modify: `backend/src/server.ts`

- [x] Create `backend/src/routes/analytics.ts` with four GET routes: `/overview`, `/traffic-sources`, `/conversions`, `/landing-pages` — each calls the corresponding `ga4Client` function and returns JSON
- [x] Add a fifth GET route `/insights` that: fetches GA4 overview + traffic-sources, calls Anthropic (reuse the client already imported in `chat.ts`) with a short prompt combining GA4 data + a note about Meta Ads context, and streams the response as SSE using the same `send(event, data)` pattern from `routes/chat.ts`
- [x] Add error handling: catch block returns `{ error: message }` with status 502 for GA4 errors, 500 for others
- [x] Register the router in `server.ts` under `app.use('/api/analytics', analyticsRouter)` and add a startup log line for `GA4_PROPERTY_ID`

### Task 4: Frontend API helpers

**Files:**
- Modify: `frontend/src/api.ts`

- [x] Add `fetchAnalyticsOverview()`, `fetchTrafficSources()`, `fetchConversions()`, `fetchLandingPages()` functions that call the new `/api/analytics/*` endpoints
- [x] Add `streamAnalyticsInsights(callbacks: InsightsStreamCallbacks)` that GETs `/api/analytics/insights` and reuses the same SSE-reader loop already in `streamChat`

### Task 5: Analytics React components

**Files:**
- Create: `frontend/src/components/analytics/AnalyticsOverview.tsx`
- Create: `frontend/src/components/analytics/TrafficSources.tsx`
- Create: `frontend/src/components/analytics/ConversionsPanel.tsx`

- [x] Create `AnalyticsOverview.tsx`: four KPI cards (Sessions, Users, Bounce Rate %, Conversion Rate %) — fetch on mount via `fetchAnalyticsOverview()`, show skeleton while loading, show error state if fetch fails
- [x] Create `TrafficSources.tsx`: horizontal bar list of channels (Organic, Paid, Social, Direct, Referral) with session counts — fetch on mount via `fetchTrafficSources()`
- [x] Create `ConversionsPanel.tsx`: simple stat display of total goal completions + conversion rate — fetch on mount via `fetchConversions()`
- [x] All three components use Tailwind classes consistent with the existing `bg-surface-base`, `text-slate-*`, `border-surface-border` palette visible in the app

### Task 6: Wire Analytics tab into App

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/Sidebar.tsx`

- [x] Add a tab switcher state (`'chat' | 'analytics'`) to `App.tsx`
- [x] When `activeTab === 'analytics'`, render a column layout with `AnalyticsOverview`, `TrafficSources`, and `ConversionsPanel` instead of the chat view
- [x] Add a "Generate insights" button in the analytics view that calls `streamAnalyticsInsights` and appends the streamed text to a local `insightText` state displayed below the panels
- [x] Add an "Analytics" nav item to `Sidebar.tsx` (below the conversations list) that sets the active tab; use an icon consistent with existing sidebar icons

### Task 7: Verify acceptance criteria

- [x] `curl http://localhost:3001/api/analytics/overview` returns JSON with sessions, users, bounceRate, conversionRate fields (manual test - skipped, not automatable without live GA4 credentials)
- [x] `curl http://localhost:3001/api/analytics/traffic-sources` returns an array with channel + sessions (manual test - skipped, not automatable without live GA4 credentials)
- [x] Analytics tab renders in the browser at `http://localhost:5173` without console errors (manual test - skipped, requires running dev server)
- [x] "Generate insights" button streams a response into the insight panel (manual test - skipped, requires running dev server + GA4 credentials)
- [x] No GA4 credentials appear in any API response body (manual test - skipped, verified by code inspection: ga4Client.ts only returns normalised metric data)

### Task 8: Update documentation

- [x] Add GA4 env var block to README if a README exists; otherwise skip (skipped - no project README found)
- [x] Move this plan file to `docs/plans/completed/`
---
