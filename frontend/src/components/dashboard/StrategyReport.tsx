import { useState } from 'react';
import type { StrategyAnalysis, StrategyRecommendation } from '../../api';

function PriorityBadge({ priority }: { priority: StrategyRecommendation['priority'] }) {
  const cls =
    priority === 'high'
      ? 'bg-red-900/40 text-red-300 border-red-700/40'
      : priority === 'medium'
      ? 'bg-yellow-900/40 text-yellow-300 border-yellow-700/40'
      : 'bg-slate-700/40 text-slate-400 border-slate-600/40';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${cls}`}>
      {priority.charAt(0).toUpperCase() + priority.slice(1)}
    </span>
  );
}

function ChannelTag({ channel }: { channel: string }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-surface-elevated text-slate-400 border border-surface-border">
      {channel}
    </span>
  );
}

function RecommendationItem({ item }: { item: StrategyRecommendation }) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(`${item.title}: ${item.detail}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="bg-surface-card border border-surface-border rounded-lg p-4 flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <PriorityBadge priority={item.priority} />
        <ChannelTag channel={item.channel} />
      </div>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-100">{item.title}</p>
          <p className="text-sm text-slate-400 mt-1">{item.detail}</p>
        </div>
        <button
          onClick={handleCopy}
          className="shrink-0 text-xs text-slate-500 hover:text-slate-300 border border-surface-border rounded px-2 py-1 transition-colors"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

function CollapsibleSection({
  title,
  items,
}: {
  title: string;
  items: StrategyRecommendation[];
}) {
  const [open, setOpen] = useState(true);

  return (
    <div className="bg-surface-card border border-surface-border rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-surface-elevated/50 transition-colors"
      >
        <span className="text-sm font-semibold text-slate-200">{title}</span>
        <span className="text-slate-500 text-xs">{open ? '▲' : '▼'} {items.length}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 flex flex-col gap-3">
          {items.length === 0 ? (
            <p className="text-sm text-slate-500 italic">No items in this category.</p>
          ) : (
            items.map((item, i) => <RecommendationItem key={i} item={item} />)
          )}
        </div>
      )}
    </div>
  );
}

export default function StrategyReport({ analysis }: { analysis: StrategyAnalysis }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="bg-surface-card border border-surface-border rounded-xl p-4">
        <p className="text-sm font-semibold text-slate-300 mb-2">Summary</p>
        <p className="text-sm text-slate-400 leading-relaxed">{analysis.summary}</p>
      </div>
      <CollapsibleSection title="Quick Wins" items={analysis.quick_wins} />
      <CollapsibleSection title="Strategic Moves" items={analysis.strategic_moves} />
      <CollapsibleSection title="Risks" items={analysis.risks} />
    </div>
  );
}
