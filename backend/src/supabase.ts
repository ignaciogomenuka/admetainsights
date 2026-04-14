import { createClient, SupabaseClient } from '@supabase/supabase-js';

let _client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!_client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
    _client = createClient(url, key);
  }
  return _client;
}

export async function getCached<T>(key: string): Promise<T | null> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('api_cache')
    .select('data, expires_at')
    .eq('cache_key', key)
    .single();

  if (error || !data) return null;
  if (new Date(data.expires_at) < new Date()) return null;
  return data.data as T;
}

export async function setCache<T>(key: string, value: T, ttlMinutes: number): Promise<void> {
  const sb = getSupabase();
  const expiresAt = new Date(Date.now() + ttlMinutes * 60_000).toISOString();
  await sb.from('api_cache').upsert(
    { cache_key: key, data: value, expires_at: expiresAt },
    { onConflict: 'cache_key' }
  );
}

export async function saveSnapshot(channel: string, date: string, data: unknown): Promise<void> {
  const sb = getSupabase();
  await sb.from('channel_snapshots').upsert(
    { channel, snapshot_date: date, data },
    { onConflict: 'channel,snapshot_date' }
  );
}
