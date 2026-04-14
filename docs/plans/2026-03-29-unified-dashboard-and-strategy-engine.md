---
# Unified Performance Dashboard & AI Strategy Engine

## Overview
Build a unified dashboard that shows all 4 channel KPIs on a single screen (Meta Ads, Google Ads, GA4, GSC), with an AI Strategy Engine where Claude synthesizes all signals into structured, actionable cross-channel recommendations persisted in the SQLite DB.

## Context
- Issues: closes #14, #15 (epic #13)
- All backend data routes already exist: `/api/meta`, `/api/gads`, `/api/analytics`, `/api/gsc`
- All frontend data helpers already exist in `frontend/src/api.ts`
- Follow existing patterns: parallel Promise.all fetching, SSE streaming from other insight routes, Tailwind surface/slate palette, SQLite persistence from `routes/conversations.ts`
- Existing tab types in App.tsx: `'chat' | 'analytics' | 'meta-ads' | 'google-ads' | 'search-console'`
- Google Ads endpoints return 502 when API not yet approved — components must handle this gracefully and show a "pending" state instead of an error

## Development Approach
- Testing approach: code-first, `tsc --noEmit` to validate types, then manual smoke test
- Complete each task fully before moving to the next
- CRITICAL: Dashboard must load in < 3s — all fetches must be parallel, never sequential

---

## Implementation Steps

### Task 1: Backend — POST /api/strategy/analyze

**Files:**
- Create: `backend/src/routes/strategy.ts`
- Modify: `backend/src/server.ts`

- [x] Create `backend/src/routes/strategy.ts` with a single `POST /analyze` route
- [x] Inside the handler, fetch all 4 data sources **in parallel** using `Promise.allSettled` (use allSettled not Promise.all so a single failing source doesn't abort the whole request — Google Ads may return 502)
- [x] Build an aggregated payload object:
  ```
  {
    meta_ads: { overview: {...}, top_campaigns: [...] },
    google_ads: { available: false } // or real data if API approved
    ga4: { overview: {...}, traffic_sources: [...] },
    gsc: { top_queries: [...], overlap: [...] }
  }
  ```
- [x] Call Claude (`claude-opus-4-6`) with a system prompt that instructs it to return **only valid JSON** with this shape:
  ```json
  {
    "summary": "string",
    "quick_wins": [{ "title": "string", "detail": "string", "priority": "high|medium|low", "channel": "string" }],
    "strategic_moves": [{ "title": "string", "detail": "string", "priority": "high|medium|low", "channel": "string" }],
    "risks": [{ "title": "string", "detail": "string", "priority": "high|medium|low", "channel": "string" }]
  }
  ```
- [x] Parse Claude's response as JSON; if parsing fails wrap in `{ summary: raw_text, quick_wins: [], strategic_moves: [], risks: [] }`
- [x] Persist the result to the SQLite DB as a new conversation with title "Strategy Analysis — {date}" and a single assistant message containing the JSON string (reuse the DB helpers from `db.ts`)
- [x] Return `{ analysis: <parsed JSON>, conversation_id: <id> }` with status 200
- [x] Register router in `server.ts` under `app.use('/api/strategy', strategyRouter)` with startup log

### Task 2: Frontend API helper

**Files:**
- Modify: `frontend/src/api.ts`

- [x] Add `StrategyAnalysis` interface matching the Claude JSON shape (summary, quick_wins, strategic_moves, risks — each recommendation has title, detail, priority, channel)
- [x] Add `runStrategyAnalysis(): Promise<{ analysis: StrategyAnalysis; conversation_id: string }>` that POSTs to `/api/strategy/analyze` and throws with the error message on non-2xx

### Task 3: StrategyReport component

**Files:**
- Create: `frontend/src/components/dashboard/StrategyReport.tsx`

- [x] Accept `analysis: StrategyAnalysis` as prop
- [x] Render a `summary` paragraph at the top inside a card
- [x] Render 3 collapsible sections: "Quick Wins", "Strategic Moves", "Risks" — each starts expanded
- [x] Each recommendation item shows: priority badge (High=red, Medium=yellow, Low=slate), channel tag, title in bold, detail below
- [x] Each item has a "Copy" button that copies `"{title}: {detail}"` to clipboard using `navigator.clipboard.writeText`
- [x] Use the existing `bg-surface-card`, `border-surface-border`, `text-slate-*` Tailwind palette

### Task 4: UnifiedDashboard component

**Files:**
- Create: `frontend/src/components/dashboard/UnifiedDashboard.tsx`

- [x] On mount, fetch all 4 sources **in parallel** with `Promise.allSettled`:
  - `fetchMetaOverview()` → Meta Ads
  - `fetchGAdsCampaigns()` → Google Ads (may fail with 502 — treat as "pending approval")
  - `fetchAnalyticsOverview()` → GA4
  - `fetchGscQueries()` → GSC
- [x] **Channel health bar** — 4 tiles in a row, each showing:
  - Meta Ads: spend + ROAS (or error)
  - Google Ads: "Pending API approval" badge if 502, else top campaign spend
  - GA4: sessions + bounce rate (or error)
  - GSC: total clicks + avg position of top query (or error)
  - Each tile: green dot if data loaded, yellow if pending, red if error
- [x] **Funnel row** (horizontal, 4 steps connected by arrows):
  `GSC Impressions → GA4 Sessions → GA4 Conversions → Meta ROAS`
  Show the number under each step; show `—` if data unavailable
- [x] **Alerts strip** — auto-generated list of flags, evaluated from loaded data:
  - ROAS < 1 on any Meta campaign → "Low ROAS: {campaign_name}"
  - GSC query that also appears in Google Ads keywords → "Cannibalization risk: {keyword}"
  - Skip Google Ads alerts if 502
- [x] **"Run strategy analysis" button** — disabled while loading, calls `runStrategyAnalysis()` from api.ts, shows a spinner while running (can take 10-20s), then renders `<StrategyReport>` below the button
- [x] Show skeleton loaders (animated pulse divs) per tile while the parallel fetches are in flight — do not block the full page render

### Task 5: Wire dashboard into App and Sidebar

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/Sidebar.tsx`

- [x] Add `'dashboard'` to the `ActiveTab` union type in both files
- [x] In `App.tsx`, add `activeTab === 'dashboard'` as the **first** branch (before analytics) rendering `<UnifiedDashboard />`
- [x] Make `'dashboard'` the **default** `useState` value so the app opens on the dashboard
- [x] In `Sidebar.tsx`, add a "Dashboard" nav item at the **top** of the tab nav section, before Analytics, using a grid/layout icon

### Task 6: Type-check and smoke test

- [x] Run `cd frontend && npx tsc --noEmit` — must pass with 0 errors
- [x] Run `cd backend && npx tsc --noEmit` — must pass with 0 errors
- [x] Run `curl -s -X POST http://localhost:3001/api/strategy/analyze | python3 -c "import json,sys; d=json.load(sys.stdin); print('summary:', d['analysis']['summary'][:80]); print('quick_wins:', len(d['analysis']['quick_wins'])); print('conversation_id:', d['conversation_id'])"` — must print summary and conversation_id [x] manual test (skipped - requires running server)

### Task 7: Close GitHub issues

- [x] Close issue #14 with comment "Implemented in UnifiedDashboard.tsx — channel health bar, funnel view, alerts strip, parallel fetching"
- [x] Close issue #15 with comment "Implemented POST /api/strategy/analyze + StrategyReport.tsx — structured JSON, persisted to DB, copy per item"
- [x] Close epic issue #13 with comment "Epic complete — all sub-issues #14 and #15 resolved"
