import { useRef, useEffect } from 'react';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  disabled: boolean;
  placeholder?: string;
}

export default function InputBar({ value, onChange, onSend, disabled, placeholder }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.style.height = 'auto';
      ref.current.style.height = Math.min(ref.current.scrollHeight, 200) + 'px';
    }
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && value.trim()) onSend();
    }
  };

  const canSend = !disabled && value.trim().length > 0;

  return (
    <div className="border-t border-surface-border bg-surface-base px-4 py-3 flex-shrink-0">
      <div className="max-w-3xl mx-auto">
        <div className={`flex items-end gap-3 bg-surface-elevated rounded-xl border px-4 py-3 transition-colors ${
          disabled
            ? 'border-surface-border opacity-80'
            : 'border-surface-border focus-within:border-brand/40'
        }`}>
          <textarea
            ref={ref}
            value={value}
            onChange={e => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={placeholder ?? 'Preguntá sobre tus campañas…'}
            rows={1}
            data-testid="message-input"
            className="flex-1 bg-transparent text-sm text-zinc-200 placeholder-zinc-600 outline-none resize-none leading-relaxed min-h-[24px] font-sans"
          />
          <button
            onClick={onSend}
            disabled={!canSend}
            data-testid="send-button"
            className={`flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
              canSend
                ? 'bg-brand hover:bg-brand-hover text-white active:scale-95'
                : 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
            }`}
          >
            {disabled ? (
              <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            )}
          </button>
        </div>
        <p className="text-[10px] text-zinc-700 text-center mt-2 select-none">
          Enter para enviar · Shift+Enter nueva línea
        </p>
      </div>
    </div>
  );
}
