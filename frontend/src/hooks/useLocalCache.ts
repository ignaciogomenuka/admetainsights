interface CacheEntry<T> {
  data: T;
  cachedAt: number;
  mode: string;
}

export function useLocalCache<T>(baseKey: string, ttlHours = 12) {
  function key(mode: string) {
    return `admetainsights:${baseKey}:${mode}`;
  }

  function read(mode: string): CacheEntry<T> | null {
    try {
      const raw = localStorage.getItem(key(mode));
      if (!raw) return null;
      const entry = JSON.parse(raw) as CacheEntry<T>;
      if (Date.now() - entry.cachedAt > ttlHours * 3_600_000) {
        localStorage.removeItem(key(mode));
        return null;
      }
      return entry;
    } catch {
      return null;
    }
  }

  function write(mode: string, data: T) {
    try {
      const entry: CacheEntry<T> = { data, cachedAt: Date.now(), mode };
      localStorage.setItem(key(mode), JSON.stringify(entry));
    } catch {
      // localStorage full — silently skip
    }
  }

  function clear(mode: string) {
    try { localStorage.removeItem(key(mode)); } catch { /* ignore */ }
  }

  return { read, write, clear };
}

export function formatCacheAge(cachedAt: number): string {
  const diffMs = Date.now() - cachedAt;
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'hace menos de 1 min';
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours}h`;
  return `hace ${Math.floor(hours / 24)}d`;
}
