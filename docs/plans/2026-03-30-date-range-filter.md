---
# Dynamic Date Range Filter — Global Across All Channels

## Overview
Replace all hardcoded date ranges with a global filter that applies to every API call and tab. The user picks a range once (header picker) and all panels re-fetch with the new range.

## Context
- Issue: closes #18
- All backend clients have hardcoded dates: ga4Client uses '30daysAgo', googleAdsClient uses LAST_30_DAYS in GAQL, searchConsoleClient uses dateRange(28), metaAds routes use date_preset: 'last_30d'
- All frontend components have their own useEffect fetch calls — they need to re-fetch when date changes
- Follow existing patterns: Tailwind surface/slate palette, no external date picker libs (use native <input type="date">)
- TypeScript strict: run `tsc --noEmit` after each task, fix all errors before moving on

## Development Approach
- Testing approach: code-first, `tsc --noEmit` to validate types
- Complete each task fully before moving to the next
- Branch: feature/date-range-filter

---

## Implementation Steps

### Task 1: Backend — Parameterize ga4Client.ts

**Files:**
- Modify: `backend/src/ga4Client.ts`

- [x] Add and export `interface DateRange { startDate: string; endDate: string }` at the top of the file
- [x] Add private helper `function resolveGA4Range(dr?: DateRange): { startDate: string; endDate: string }` that returns `dr` if provided, otherwise returns `{ startDate: '30daysAgo', endDate: 'today' }`
- [x] Remove the old private `dateRange()` function
- [x] Update all 4 exported functions to accept an optional `dr?: DateRange` param and use `resolveGA4Range(dr)` instead of `dateRange()`:
  - `fetchOverview(dr?: DateRange)`
  - `fetchTrafficSources(dr?: DateRange)`
  - `fetchConversions(dr?: DateRange)`
  - `fetchLandingPages(dr?: DateRange)`

---

### Task 2: Backend — Parameterize googleAdsClient.ts

**Files:**
- Modify: `backend/src/googleAdsClient.ts`

- [x] Add private helper at the top:
  ```ts
  function gadsDateFilter(startDate?: string, endDate?: string): string {
    if (startDate && endDate) return `AND segments.date BETWEEN '${startDate}' AND '${endDate}'`;
    return 'AND segments.date DURING LAST_30_DAYS';
  }
  ```
- [x] Update all 4 exported functions to accept `startDate?: string, endDate?: string` as params:
  - `fetchCampaigns(startDate?: string, endDate?: string)`
  - `fetchAdGroups(startDate?: string, endDate?: string)`
  - `fetchKeywords(startDate?: string, endDate?: string)`
  - `fetchSearchTerms(startDate?: string, endDate?: string)`
- [x] In each function's GAQL query, replace `AND segments.date DURING LAST_30_DAYS` with `${gadsDateFilter(startDate, endDate)}`

---

### Task 3: Backend — Parameterize searchConsoleClient.ts

**Files:**
- Modify: `backend/src/searchConsoleClient.ts`

- [x] Replace the private `dateRange(days: number)` function with:
  ```ts
  function resolveDateRange(startDate?: string, endDate?: string): { startDate: string; endDate: string } {
    if (startDate && endDate) return { startDate, endDate };
    const end = new Date();
    const start = new Date(Date.now() - 28 * 86400_000);
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    return { startDate: fmt(start), endDate: fmt(end) };
  }
  ```
- [x] Update `fetchQueries`, `fetchPages`, `fetchDevices` to accept `startDate?: string, endDate?: string` and use `resolveDateRange(startDate, endDate)` instead of `dateRange(28)`
- [x] Update `fetchOverlapWithGAds(startDate?: string, endDate?: string)` to pass dates down to both `fetchQueries(startDate, endDate)` and `fetchKeywords(startDate, endDate)`

---

### Task 4: Backend — Route handlers accept date query params

**Files:**
- Modify: `backend/src/routes/analytics.ts`
- Modify: `backend/src/routes/googleAds.ts`
- Modify: `backend/src/routes/searchConsole.ts`
- Modify: `backend/src/routes/metaAds.ts`

#### analytics.ts
- [x] Add helper before router definition:
  ```ts
  function extractGA4Range(req: Request): import('../ga4Client').DateRange | undefined {
    const { startDate, endDate } = req.query as Record<string, string>;
    if (startDate && endDate) return { startDate, endDate };
    return undefined;
  }
  ```
- [x] Update all 4 GET route handlers to pass `extractGA4Range(req)` to their client calls
- [x] Update the `/insights` streaming route to pass `extractGA4Range(req)` to its internal `fetchOverview()` and `fetchTrafficSources()` calls

#### googleAds.ts
- [x] Add helper:
  ```ts
  function extractDates(req: Request): { startDate?: string; endDate?: string } {
    const { startDate, endDate } = req.query as Record<string, string>;
    return { startDate: startDate || undefined, endDate: endDate || undefined };
  }
  ```
