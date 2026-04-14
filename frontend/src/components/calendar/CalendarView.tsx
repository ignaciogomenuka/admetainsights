import { useEffect, useState, useCallback } from 'react';
import {
  fetchCalendarEvents,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
} from '../../api';
import type { CalendarEvent } from '../../api';

const EVENT_TYPES = [
  { value: 'meta',     label: 'Meta Ads',  color: '#3b82f6' },
  { value: 'google',   label: 'Google Ads', color: '#10b981' },
  { value: 'organic',  label: 'Orgánico',   color: '#8b5cf6' },
  { value: 'email',    label: 'Email',      color: '#f59e0b' },
  { value: 'content',  label: 'Contenido',  color: '#ec4899' },
  { value: 'other',    label: 'Otro',       color: '#6b7280' },
];

const STATUS_OPTS = [
  { value: 'planned',   label: 'Planificado' },
  { value: 'active',    label: 'Activo'      },
  { value: 'completed', label: 'Completado'  },
  { value: 'paused',    label: 'Pausado'     },
];

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

function typeColor(eventType: string): string {
  return EVENT_TYPES.find(t => t.value === eventType)?.color ?? '#6b7280';
}

function typeLabel(eventType: string): string {
  return EVENT_TYPES.find(t => t.value === eventType)?.label ?? eventType;
}

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ── Empty event factory ────────────────────────────────────────────────────────

function emptyEvent(date?: string): Partial<CalendarEvent> {
  return {
    title: '',
    description: null,
    event_type: 'meta',
    product_category: null,
    start_date: date ?? toDateStr(new Date()),
    end_date: null,
    budget_ars: null,
    status: 'planned',
    color: '#3b82f6',
  };
}

// ── Event Modal ────────────────────────────────────────────────────────────────

interface ModalProps {
  event: Partial<CalendarEvent>;
  onSave: (e: Partial<CalendarEvent>) => void;
  onDelete?: () => void;
  onClose: () => void;
}

