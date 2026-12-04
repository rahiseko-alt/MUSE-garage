export interface Transform {
  type: 'trim' | 'hankaku' | 'zenkaku' | 'date' | 'amount';
  dateFormat?: 'YYYY-MM-DD' | 'YYYY/MM/DD' | 'YYYYMMDD' | 'YYYY年M月D日';
}

export interface ColumnRule {
  targetName: string;
  sourceColumns: string[];
  fixedValue: string | null;
  transforms: Transform[];
  required: boolean;
  defaultValue: string;
}

export interface Rule {
  id: string;
  name: string;
  description: string;
  columns: ColumnRule[];
  createdAt: string;
  updatedAt: string;
}

export interface RuleInput {
  name: string;
  description: string;
  columns: ColumnRule[];
}

export interface SampleSummary { id: string; name: string }
export interface Sample extends SampleSummary { csvText: string }

export interface ConvertIssue { rowNumber: number; reasons: string[] }

export interface ConvertResult {
  headers: string[];
  rows: string[][];
  issues: ConvertIssue[];
  totalRows: number;
  convertedRows: number;
  issueRows: number;
  csv: string;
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
  listRules: () => request<Rule[]>('/api/rules'),
  createRule: (body: RuleInput) => request<Rule>('/api/rules', { method: 'POST', body: JSON.stringify(body) }),
  updateRule: (id: string, body: RuleInput) => request<Rule>(`/api/rules/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteRule: (id: string) => request<{ deleted: boolean }>(`/api/rules/${id}`, { method: 'DELETE' }),
  convert: (ruleId: string, csvText: string) => request<ConvertResult>('/api/convert', { method: 'POST', body: JSON.stringify({ ruleId, csvText }) }),
  listSamples: () => request<SampleSummary[]>('/api/samples'),
  getSample: (id: string) => request<Sample>(`/api/samples/${id}`),
};
