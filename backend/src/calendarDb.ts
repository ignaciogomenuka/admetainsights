import { getSupabase } from './supabase';
import { getDb } from './db';
import { v4 as uuidv4 } from 'uuid';

function useSupabase(): boolean {
  return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  event_type: string;
  product_category: string | null;
  start_date: string;
  end_date: string | null;
  budget_ars: number | null;
  status: string;
  color: string;
  created_at: number | string;
  updated_at: number | string;
}

export interface CreateEventInput {
  title: string;
  description?: string;
  event_type: string;
  product_category?: string;
  start_date: string;
  end_date?: string;
  budget_ars?: number;
  status?: string;
  color?: string;
}

export async function listEvents(from?: string, to?: string): Promise<CalendarEvent[]> {
  if (useSupabase()) {
    const sb = getSupabase();
    let q = sb.from('calendar_events').select('*').order('start_date', { ascending: true });
    if (from) q = q.gte('start_date', from);
    if (to)   q = q.lte('start_date', to);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data ?? []) as CalendarEvent[];
  }

  const db = getDb();
  let sql = 'SELECT * FROM calendar_events';
  const params: string[] = [];
  if (from && to) {
    sql += ' WHERE start_date >= ? AND start_date <= ?';
    params.push(from, to);
  } else if (from) {
    sql += ' WHERE start_date >= ?';
    params.push(from);
  } else if (to) {
    sql += ' WHERE start_date <= ?';
    params.push(to);
  }
  sql += ' ORDER BY start_date ASC';
  return db.prepare(sql).all(...params) as CalendarEvent[];
}

export async function createEvent(input: CreateEventInput): Promise<CalendarEvent> {
  const id  = uuidv4();
  const now = Date.now();

  if (useSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from('calendar_events')
      .insert({ id, ...input, created_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as CalendarEvent;
  }

  const db = getDb();
  const row = {
    id,
    title: input.title,
    description: input.description ?? null,
    event_type: input.event_type,
    product_category: input.product_category ?? null,
    start_date: input.start_date,
    end_date: input.end_date ?? null,
    budget_ars: input.budget_ars ?? null,
    status: input.status ?? 'planned',
    color: input.color ?? '#6366f1',
    created_at: now,
    updated_at: now,
  };
  db.prepare(`
    INSERT INTO calendar_events
      (id, title, description, event_type, product_category, start_date, end_date, budget_ars, status, color, created_at, updated_at)
    VALUES
      (@id, @title, @description, @event_type, @product_category, @start_date, @end_date, @budget_ars, @status, @color, @created_at, @updated_at)
  `).run(row);
  return { ...row };
}

export async function updateEvent(id: string, input: Partial<CreateEventInput>): Promise<CalendarEvent | null> {
  const now = Date.now();

  if (useSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from('calendar_events')
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (error) return null;
    return data as CalendarEvent;
  }

  const db = getDb();
  const sets = Object.keys(input).map(k => `${k} = @${k}`).join(', ');
  if (!sets) return null;
  db.prepare(`UPDATE calendar_events SET ${sets}, updated_at = @updated_at WHERE id = @id`)
    .run({ ...input, updated_at: now, id });
  return db.prepare('SELECT * FROM calendar_events WHERE id = ?').get(id) as CalendarEvent | null;
}

export async function deleteEvent(id: string): Promise<boolean> {
  if (useSupabase()) {
    const sb = getSupabase();
    const { error } = await sb.from('calendar_events').delete().eq('id', id);
    return !error;
  }
  const db = getDb();
  const result = db.prepare('DELETE FROM calendar_events WHERE id = ?').run(id);
  return result.changes > 0;
}
