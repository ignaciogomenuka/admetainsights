import { useState, useEffect, useCallback, useRef, Component, type ErrorInfo, type ReactNode } from 'react';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('[ErrorBoundary]', error, info); }
  render() {
    if (this.state.error) {
      return (
        <div className="flex items-center justify-center h-screen bg-surface-base">
          <div className="bg-surface-card border border-red-700/30 rounded-xl p-6 max-w-lg w-full mx-4">
            <p className="text-red-400 font-semibold text-sm mb-2">Algo salió mal</p>
            <pre className="text-xs text-zinc-500 whitespace-pre-wrap break-all">{(this.state.error as Error).message}</pre>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 bg-brand text-white text-xs rounded-lg hover:bg-brand-hover transition-colors"
            >
              Recargar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

import type { Conversation, Message, StreamingState } from './types';
import {
  listConversations, createConversation, getConversation,
  streamChat, streamAnalyticsInsights, streamGAdsInsights,
  streamMetaInsights, checkAuth, logout,
} from './api';
import LoginPage from './components/LoginPage';
import Sidebar from './components/Sidebar';
import type { ActiveTab } from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import InputBar from './components/InputBar';
import AnalyticsOverview from './components/analytics/AnalyticsOverview';
import TrafficSources from './components/analytics/TrafficSources';
import ConversionsPanel from './components/analytics/ConversionsPanel';
import SessionsBreakdown from './components/analytics/SessionsBreakdown';
import CampaignTable from './components/gads/CampaignTable';
import KeywordsPanel from './components/gads/KeywordsPanel';
import SearchTermsTable from './components/gads/SearchTermsTable';
import SearchConsoleTab from './components/gsc/SearchConsoleTab';
import AccountOverview from './components/meta/AccountOverview';
import MetaDrilldown from './components/meta/MetaDrilldown';
import SalesPanel from './components/magento/SalesPanel';
import ErpPanel from './components/erp/ErpPanel';
import InventoryPanel from './components/inventory/InventoryPanel';
import DashboardHome from './components/dashboard/DashboardHome';
import CalendarView from './components/calendar/CalendarView';
import { DateRangeProvider, useDateRange } from './context/DateRangeContext';
import { ToastProvider } from './context/ToastContext';
import DateRangePicker from './components/DateRangePicker';
import PageHeader from './components/ui/PageHeader';
import ToastContainer from './components/ui/Toast';

const TAB_LABELS: Record<ActiveTab, string> = {
  dashboard:       'Dashboard',
  chat:            'Chat IA',
  analytics:       'Google Analytics',
  'meta-ads':      'Meta Ads',
  'google-ads':    'Google Ads',
  'search-console':'Search Console',
  ecommerce:       'Ventas · Magento',
  erp:             'ERP · Ventas',
  inventory:       'Inventario IA',
  calendar:        'Calendario de contenido',
};

const TAB_SUBTITLES: Partial<Record<ActiveTab, string>> = {
  analytics:       'Métricas de GA4',
  'meta-ads':      'Campañas y rendimiento',
  'google-ads':    'Campañas, keywords y search terms',
  'search-console':'Consultas orgánicas y solapamiento paid',
  ecommerce:       'Pedidos y productos Magento',
  erp:             'Datos de ventas ERP',
  inventory:       'ABC · Estacionalidad · Velocidad de rotación',
  calendar:        'Planificación de contenido',
};

function InsightBtn({ onClick, loading, label }: { onClick: () => void; loading: boolean; label: string }) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand hover:bg-brand-hover disabled:opacity-50 text-white text-xs font-medium transition-colors active:scale-[0.98]"
    >
      {loading ? (
        <>
          <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Analizando…
        </>
      ) : (
        <>
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
          {label}
        </>
      )}
    </button>
  );
}

function InsightPanel({ text }: { text: string }) {
  if (!text) return null;
  return (
    <div className="mt-4 p-4 rounded-xl bg-surface-card border border-surface-border text-sm text-zinc-400 whitespace-pre-wrap leading-relaxed">
      {text}
    </div>
  );
}

function AppContent({ onLogout }: { onLogout: () => void }) {
  const { toQueryParams } = useDateRange();
  const [activeTab, setActiveTab]     = useState<ActiveTab>('dashboard');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId]       = useState<string | null>(null);
  const [messages, setMessages]       = useState<Message[]>([]);
  const [input, setInput]             = useState('');
  const [streaming, setStreaming]     = useState<StreamingState | null>(null);
  const [loadingConvs, setLoadingConvs]   = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [insightText, setInsightText]   = useState('');
  const [insightStreaming, setInsightStreaming] = useState(false);
  const [gadsInsightText, setGadsInsightText]   = useState('');
  const [gadsInsightStreaming, setGadsInsightStreaming] = useState(false);
  const [metaInsightText, setMetaInsightText]   = useState('');
  const [metaInsightStreaming, setMetaInsightStreaming] = useState(false);

  useEffect(() => {
    listConversations().then(setConversations).finally(() => setLoadingConvs(false));
  }, []);

  useEffect(() => {
    if (!activeId) { setMessages([]); return; }
    setLoadingMessages(true);
    getConversation(activeId)
      .then(data => { if (data) setMessages(data.messages); })
      .finally(() => setLoadingMessages(false));
  }, [activeId]);

  useEffect(() => {
    const handler = (e: Event) => setInput((e as CustomEvent<string>).detail);
    window.addEventListener('suggested-prompt', handler);
    return () => window.removeEventListener('suggested-prompt', handler);
  }, []);

  const handleNew = useCallback(async () => {
    const conv = await createConversation();
    setConversations(prev => [conv, ...prev]);
    setActiveId(conv.id);
    setMessages([]);
    setInput('');
    setActiveTab('chat');
  }, []);

  const handleSelect = useCallback((id: string) => {
    if (id === activeId) return;
    setActiveId(id);
    setStreaming(null);
    setActiveTab('chat');
  }, [activeId]);

  const handleDelete = useCallback((id: string) => {
    setConversations(prev => prev.filter(c => c.id !== id));
    if (activeId === id) { setActiveId(null); setMessages([]); }
  }, [activeId]);

  const handleRename = useCallback((id: string, title: string) => {
    setConversations(prev => prev.map(c => c.id === id ? { ...c, title } : c));
  }, []);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || streaming?.isStreaming) return;

    let convId = activeId;
    if (!convId) {
      const conv = await createConversation();
      setConversations(prev => [conv, ...prev]);
      setActiveId(conv.id);
      convId = conv.id;
    }

    const tempUserMsg: Message = {
      id: `temp-${Date.now()}`,
      conversation_id: convId,
      role: 'user',
      content: [{ type: 'text', text }],
      created_at: Date.now(),
    };
    setMessages(prev => [...prev, tempUserMsg]);
    setInput('');
    setStreaming({ text: '', toolCalls: [], isStreaming: true });

    streamChat(convId, text, {
      onTextDelta:    (chunk) => setStreaming(prev => prev ? { ...prev, text: prev.text + chunk } : null),
      onToolStart:    (tool)  => setStreaming(prev => prev ? { ...prev, toolCalls: [...prev.toolCalls, { ...tool, isLoading: true }] } : null),
      onToolResult:   (id, result, isError) => setStreaming(prev => prev ? {
        ...prev, toolCalls: prev.toolCalls.map(t => t.id === id ? { ...t, result, isLoading: false, isError } : t),
      } : null),
      onTitleUpdate:  (title) => setConversations(prev => prev.map(c => c.id === convId ? { ...c, title } : c)),
      onDone: () => {
        if (convId) {
          getConversation(convId).then(data => {
            if (!data) return;
            setMessages(data.messages);
            setConversations(prev => prev.map(c => c.id === convId ? { ...c, updated_at: Date.now() } : c));
          }).catch(() => {});
        }
        setStreaming(null);
      },
      onError: (message) => setStreaming(prev => prev ? { ...prev, isStreaming: false, error: message } : null),
    });
  }, [input, activeId, streaming]);

  const handleGenerateInsights    = useCallback(() => { if (insightStreaming) return; setInsightText(''); setInsightStreaming(true); streamAnalyticsInsights({ onTextDelta: c => setInsightText(p => p + c), onDone: () => setInsightStreaming(false), onError: () => setInsightStreaming(false) }, toQueryParams()); }, [insightStreaming, toQueryParams]);
  const handleGenerateMetaInsights = useCallback(() => { if (metaInsightStreaming) return; setMetaInsightText(''); setMetaInsightStreaming(true); streamMetaInsights({ onTextDelta: c => setMetaInsightText(p => p + c), onDone: () => setMetaInsightStreaming(false), onError: () => setMetaInsightStreaming(false) }, toQueryParams()); }, [metaInsightStreaming, toQueryParams]);
  const handleGenerateGAdsInsights = useCallback(() => { if (gadsInsightStreaming) return; setGadsInsightText(''); setGadsInsightStreaming(true); streamGAdsInsights({ onTextDelta: c => setGadsInsightText(p => p + c), onDone: () => setGadsInsightStreaming(false), onError: () => setGadsInsightStreaming(false) }, toQueryParams()); }, [gadsInsightStreaming, toQueryParams]);

  const isStreaming   = streaming?.isStreaming ?? false;
  const showDatePicker = !['dashboard', 'calendar', 'chat', 'inventory'].includes(activeTab);

  return (
    <div className="flex h-screen overflow-hidden bg-surface-base">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        activeTab={activeTab}
        onSelect={handleSelect}
        onNew={handleNew}
        onDelete={handleDelete}
        onRename={handleRename}
        onTabChange={setActiveTab}
        isLoading={loadingConvs}
        onLogout={onLogout}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden" data-testid="main-content">
        {/* Top bar — all tabs except chat */}
        {activeTab !== 'chat' && (
          <PageHeader
            title={TAB_LABELS[activeTab]}
            subtitle={TAB_SUBTITLES[activeTab]}
            actions={showDatePicker ? <DateRangePicker /> : undefined}
          />
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto scrollbar-thin">
          {activeTab === 'dashboard' ? (
            <div className="p-6" data-testid="dashboard-container"><DashboardHome /></div>
          ) : activeTab === 'calendar' ? (
            <div className="p-6"><CalendarView /></div>
          ) : activeTab === 'analytics' ? (
            <div className="p-6 space-y-6">
              <AnalyticsOverview />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <TrafficSources />
                <ConversionsPanel />
              </div>
              <SessionsBreakdown />
              <div>
                <InsightBtn onClick={handleGenerateInsights} loading={insightStreaming} label="Generar análisis" />
                <InsightPanel text={insightText} />
              </div>
            </div>
          ) : activeTab === 'meta-ads' ? (
            <div className="p-6 space-y-6">
              <AccountOverview />
              <MetaDrilldown />
              <div>
                <InsightBtn onClick={handleGenerateMetaInsights} loading={metaInsightStreaming} label="Analizar Meta Ads" />
                <InsightPanel text={metaInsightText} />
              </div>
            </div>
          ) : activeTab === 'google-ads' ? (
            <div className="p-6 space-y-6">
              <CampaignTable />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <KeywordsPanel />
                <SearchTermsTable />
              </div>
              <div>
                <InsightBtn onClick={handleGenerateGAdsInsights} loading={gadsInsightStreaming} label="Analizar Google Ads" />
                <InsightPanel text={gadsInsightText} />
              </div>
            </div>
          ) : activeTab === 'search-console' ? (
            <SearchConsoleTab />
          ) : activeTab === 'ecommerce' ? (
            <div className="p-6"><SalesPanel /></div>
          ) : activeTab === 'erp' ? (
            <div className="p-6"><ErpPanel /></div>
          ) : activeTab === 'inventory' ? (
            <div className="p-6"><InventoryPanel /></div>
          ) : (
            /* Chat */
            <>
              {activeId && (
                <div className="flex items-center px-6 py-3 border-b border-surface-border flex-shrink-0">
                  <h2 className="text-xs font-medium text-zinc-400 truncate">
                    {conversations.find(c => c.id === activeId)?.title ?? 'Conversación'}
                  </h2>
                  {isStreaming && (
                    <span className="ml-3 text-xs text-brand animate-pulse">Analizando…</span>
                  )}
                </div>
              )}
              {loadingMessages ? (
                <div className="flex-1 flex items-center justify-center text-zinc-600 text-sm">Cargando…</div>
              ) : (
                <ChatWindow messages={messages} streaming={streaming} conversationId={activeId} />
              )}
              <InputBar value={input} onChange={setInput} onSend={handleSend} disabled={isStreaming} />
            </>
          )}
        </div>
      </div>

      <ToastContainer />
    </div>
  );
}

export default function App() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const checked = useRef(false);

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    checkAuth().then(setAuthenticated).catch(() => setAuthenticated(false));
  }, []);

  if (authenticated === null) return null;
  if (!authenticated) return <LoginPage onSuccess={() => setAuthenticated(true)} />;

  return (
    <ErrorBoundary>
      <ToastProvider>
        <DateRangeProvider>
          <AppContent onLogout={async () => { await logout(); setAuthenticated(false); }} />
        </DateRangeProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