- [x] Update `/campaigns`, `/ad-groups`, `/keywords`, `/search-terms` routes to destructure and pass dates
- [x] Update `/insights` streaming route to pass dates to `fetchCampaigns()` and `fetchKeywords()` calls

#### searchConsole.ts
- [x] Add same `extractDates` helper
- [x] Update `/queries`, `/pages`, `/devices`, `/overlap` routes to pass dates
- [x] Update `/insights` streaming route to pass dates to `fetchQueries()` and `fetchOverlapWithGAds()` calls

#### metaAds.ts
- [x] Add helper:
  ```ts
  function extractMetaDateParams(req: Request): { date_preset?: string; since?: string; until?: string } {
    const { startDate, endDate, datePreset } = req.query as Record<string, string>;
    if (startDate && endDate) return { since: startDate, until: endDate };
    return { date_preset: datePreset || 'last_30d' };
  }
  ```
- [x] Update `/overview` route: pass `{ ...extractMetaDateParams(req), account_id: getAccountId() }` to `get_account_overview` tool call
- [x] Update `/campaigns` route: no date needed (campaigns list has no date filter)
- [x] Update `/insights` route: merge `extractMetaDateParams(req)` into the `get_campaign_insights` tool call
- [x] Update `/insights-stream` route: pass meta date params to both `get_account_overview` and `get_campaign_insights` tool calls

---

### Task 5: Frontend — DateRangeContext

**Files:**
- Create: `frontend/src/context/DateRangeContext.tsx`

- [x] Create the file with this exact implementation:
  ```tsx
  import { createContext, useContext, useState, ReactNode } from 'react';

  export type DatePreset = 'last_7d' | 'last_30d' | 'last_90d' | 'custom';

  interface DateRangeState {
    preset: DatePreset;
    startDate: string;
    endDate: string;
    setPreset: (p: DatePreset) => void;
    setCustomRange: (start: string, end: string) => void;
    toQueryParams: () => string;
  }

  const DateRangeContext = createContext<DateRangeState | null>(null);

  function presetToDates(preset: Exclude<DatePreset, 'custom'>): { startDate: string; endDate: string } {
    const today = new Date();
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    const daysAgo = (n: number) => fmt(new Date(today.getTime() - n * 86400_000));
    switch (preset) {
      case 'last_7d': return { startDate: daysAgo(7), endDate: fmt(today) };
      case 'last_90d': return { startDate: daysAgo(90), endDate: fmt(today) };
      default: return { startDate: daysAgo(30), endDate: fmt(today) };
    }
  }

  export function DateRangeProvider({ children }: { children: ReactNode }) {
    const initial = presetToDates('last_30d');
    const [preset, setPresetState] = useState<DatePreset>('last_30d');
    const [startDate, setStart] = useState(initial.startDate);
    const [endDate, setEnd] = useState(initial.endDate);

    const setPreset = (p: DatePreset) => {
      if (p === 'custom') { setPresetState('custom'); return; }
      const dates = presetToDates(p);
      setPresetState(p);
      setStart(dates.startDate);
      setEnd(dates.endDate);
    };

    const setCustomRange = (start: string, end: string) => {
      setPresetState('custom');
      setStart(start);
      setEnd(end);
    };

    const toQueryParams = () => `?startDate=${startDate}&endDate=${endDate}`;

    return (
      <DateRangeContext.Provider value={{ preset, startDate, endDate, setPreset, setCustomRange, toQueryParams }}>
        {children}
      </DateRangeContext.Provider>
    );
  }

  export function useDateRange() {
    const ctx = useContext(DateRangeContext);
    if (!ctx) throw new Error('useDateRange must be used inside DateRangeProvider');
    return ctx;
  }
  ```

---

### Task 6: Frontend — DateRangePicker component

**Files:**
- Create: `frontend/src/components/DateRangePicker.tsx`

