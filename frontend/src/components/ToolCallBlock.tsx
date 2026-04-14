import { useState } from 'react';
import type { StreamingToolCall } from '../types';

const TOOL_LABELS: Record<string, string> = {
  get_ad_accounts: 'Fetching ad accounts',
  get_campaigns: 'Loading campaigns',
  get_campaign_insights: 'Fetching campaign metrics',
  get_ad_sets: 'Loading ad sets',
  get_ads: 'Loading ads',
  get_account_overview: 'Fetching account overview',
  get_adset_insights: 'Fetching ad set metrics'
};

const TOOL_ICONS: Record<string, string> = {
  get_ad_accounts: '🏢',
  get_campaigns: '📣',
  get_campaign_insights: '📊',
  get_ad_sets: '🎯',
  get_ads: '🖼️',
  get_account_overview: '📈',
  get_adset_insights: '📉'
};

interface Props {
  tool: StreamingToolCall;
}

export default function ToolCallBlock({ tool }: Props) {
  const [expanded, setExpanded] = useState(false);
  const label = TOOL_LABELS[tool.name] || tool.name;
  const icon = TOOL_ICONS[tool.name] || '🔧';

  return (
    <div className="my-2 rounded-lg border border-surface-border bg-surface-elevated overflow-hidden">
      <button
        onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-surface-card transition-colors text-left"
      >
        <span className="text-base">{icon}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-300">{label}</span>
            {tool.isLoading && (
              <span className="flex gap-0.5">
                <span className="w-1 h-1 rounded-full bg-brand animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1 h-1 rounded-full bg-brand animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1 h-1 rounded-full bg-brand animate-bounce" style={{ animationDelay: '300ms' }} />
              </span>
            )}
            {!tool.isLoading && !tool.isError && (
              <span className="text-xs text-emerald-400 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                Done
              </span>
            )}
            {!tool.isLoading && tool.isError && (
              <span className="text-xs text-red-400 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                Error
              </span>
            )}
          </div>
          <div className="text-xs text-slate-500 font-mono truncate">
            {tool.name}({Object.keys(tool.input).join(', ')})
          </div>
        </div>
        <svg
          className={`w-4 h-4 text-slate-500 transition-transform ${expanded ? 'rotate-180' : ''}`}
          fill="none" stroke="currentColor" viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {expanded && (
        <div className="border-t border-surface-border px-3 py-2 space-y-2">
          <div>
            <div className="text-xs text-slate-500 font-medium mb-1">Input</div>
            <pre className="text-xs text-slate-300 bg-surface-base rounded p-2 overflow-x-auto">
              {JSON.stringify(tool.input, null, 2)}
            </pre>
          </div>
          {tool.result !== undefined && (
            <div>
              <div className="text-xs text-slate-500 font-medium mb-1">Result</div>
              <pre className={`text-xs rounded p-2 overflow-x-auto max-h-60 ${
                tool.isError ? 'text-red-300 bg-red-950/30' : 'text-slate-300 bg-surface-base'
              }`}>
                {JSON.stringify(tool.result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
