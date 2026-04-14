import { useState } from 'react';
import type { Conversation } from '../types';
import { deleteConversation, renameConversation } from '../api';

export type ActiveTab =
  | 'dashboard' | 'chat' | 'analytics' | 'meta-ads' | 'google-ads'
  | 'search-console' | 'ecommerce' | 'erp' | 'calendar' | 'inventory';

interface Props {
  conversations: Conversation[];
  activeId: string | null;
  activeTab: ActiveTab;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onTabChange: (tab: ActiveTab) => void;
  isLoading: boolean;
  onLogout: () => void;
}

interface NavItem {
  tab: ActiveTab;
  label: string;
  icon: React.ReactNode;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

function Icon({ d, d2 }: { d: string; d2?: string }) {
  return (
    <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d={d} />
      {d2 && <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d={d2} />}
    </svg>
  );
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'General',
    items: [
      {
        tab: 'dashboard',
        label: 'Dashboard',
        icon: <Icon d="M3 13.5V19a1 1 0 001 1h5v-6H3zm0 0V6a1 1 0 011-1h4a1 1 0 011 1v7.5M15 20h5a1 1 0 001-1v-5.5m0 0H15m6 0V9a1 1 0 00-1-1h-4a1 1 0 00-1 1v5.5M9 13.5h6" />,
      },
      {
        tab: 'chat',
        label: 'Chat IA',
        icon: <Icon d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />,
      },
    ],
  },
  {
    label: 'Publicidad',
    items: [
      {
        tab: 'meta-ads',
        label: 'Meta Ads',
        icon: <Icon d="M13 10V3L4 14h7v7l9-11h-7z" />,
      },
      {
        tab: 'google-ads',
        label: 'Google Ads',
        icon: <Icon d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z" />,
      },
      {
        tab: 'analytics',
        label: 'Analytics',
        icon: <Icon d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />,
      },
      {
        tab: 'search-console',
        label: 'Search Console',
        icon: <Icon d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />,
      },
    ],
  },
  {
    label: 'Negocio',
    items: [
      {
        tab: 'ecommerce',
        label: 'Ventas',
        icon: <Icon d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />,
      },
      {
        tab: 'erp',
        label: 'ERP',
        icon: <Icon d="M4 7h16M4 12h16M4 17h10" />,
      },
      {
        tab: 'inventory',
        label: 'Inventario IA',
        icon: <Icon d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />,
      },
      {
        tab: 'calendar',
        label: 'Calendario',
        icon: <Icon d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />,
      },
    ],
  },
];

