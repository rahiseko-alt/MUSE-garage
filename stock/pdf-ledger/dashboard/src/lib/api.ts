export interface ParsedLine {
  id: string;
  rawText: string;
  date: string | null;
  description: string;
  withdrawal: number | null;
  deposit: number | null;
  account: string | null;
  matchedKeyword: string | null;
  needsCheck: boolean;
  checkReasons: string[];
}

export interface LedgerDocument {
  id: string;
  fileName: string;
  uploadedAt: string;
  pageCount: number;
  status: 'parsed' | 'no-text';
  formatName: string | null;
  lines: ParsedLine[];
}

export interface DocumentSummary {
  id: string;
  fileName: string;
  uploadedAt: string;
  pageCount: number;
  status: 'parsed' | 'no-text';
  formatName: string | null;
  lineCount: number;
  needsCheckCount: number;
}

export interface AccountRule {
  keyword: string;
  account: string;
  side: 'withdrawal' | 'deposit' | 'both';
}

export interface StatementFormat {
  name: string;
  dateMaxX: number;
  withdrawalMinX: number;
  withdrawalMaxX: number;
  depositMinX: number;
  depositMaxX: number;
  balanceMinX: number;
}

export interface Settings {
  bankAccountName: string;
  accountRules: AccountRule[];
  formats: StatementFormat[];
}

// --- App token handling -------------------------------------------------
// The server is local-only and every API call needs the app token. When the
// page is opened with the token URL printed at server start, the token is
// captured here, kept in sessionStorage, and removed from the address bar.
const TOKEN_KEY = 'appToken';

function captureTokenFromUrl(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
      params.delete('token');
      const query = params.toString();
      window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));
    }
  } catch { /* storage unavailable: the token form in App is the fallback */ }
}
captureTokenFromUrl();

export function getToken(): string {
  try { return sessionStorage.getItem(TOKEN_KEY) ?? ''; } catch { return ''; }
}

export function setToken(token: string): void {
  try { sessionStorage.setItem(TOKEN_KEY, token); } catch { /* ignore */ }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'x-app-token': token } : {}),
    },
    ...init,
  });
  const json = (await res.json()) as { data: T; error?: { message: string } };
  if (!res.ok) throw new ApiError(json.error?.message ?? `HTTP ${res.status}`, res.status);
  return json.data;
}

export const api = {
  list: () => request<DocumentSummary[]>('/api/documents'),
  get: (id: string) => request<LedgerDocument>(`/api/documents/${id}`),
  upload: async (file: File): Promise<LedgerDocument> => {
    const token = getToken();
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/documents', {
      method: 'POST',
      headers: { ...(token ? { 'x-app-token': token } : {}) },
      body: form,
    });
    const json = (await res.json()) as { data: LedgerDocument; error?: { message: string } };
    if (!res.ok) throw new ApiError(json.error?.message ?? `HTTP ${res.status}`, res.status);
    return json.data;
  },
  updateLine: (docId: string, lineId: string, body: unknown) =>
    request<LedgerDocument>(`/api/documents/${docId}/lines/${lineId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  remove: (id: string) => request<{ ok: boolean }>(`/api/documents/${id}`, { method: 'DELETE' }),
  getSettings: () => request<Settings>('/api/settings'),
  updateSettings: (body: Settings) => request<Settings>('/api/settings', { method: 'PUT', body: JSON.stringify(body) }),
  journalCsvUrl: (id: string) => `/api/documents/${id}/journal.csv?token=${encodeURIComponent(getToken())}`,
};

export const yen = (n: number | null): string => (n === null ? '―' : `${n.toLocaleString('ja-JP')}円`);
