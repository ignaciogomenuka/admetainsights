import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Message, StreamingToolCall } from '../types';
import ToolCallBlock from './ToolCallBlock';

interface Props {
  message: Message;
  streamingToolCalls?: StreamingToolCall[];
  isStreaming?: boolean;
}

export default function MessageBubble({ message, streamingToolCalls, isStreaming }: Props) {
  const isUser = message.role === 'user';

  const textContent = message.content
    .filter(b => b.type === 'text')
    .map(b => (b as { type: 'text'; text: string }).text)
    .join('');

  const toolUseBlocks = message.content.filter(b => b.type === 'tool_use') as Array<{
    type: 'tool_use'; id: string; name: string; input: Record<string, unknown>
  }>;

  if (isUser) {
    return (
      <div className="flex justify-end mb-4">
        <div className="max-w-[75%] bg-brand rounded-2xl rounded-br-sm px-4 py-3">
          <p className="text-sm text-white leading-relaxed whitespace-pre-wrap">{textContent}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3 mb-6">
      <div className="w-8 h-8 rounded-full bg-surface-card border border-surface-border flex items-center justify-center flex-shrink-0 mt-1">
        <span className="text-sm">📊</span>
      </div>
      <div className="flex-1 min-w-0">
        {/* Tool calls (historical) */}
        {toolUseBlocks.map(block => {
          const streamCall = streamingToolCalls?.find(t => t.id === block.id);
          const call: StreamingToolCall = streamCall || {
            id: block.id,
            name: block.name,
            input: block.input,
            isLoading: false
          };
          return <ToolCallBlock key={block.id} tool={call} />;
        })}

        {/* Streaming tool calls (not yet saved) */}
        {streamingToolCalls?.filter(t => !toolUseBlocks.find(b => b.id === t.id)).map(tool => (
          <ToolCallBlock key={tool.id} tool={tool} />
        ))}

        {/* Message text */}
        {textContent && (
          <div className="prose prose-invert prose-sm max-w-none text-slate-200
            prose-headings:text-slate-100 prose-headings:font-semibold
            prose-strong:text-slate-100
            prose-code:text-indigo-300 prose-code:bg-surface-card prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-xs
            prose-pre:bg-surface-card prose-pre:border prose-pre:border-surface-border
            prose-a:text-brand prose-a:no-underline hover:prose-a:underline
            prose-blockquote:border-brand prose-blockquote:text-slate-400
            prose-table:text-sm
            prose-th:text-slate-300 prose-th:font-semibold
            prose-td:text-slate-300
            prose-hr:border-surface-border
            prose-li:text-slate-300">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{textContent}</ReactMarkdown>
          </div>
        )}

        {/* Streaming cursor */}
        {isStreaming && !textContent && (
          <span className="flex gap-1 items-center mt-1">
            <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '300ms' }} />
          </span>
        )}
        {isStreaming && textContent && (
          <span className="inline-block w-0.5 h-4 bg-brand animate-pulse ml-0.5 align-text-bottom" />
        )}
      </div>
    </div>
  );
}
