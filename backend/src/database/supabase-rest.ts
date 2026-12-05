import 'dotenv/config';

export class SupabaseError extends Error {
  constructor(readonly status: number, readonly code?: string) {
    super(`Supabase Data API request failed (${status}${code ? ` / ${code}` : ''}).`);
  }
}

export function getSupabaseConfig() {
  const url = new URL(process.env.SUPABASE_URL || 'about:blank');
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!key || (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY in the backend environment.');
  }
  return { url: url.origin, key };
}

type Filters = Record<string, string>;
type WriteOptions = { body?: unknown; method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; prefer?: string };

export class SupabaseRest {
  async request<T>(resource: string, filters: Filters = {}, options: WriteOptions = {}): Promise<T> {
    const { url, key } = getSupabaseConfig();
    const endpoint = new URL(`/rest/v1/${resource}`, url);
    endpoint.search = new URLSearchParams(filters).toString();
    const headers = new Headers({ apikey: key });
    if (key.startsWith('eyJ')) headers.set('Authorization', `Bearer ${key}`);
    if (options.body !== undefined) headers.set('Content-Type', 'application/json');
    if (options.prefer) headers.set('Prefer', options.prefer);

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: options.method,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new SupabaseError(503);
    }
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      const code = typeof error?.code === 'string' && /^[A-Z0-9]{5,8}$/.test(error.code) ? error.code : undefined;
      throw new SupabaseError(response.status, code);
    }
    const body = await response.text();
    return (body ? JSON.parse(body) : undefined) as T;
  }

  async all<T>(resource: string, filters: Filters): Promise<T[]> {
    const rows: T[] = [];
    for (;;) {
      const page = await this.request<T[]>(resource, { ...filters, limit: '250', offset: String(rows.length) });
      if (page.length === 0) return rows;
      rows.push(...page);
    }
  }

  rpc<T>(name: string, body: unknown): Promise<T> {
    return this.request<T>(`rpc/${name}`, {}, { method: 'POST', body });
  }
}