export default function Sidebar({
  conversations, activeId, activeTab,
  onSelect, onNew, onDelete, onRename, onTabChange, isLoading, onLogout,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [editingId, setEditingId]   = useState<string | null>(null);
  const [editValue, setEditValue]   = useState('');
  const [hoveredId, setHoveredId]   = useState<string | null>(null);

  const isChat    = activeTab === 'chat';
  const showLabels = expanded || isChat;

  const startEdit = (conv: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditValue(conv.title);
  };

  const commitEdit = async (id: string) => {
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== conversations.find(c => c.id === id)?.title) {
      await renameConversation(id, trimmed);
      onRename(id, trimmed);
    }
    setEditingId(null);
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('¿Eliminar esta conversación?')) return;
    await deleteConversation(id);
    onDelete(id);
  };

  return (
    <aside
      data-testid="sidebar"
      className={`flex-shrink-0 flex flex-col h-full bg-surface-sidebar border-r border-surface-border transition-all duration-200 ${
        showLabels ? 'w-56' : 'w-[52px]'
      }`}
    >
      {/* Brand header */}
      <div className="flex items-center gap-2.5 px-3 py-3 border-b border-surface-border min-h-[52px]">
        <button
          onClick={() => setExpanded(e => !e)}
          className="w-7 h-7 rounded-lg bg-brand flex-shrink-0 flex items-center justify-center text-white font-bold text-xs hover:bg-brand-hover transition-colors"
          title="Toggle sidebar"
          aria-label="Toggle sidebar"
        >
          AR
        </button>
        {showLabels && (
          <div className="overflow-hidden min-w-0">
            <p className="text-xs font-semibold text-zinc-100 whitespace-nowrap tracking-tight">Artística Rubens</p>
            <p className="text-[10px] text-zinc-500 whitespace-nowrap">Marketing OS</p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-shrink-0 py-2 px-2 space-y-3 overflow-y-auto">
        {NAV_GROUPS.map((group, gi) => (
          <div key={group.label}>
            {showLabels && (
              <p className="px-2 mb-1 text-[10px] font-semibold text-zinc-600 uppercase tracking-widest">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map(item => {
                const isActive = activeTab === item.tab;
                return (
                  <button
                    key={item.tab}
                    onClick={() => onTabChange(item.tab)}
                    title={!showLabels ? item.label : undefined}
                    data-testid={`nav-${item.tab}`}
                    className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-xs font-medium transition-colors relative group ${
                      isActive
                        ? 'bg-zinc-800 text-zinc-100'
                        : 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/60'
                    }`}
                  >
                    <span className="flex-shrink-0">{item.icon}</span>
                    {showLabels && (
                      <span className="whitespace-nowrap overflow-hidden text-ellipsis">{item.label}</span>
                    )}
                    {isActive && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-4 bg-brand rounded-r-full" />
                    )}
                  </button>
                );
              })}
            </div>
            {gi < NAV_GROUPS.length - 1 && (
              <div className="mt-3 mx-2 border-t border-surface-border" />
            )}
          </div>
        ))}
      </nav>

      {/* Chat history — only when on chat tab */}
      {isChat && (
        <div className="flex-1 border-t border-surface-border flex flex-col min-h-0 mt-1">
          <div className="px-3 py-2.5 flex items-center justify-between flex-shrink-0">
            <p className="text-[10px] font-semibold text-zinc-600 uppercase tracking-widest">
              Conversaciones
            </p>
            <button
              onClick={onNew}
              data-testid="new-conversation"
              className="w-5 h-5 rounded-md bg-brand hover:bg-brand-hover text-white flex items-center justify-center transition-colors"
              title="Nueva conversación"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
              </svg>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5 scrollbar-thin">
            {isLoading ? (
              <div className="space-y-1.5 px-1 py-2">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-7 bg-zinc-800/60 rounded-md animate-pulse" />
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <div className="text-center py-6 text-zinc-600 text-xs">
                Sin conversaciones
              </div>
            ) : (
              conversations.map(conv => (
                <div
                  key={conv.id}
                  onClick={() => onSelect(conv.id)}
                  onMouseEnter={() => setHoveredId(conv.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className={`group relative rounded-lg cursor-pointer transition-colors ${
                    activeId === conv.id
                      ? 'bg-zinc-800'
                      : 'hover:bg-zinc-800/60'
                  }`}
                >
                  {editingId === conv.id ? (
                    <input
                      autoFocus
                      value={editValue}
                      onChange={e => setEditValue(e.target.value)}
                      onBlur={() => commitEdit(conv.id)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') commitEdit(conv.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      onClick={e => e.stopPropagation()}
                      className="w-full px-2.5 py-1.5 bg-transparent text-xs text-zinc-100 outline-none"
                    />
                  ) : (
                    <div className="flex items-center px-2.5 py-1.5">
                      <span className="flex-1 text-xs text-zinc-400 truncate pr-1">{conv.title}</span>
                      {(hoveredId === conv.id || activeId === conv.id) && (
                        <div className="flex gap-0.5 flex-shrink-0">
                          <button
                            onClick={e => startEdit(conv, e)}
                            className="p-0.5 rounded text-zinc-600 hover:text-zinc-300 transition-colors"
                            title="Renombrar"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                            </svg>
                          </button>
                          <button
                            onClick={e => handleDelete(conv.id, e)}
                            className="p-0.5 rounded text-zinc-600 hover:text-red-400 transition-colors"
                            title="Eliminar"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Footer — logout */}
      <div className="border-t border-surface-border p-2 flex-shrink-0">
        <button
          onClick={onLogout}
          title="Cerrar sesión"
          data-testid="logout-button"
          className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800/60 transition-colors"
        >
          <svg className="w-[18px] h-[18px] flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
              d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          {showLabels && <span className="text-xs whitespace-nowrap">Cerrar sesión</span>}
        </button>
      </div>
    </aside>
  );
}