- [x] Create the component:
  ```tsx
  import { useDateRange, DatePreset } from '../context/DateRangeContext';

  const PRESETS: { label: string; value: DatePreset }[] = [
    { label: '7d', value: 'last_7d' },
    { label: '30d', value: 'last_30d' },
    { label: '90d', value: 'last_90d' },
    { label: 'Custom', value: 'custom' },
  ];

  export default function DateRangePicker() {
    const { preset, startDate, endDate, setPreset, setCustomRange } = useDateRange();

    return (
      <div className="flex items-center gap-2 flex-wrap">
        {PRESETS.map(p => (
          <button
            key={p.value}
            onClick={() => setPreset(p.value)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              preset === p.value
                ? 'bg-brand text-white'
                : 'bg-surface-card text-slate-400 hover:text-slate-200 border border-surface-border'
            }`}
          >
            {p.label}
          </button>
        ))}
        {preset === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={e => setCustomRange(e.target.value, endDate)}
              className="px-2 py-1.5 rounded-md text-xs bg-surface-card border border-surface-border text-slate-300"
            />
            <span className="text-slate-500 text-xs">→</span>
            <input
              type="date"
              value={endDate}
              onChange={e => setCustomRange(startDate, e.target.value)}
              className="px-2 py-1.5 rounded-md text-xs bg-surface-card border border-surface-border text-slate-300"
            />
          </div>
        )}
      </div>
    );
  }
  ```

---

### Task 7: Frontend — Update api.ts to accept date params

**Files:**
- Modify: `frontend/src/api.ts`

- [x] Add optional `params = ''` argument to every data-fetching function and append it to the URL. Functions to update:
  - `fetchAnalyticsOverview(params = '')` → `fetch(\`${BASE}/analytics/overview${params}\`)`
  - `fetchTrafficSources(params = '')`
  - `fetchConversions(params = '')`
  - `fetchLandingPages(params = '')`
  - `fetchGAdsCampaigns(params = '')`
  - `fetchGAdsAdGroups(params = '')`
  - `fetchGAdsKeywords(params = '')`
  - `fetchGAdsSearchTerms(params = '')`
  - `fetchGscQueries(params = '')`
  - `fetchGscPages(params = '')`
  - `fetchGscDevices(params = '')`
  - `fetchGscOverlap(params = '')`
  - `fetchMetaOverview(params = '')`
  - `fetchMetaCampaigns(params = '')`
  - `fetchMetaInsights(params = '')`
- [x] Add `params = ''` to streaming functions and append to fetch URL:
  - `streamAnalyticsInsights(callbacks, params = '')`
  - `streamGAdsInsights(callbacks, params = '')`
  - `streamGscInsights(callbacks, params = '')`
  - `streamMetaInsights(callbacks, params = '')`

---

### Task 8: Frontend — Wire DateRangeProvider and DateRangePicker into App.tsx

**Files:**
- Modify: `frontend/src/App.tsx`

- [x] Import `DateRangeProvider` from `./context/DateRangeContext`
- [x] Import `DateRangePicker` from `./components/DateRangePicker`
- [x] Import `useDateRange` from `./context/DateRangeContext`
- [x] Wrap the entire JSX return in `<DateRangeProvider>`
- [x] Create an inner component `AppContent` (inside the same file) that contains all the existing App logic, so that `useDateRange()` can be called inside it
- [x] In `AppContent`, call `const { toQueryParams } = useDateRange()`
- [x] Add a sticky header div above the tab content (visible on all tabs except 'chat') with `DateRangePicker` on the right side:
  ```tsx
  {activeTab !== 'chat' && (
    <div className="flex items-center justify-between px-6 py-3 border-b border-surface-border bg-surface-base flex-shrink-0">
      <span className="text-sm font-medium text-slate-400">
        {activeTab === 'dashboard' ? 'Dashboard' :
         activeTab === 'analytics' ? 'Google Analytics' :
         activeTab === 'meta-ads' ? 'Meta Ads' :
         activeTab === 'google-ads' ? 'Google Ads' : 'Search Console'}
      </span>
      <DateRangePicker />
    </div>
  )}
  ```
- [x] Pass `toQueryParams()` to all 4 streaming insight handlers (`streamAnalyticsInsights`, `streamMetaInsights`, `streamGAdsInsights`, `streamGscInsights`)

---

### Task 9: Frontend — Update all components to use date range context

**Files:**
- Modify: `frontend/src/components/analytics/AnalyticsOverview.tsx`
- Modify: `frontend/src/components/analytics/TrafficSources.tsx`
- Modify: `frontend/src/components/analytics/ConversionsPanel.tsx`
- Modify: `frontend/src/components/meta/AccountOverview.tsx`
- Modify: `frontend/src/components/meta/InsightsTable.tsx`
- Modify: `frontend/src/components/gads/CampaignTable.tsx`
- Modify: `frontend/src/components/gads/KeywordsPanel.tsx`
- Modify: `frontend/src/components/gads/SearchTermsTable.tsx`
- Modify: `frontend/src/components/gsc/QueryTable.tsx`
- Modify: `frontend/src/components/gsc/PagesPanel.tsx`
- Modify: `frontend/src/components/gsc/OverlapAlert.tsx`
- Modify: `frontend/src/components/dashboard/UnifiedDashboard.tsx`

In EACH component:
- [x] Add import: `import { useDateRange } from '../../context/DateRangeContext';` (adjust relative path as needed)
- [x] Inside the component function, add: `const { toQueryParams } = useDateRange();`
- [x] Pass `toQueryParams()` to the API fetch call
- [x] Add `toQueryParams` (or the result of `toQueryParams()` stored in a variable) to the `useEffect` dependency array so the component re-fetches when the date changes

---

### Task 10: TypeScript validation and commit

**Files:** all modified files

- [x] Run `cd /home/ignaciogomenuka/code/ignaciogomenuka/admetainsights && npx tsc --noEmit -p backend/tsconfig.json` — fix all errors
- [x] Run `cd /home/ignaciogomenuka/code/ignaciogomenuka/admetainsights && npx tsc --noEmit -p frontend/tsconfig.json` — fix all errors
- [x] Commit all changes: `git add -A && git commit -m "feat: implement global date range filter across all channels (closes #18)"`
- [x] Push: `git push origin feature/date-range-filter`
