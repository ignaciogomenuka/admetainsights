---
# Google Search Console Integration

## Overview
Pull GSC organic search data into AdMeta Insights so Claude can identify keyword overlap between organic rankings and paid keywords, detect cannibalization, and surface content opportunities to improve campaign landing pages.

## Context
- Files involved: `.env.example`, `backend/src/server.ts`, `backend/src/googleAdsClient.ts`, `frontend/src/App.tsx`, `frontend/src/api.ts`, `frontend/src/components/Sidebar.tsx`
- Related patterns: follow OAuth2 + fetch pattern from `googleAdsClient.ts`; follow SSE streaming pattern from `routes/googleAds.ts` for insights endpoint
- Dependencies: no new npm packages needed (fetch + Anthropic SDK already present)
- Issues: closes #10, #11, #12 (epic #9)

## Development Approach
- Testing approach: code-first, TypeScript tsc --noEmit as validation
- Complete each task fully before moving to the next
- GSC API: POST to `https://searchconsole.googleapis.com/webmasters/v3/sites/{siteUrl}/searchAnalytics/query`
- CRITICAL: no OAuth credentials must appear in API responses

## Implementation Steps

### Task 1: Environment variables

**Files:**
- Modify: `.env.example`

- [x] Add GSC_SITE_URL, GOOGLE_GSC_CLIENT_ID, GOOGLE_GSC_CLIENT_SECRET, GOOGLE_GSC_REFRESH_TOKEN entries to `.env.example`

### Task 2: GSC client module

**Files:**
- Create: `backend/src/searchConsoleClient.ts`

- [x] Create searchConsoleClient.ts with getAccessToken() helper (same OAuth2 refresh pattern as googleAdsClient.ts)
- [x] Export gscQuery() that POSTs to searchAnalytics/query with dimensions + date range
- [x] Export fetchQueries(), fetchPages(), fetchDevices() that normalise GSC rows to plain objects
- [x] Export fetchOverlapWithGAds() that fetches both GSC queries and Google Ads keywords and joins by matching text

### Task 3: Backend routes

**Files:**
- Create: `backend/src/routes/searchConsole.ts`
- Modify: `backend/src/server.ts`

- [x] Create routes/searchConsole.ts with GET /queries, /pages, /devices, /overlap, /insights (SSE)
- [x] /insights fetches GSC top queries + Google Ads keywords and sends cross-channel prompt to Claude
- [x] Register router in server.ts under /api/gsc
- [x] TypeScript check passes

### Task 4: Frontend API helpers

**Files:**
- Modify: `frontend/src/api.ts`

- [x] Add GscQuery, GscPage, GscDevice, GscOverlapItem interfaces
- [x] Add fetchGscQueries(), fetchGscPages(), fetchGscDevices(), fetchGscOverlap() functions
- [x] Add streamGscInsights() SSE helper reusing existing pattern

### Task 5: Frontend components

**Files:**
- Create: `frontend/src/components/gsc/QueryTable.tsx`
- Create: `frontend/src/components/gsc/PagesPanel.tsx`
- Create: `frontend/src/components/gsc/OverlapAlert.tsx`

- [x] QueryTable: sortable, position color-coded (1-3 green, 4-10 yellow, 10+ red)
- [x] PagesPanel: top 10 organic pages with clicks
- [x] OverlapAlert: cannibalization warning list, visually prominent

### Task 6: Wire Search Console tab

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/Sidebar.tsx`

- [x] Add 'search-console' to ActiveTab union
- [x] Render QueryTable, PagesPanel, OverlapAlert + insights button in search-console tab
- [x] Add Search Console nav item to Sidebar
- [x] TypeScript check passes

### Task 7: Verify and archive

- [x] tsc --noEmit passes on backend and frontend
- [x] Close GitHub issues #10, #11, #12, #9
- [x] Move plan to docs/plans/completed/
---
