import { createContext, useContext, useState, useMemo, useCallback, ReactNode } from 'react';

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

  const queryParams = useMemo(() => `?startDate=${startDate}&endDate=${endDate}`, [startDate, endDate]);
  const toQueryParams = useCallback(() => queryParams, [queryParams]);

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
