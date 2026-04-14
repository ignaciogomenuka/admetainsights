/**
 * Conversations persistence — Supabase when configured, SQLite fallback otherwise.
 * SQLite is used locally without Supabase env vars; Supabase takes over in production.
 */
import { getSupabase } from './supabase';
import { getDb } from './db';
import { v4 as uuidv4 } from 'uuid';

function useSupabase(): boolean {
  return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export interface ConversationRow {
  id: string;
  title: string;
  created_at: number;
  updated_at: number;
  session_id?: string | null;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  role: string;
  content: unknown;
  created_at: number;
}

export async function listConversations(): Promise<ConversationRow[]> {
  if (!useSupabase()) {
    return getDb().prepare(
      'SELECT id, title, created_at, updated_at FROM conversations ORDER BY updated_at DESC LIMIT 100'
    ).all() as ConversationRow[];
  }
  const { data } = await getSupabase()
    .from('conversations')
    .select('id, title, created_at, updated_at')
    .order('updated_at', { ascending: false })
    .limit(100);
  return (data ?? []) as ConversationRow[];
}

export async function createConversation(): Promise<ConversationRow> {
  const id = uuidv4();
  const now = Date.now();
  if (!useSupabase()) {
    getDb().prepare(
      'INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)'
    ).run(id, 'New conversation', now, now);
    return { id, title: 'New conversation', created_at: now, updated_at: now };
  }
  const { data } = await getSupabase()
    .from('conversations')
    .insert({ id, title: 'New conversation', created_at: now, updated_at: now })
    .select()
    .single();
  return data as ConversationRow;
}

export async function getConversation(id: string): Promise<(ConversationRow & { messages: MessageRow[] }) | null> {
  if (!useSupabase()) {
    const conv = getDb().prepare('SELECT * FROM conversations WHERE id = ?').get(id) as ConversationRow | undefined;
    if (!conv) return null;
    const msgs = getDb().prepare(
      'SELECT id, role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC'
    ).all(id) as any[];
    return {
      ...conv,
      messages: msgs.map(m => {
        let content: unknown;
        try { content = JSON.parse(m.content as string); } catch { content = [{ type: 'text', text: String(m.content) }]; }
        return { ...m, content };
      })
    };
  }
  const { data: conv } = await getSupabase()
    .from('conversations')
    .select('*')
    .eq('id', id)
    .single();
  if (!conv) return null;
  const { data: msgs } = await getSupabase()
    .from('messages')
    .select('id, role, content, created_at')
    .eq('conversation_id', id)
    .order('created_at', { ascending: true });
  return { ...conv as ConversationRow, messages: (msgs ?? []) as MessageRow[] };
}

export async function renameConversation(id: string, title: string): Promise<boolean> {
  if (!useSupabase()) {
    const r = getDb().prepare(
      'UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?'
    ).run(title.slice(0, 100), Date.now(), id);
    return r.changes > 0;
  }
  const { error } = await getSupabase()
    .from('conversations')
    .update({ title: title.slice(0, 100), updated_at: Date.now() })
    .eq('id', id);
  return !error;
}

export async function getSessionId(conversationId: string): Promise<string | null> {
  if (!useSupabase()) {
    const row = getDb().prepare('SELECT session_id FROM conversations WHERE id = ?').get(conversationId) as { session_id: string | null } | undefined;
    return row?.session_id ?? null;
  }
  const { data } = await getSupabase().from('conversations').select('session_id').eq('id', conversationId).single();
  return (data as any)?.session_id ?? null;
}

export async function setSessionId(conversationId: string, sessionId: string): Promise<void> {
  if (!useSupabase()) {
    getDb().prepare('UPDATE conversations SET session_id = ? WHERE id = ?').run(sessionId, conversationId);
    return;
  }
  await getSupabase().from('conversations').update({ session_id: sessionId }).eq('id', conversationId);
}

export async function deleteConversation(id: string): Promise<boolean> {
  if (!useSupabase()) {
    const r = getDb().prepare('DELETE FROM conversations WHERE id = ?').run(id);
    return r.changes > 0;
  }
  const { error } = await getSupabase().from('conversations').delete().eq('id', id);
  return !error;
}

export async function insertMessage(
  id: string, conversationId: string, role: string, content: unknown
): Promise<void> {
  const now = Date.now();
  if (!useSupabase()) {
    getDb().prepare(
      'INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, conversationId, role, JSON.stringify(content), now);
    getDb().prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, conversationId);
    return;
  }
  await getSupabase().from('messages').insert({ id, conversation_id: conversationId, role, content, created_at: now });
  await getSupabase().from('conversations').update({ updated_at: now }).eq('id', conversationId);
}

export async function insertConversationWithMessage(
  convId: string, title: string, msgId: string, role: string, content: unknown
): Promise<void> {
  const now = Date.now();
  if (!useSupabase()) {
    getDb().prepare(
      'INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)'
    ).run(convId, title, now, now);
    getDb().prepare(
      'INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(msgId, convId, role, JSON.stringify(content), now);
    return;
  }
  await getSupabase().from('conversations').insert({ id: convId, title, created_at: now, updated_at: now });
  await getSupabase().from('messages').insert({ id: msgId, conversation_id: convId, role, content, created_at: now });
}
