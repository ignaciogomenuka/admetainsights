import { useDateRange, type DatePreset } from '../context/DateRangeContext';

const PRESETS: { label: string; value: DatePreset }[] = [
  { label: '7d',  value: 'last_7d'  },
  { label: '30d', value: 'last_30d' },
  { label: '90d', value: 'last_90d' },
  { label: 'Custom', value: 'custom' },
];

export default function DateRangePicker() {
  const { preset, startDate, endDate, setPreset, setCustomRange } = useDateRange();

  return (
    <div className="flex items-center gap-1.5 flex-wrap" data-testid="date-range-picker">
      <div className="flex items-center rounded-lg border border-surface-border overflow-hidden">
        {PRESETS.map(p => (
          <button
            key={p.value}
            onClick={() => setPreset(p.value)}
            className={`px-3 py-1.5 text-xs font-medium transition-colors ${
              preset === p.value
                ? 'bg-brand text-white'
                : 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {preset === 'custom' && (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={startDate}
            onChange={e => setCustomRange(e.target.value, endDate)}
            className="px-2.5 py-1.5 rounded-lg text-xs bg-surface-elevated border border-surface-border text-zinc-300 focus:outline-none focus:border-brand/50"
          />
          <span className="text-zinc-600 text-xs">—</span>
          <input
            type="date"
            value={endDate}
            onChange={e => setCustomRange(startDate, e.target.value)}
            className="px-2.5 py-1.5 rounded-lg text-xs bg-surface-elevated border border-surface-border text-zinc-300 focus:outline-none focus:border-brand/50"
          />
        </div>
      )}
    </div>
  );
}
