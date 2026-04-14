import { useEffect, useRef } from 'react';
import type { Message, StreamingState } from '../types';
import MessageBubble from './MessageBubble';

interface Props {
  messages: Message[];
  streaming: StreamingState | null;
  conversationId: string | null;
}

const SUGGESTED_PROMPTS = [
  'Resumen del rendimiento de mi cuenta publicitaria este mes',
  'Qué campañas están gastando más? Son rentables?',
  'Cuál fue mi ROAS en los últimos 30 días?',
  'Mostrarme todas las campañas activas y su estado',
  'Qué campañas debería pausar y por qué?',
];

function EmptyConversation() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center" data-testid="empty-conversation">
      <div className="w-12 h-12 rounded-2xl bg-zinc-800 border border-zinc-700 flex items-center justify-center mb-4">
        <svg className="w-6 h-6 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      </div>
      <h1 className="text-base font-semibold text-zinc-100 mb-1">AdMeta Insights</h1>
      <p className="text-sm text-zinc-500 mb-6 max-w-sm leading-relaxed">
        Asistente de marketing con IA. Consultá sobre campañas, rendimiento y obtené recomendaciones accionables.
      </p>
      <p className="text-xs text-zinc-600">Seleccioná una conversación o iniciá una nueva</p>
    </div>
  );
}

function EmptyChat() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8" data-testid="empty-chat">
      <div className="w-12 h-12 rounded-2xl bg-zinc-800 border border-zinc-700 flex items-center justify-center mb-4">
        <svg className="w-6 h-6 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
        </svg>
      </div>
      <h2 className="text-sm font-semibold text-zinc-200 mb-1">Qué querés analizar?</h2>
      <p className="text-xs text-zinc-500 mb-6">Sugerencias para empezar:</p>
      <div className="grid gap-2 w-full max-w-md">
        {SUGGESTED_PROMPTS.map((p, i) => (
          <button
            key={i}
            onClick={() => window.dispatchEvent(new CustomEvent('suggested-prompt', { detail: p }))}
            className="text-left px-4 py-3 rounded-xl bg-surface-elevated border border-surface-border hover:border-brand/30 hover:bg-zinc-800 text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ChatWindow({ messages, streaming, conversationId }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming?.text, streaming?.toolCalls.length]);

  if (!conversationId) return <EmptyConversation />;
  if (messages.length === 0 && !streaming) return <EmptyChat />;

  const streamingMessage: Message | null = streaming
    ? {
        id: 'streaming',
        conversation_id: conversationId,
        role: 'assistant',
        content: streaming.text ? [{ type: 'text', text: streaming.text }] : [],
        created_at: Date.now(),
      }
    : null;

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin" data-testid="chat-window">
      <div className="max-w-3xl mx-auto px-4 py-6">
        {messages.map(msg => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {streamingMessage && (
          <MessageBubble
            message={streamingMessage}
            streamingToolCalls={streaming?.toolCalls}
            isStreaming={streaming?.isStreaming}
          />
        )}

        {streaming?.error && (
          <div className="flex gap-3 mb-4">
            <div className="w-8 h-8 rounded-xl bg-red-950 border border-red-800/50 flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="bg-red-950/50 border border-red-800/40 rounded-2xl px-4 py-3">
              <p className="text-sm text-red-300">{streaming.error}</p>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