function EventModal({ event: init, onSave, onDelete, onClose }: ModalProps) {
  const [form, setForm] = useState<Partial<CalendarEvent>>(init);

  const set = <K extends keyof CalendarEvent>(k: K, v: CalendarEvent[K] | null) =>
    setForm(prev => ({ ...prev, [k]: v }));

  const handleTypeChange = (type: string) => {
    const color = typeColor(type);
    setForm(prev => ({ ...prev, event_type: type, color }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-surface-card border border-surface-border rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-border">
          <h3 className="text-sm font-semibold text-slate-100">
            {init.id ? 'Editar evento' : 'Nuevo evento'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* Title */}
          <div>
            <label className="text-xs text-slate-400 block mb-1.5">Título *</label>
            <input
              value={form.title ?? ''}
              onChange={e => set('title', e.target.value)}
              placeholder="Nombre de la campaña o publicación"
              className="w-full bg-surface-base border border-surface-border rounded-xl px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-brand"
            />
          </div>

          {/* Type + Status */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1.5">Tipo</label>
              <div className="flex flex-wrap gap-1.5">
                {EVENT_TYPES.map(t => (
                  <button
                    key={t.value}
                    onClick={() => handleTypeChange(t.value)}
                    className={`px-2 py-1 rounded-lg text-xs font-medium transition-all ${
                      form.event_type === t.value
                        ? 'text-white shadow-sm'
                        : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                    }`}
                    style={form.event_type === t.value ? { background: t.color } : {}}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1.5">Estado</label>
              <select
                value={form.status ?? 'planned'}
                onChange={e => set('status', e.target.value)}
                className="w-full bg-surface-base border border-surface-border rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand"
              >
                {STATUS_OPTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1.5">Fecha inicio *</label>
              <input
                type="date"
                value={form.start_date ?? ''}
                onChange={e => set('start_date', e.target.value)}
                className="w-full bg-surface-base border border-surface-border rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1.5">Fecha fin</label>
              <input
                type="date"
                value={form.end_date ?? ''}
                onChange={e => set('end_date', e.target.value || null)}
                className="w-full bg-surface-base border border-surface-border rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          {/* Budget + Category */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1.5">Presupuesto (ARS)</label>
              <input
                type="number"
                value={form.budget_ars ?? ''}
                onChange={e => set('budget_ars', e.target.value ? Number(e.target.value) : null)}
                placeholder="Ej: 500000"
                className="w-full bg-surface-base border border-surface-border rounded-xl px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-brand"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1.5">Categoría / Producto</label>
              <input
                value={form.product_category ?? ''}
                onChange={e => set('product_category', e.target.value || null)}
                placeholder="Ej: Marcadores Copic"
                className="w-full bg-surface-base border border-surface-border rounded-xl px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-xs text-slate-400 block mb-1.5">Notas</label>
            <textarea
              value={form.description ?? ''}
              onChange={e => set('description', e.target.value || null)}
              rows={2}
              placeholder="Objetivo, creativos, URLs..."
              className="w-full bg-surface-base border border-surface-border rounded-xl px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-brand resize-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t border-surface-border">
          <div>
            {onDelete && (
              <button
                onClick={onDelete}
                className="text-xs text-red-400 hover:text-red-300 transition-colors"
              >
                Eliminar
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm text-slate-400 hover:text-slate-200 hover:bg-surface-elevated transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={() => onSave(form)}
              disabled={!form.title?.trim() || !form.start_date}
              className="px-4 py-2 rounded-xl text-sm bg-brand hover:bg-brand-hover text-white font-medium transition-colors disabled:opacity-40"
            >
              Guardar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Calendar ─────────────────────────────────────────────────────────────

export default function CalendarView() {
  const today = new Date();
  const [year, setYear]   = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ mode: 'create' | 'edit'; event: Partial<CalendarEvent> } | null>(null);
  const [view, setView] = useState<'month' | 'list'>('month');

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const from = `${year}-${String(month + 1).padStart(2, '0')}-01`;
      const lastDay = new Date(year, month + 1, 0).getDate();
      const to   = `${year}-${String(month + 1).padStart(2, '0')}-${lastDay}`;
      const data = await fetchCalendarEvents(from, to);
      setEvents(data);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [year, month]);

  useEffect(() => { loadEvents(); }, [loadEvents]);

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };

  const eventsOnDay = (dateStr: string) =>
    events.filter(e => e.start_date <= dateStr && (e.end_date ?? e.start_date) >= dateStr);

  const handleSave = async (form: Partial<CalendarEvent>) => {
    if (!form.title || !form.start_date) return;
    try {
      if (modal?.event.id) {
        const updated = await updateCalendarEvent(modal.event.id, form);
        setEvents(prev => prev.map(e => e.id === updated.id ? updated : e));
      } else {
        const created = await createCalendarEvent(form as Omit<CalendarEvent, 'id'>);
        setEvents(prev => [...prev, created]);
      }
      setModal(null);
    } catch (err) {
      console.error('Failed to save event', err);
    }
  };

  const handleDelete = async () => {
    if (!modal?.event.id) return;
    await deleteCalendarEvent(modal.event.id);
    setEvents(prev => prev.filter(e => e.id !== modal.event.id));
    setModal(null);
  };

  // Build calendar grid
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const todayStr = toDateStr(today);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={prevMonth} className="p-2 rounded-xl hover:bg-surface-card text-slate-400 hover:text-slate-200 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h2 className="text-base font-semibold text-slate-100 min-w-[160px] text-center">
            {MONTHS[month]} {year}
          </h2>
          <button onClick={nextMonth} className="p-2 rounded-xl hover:bg-surface-card text-slate-400 hover:text-slate-200 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <button
            onClick={() => { setYear(today.getFullYear()); setMonth(today.getMonth()); }}
            className="text-xs text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-lg hover:bg-surface-card transition-colors"
          >
            Hoy
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex rounded-xl overflow-hidden border border-surface-border text-xs">
            <button
              onClick={() => setView('month')}
              className={`px-3 py-1.5 transition-colors ${view === 'month' ? 'bg-brand text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Mes
            </button>
            <button
              onClick={() => setView('list')}
              className={`px-3 py-1.5 transition-colors ${view === 'list' ? 'bg-brand text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Lista
            </button>
          </div>

          <button
            onClick={() => setModal({ mode: 'create', event: emptyEvent() })}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand hover:bg-brand-hover text-white text-sm font-medium transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Nuevo evento
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3">
        {EVENT_TYPES.map(t => (
          <div key={t.value} className="flex items-center gap-1.5 text-xs text-slate-400">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: t.color }} />
            {t.label}
          </div>
        ))}
      </div>

      {loading ? (
        <div className="animate-pulse bg-surface-card border border-surface-border rounded-2xl h-96" />
      ) : view === 'month' ? (
        /* Month grid */
        <div className="bg-surface-card border border-surface-border rounded-2xl overflow-hidden">
          {/* Day headers */}
          <div className="grid grid-cols-7 border-b border-surface-border">
            {DAYS.map(d => (
              <div key={d} className="py-3 text-center text-xs font-medium text-slate-500">
                {d}
              </div>
            ))}
          </div>

          {/* Calendar cells */}
          <div className="grid grid-cols-7">
            {cells.map((day, idx) => {
              if (day === null) {
                return <div key={idx} className="min-h-[96px] border-b border-r border-surface-border/50 bg-surface-base/30" />;
              }
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const dayEvents = eventsOnDay(dateStr);
              const isToday = dateStr === todayStr;
              const isWeekend = idx % 7 === 0 || idx % 7 === 6;

              return (
                <div
                  key={idx}
                  className={`min-h-[96px] border-b border-r border-surface-border/50 p-1.5 cursor-pointer hover:bg-surface-elevated/50 transition-colors group ${
                    isWeekend ? 'bg-surface-base/20' : ''
                  }`}
                  onClick={() => setModal({ mode: 'create', event: emptyEvent(dateStr) })}
                >
                  <div className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full mb-1 ${
                    isToday
                      ? 'bg-brand text-white'
                      : 'text-slate-400 group-hover:text-slate-200'
                  }`}>
                    {day}
                  </div>
                  <div className="space-y-0.5">
                    {dayEvents.slice(0, 3).map(e => (
                      <div
                        key={e.id}
                        onClick={ev => { ev.stopPropagation(); setModal({ mode: 'edit', event: e }); }}
                        className="truncate text-[10px] leading-none px-1.5 py-1 rounded-md cursor-pointer hover:opacity-80 transition-opacity"
                        style={{ background: `${e.color}20`, color: e.color, borderLeft: `2px solid ${e.color}` }}
                      >
                        {e.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <p className="text-[10px] text-slate-500 pl-1">+{dayEvents.length - 3} más</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* List view */
        <div className="space-y-2">
          {events.length === 0 ? (
            <div className="text-center py-16 text-slate-500 text-sm">
              No hay eventos en {MONTHS[month]}
            </div>
          ) : (
            events
              .sort((a, b) => a.start_date.localeCompare(b.start_date))
              .map(e => (
                <div
                  key={e.id}
                  onClick={() => setModal({ mode: 'edit', event: e })}
                  className="flex items-center gap-4 bg-surface-card border border-surface-border rounded-xl px-4 py-3 cursor-pointer hover:border-brand/50 transition-colors"
                >
                  <div className="w-1 self-stretch rounded-full" style={{ background: e.color }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-200 truncate">{e.title}</p>
                    {e.product_category && (
                      <p className="text-xs text-slate-500">{e.product_category}</p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0 space-y-0.5">
                    <p className="text-xs text-slate-300">
                      {new Date(e.start_date + 'T00:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}
                      {e.end_date && e.end_date !== e.start_date && (
                        <> → {new Date(e.end_date + 'T00:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}</>
                      )}
                    </p>
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-medium"
                        style={{ background: `${e.color}20`, color: e.color }}>
                        {typeLabel(e.event_type)}
                      </span>
                      {e.budget_ars && (
                        <span className="text-xs text-slate-400">
                          ${e.budget_ars.toLocaleString('es-AR')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {/* Modal */}
      {modal && (
        <EventModal
          event={modal.event}
          onSave={handleSave}
          onDelete={modal.mode === 'edit' ? handleDelete : undefined}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
