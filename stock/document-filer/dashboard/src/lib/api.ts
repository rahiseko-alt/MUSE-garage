export interface FilingRule {
  id: string;
  name: string;
  keywords: string[];
  docType: string;
  folderPattern: string;
}

export interface LedgerEntry {
  id: string;
  originalName: string;
  newName: string;
  destination: string;
  executedAt: string;
}

export interface StoreData {
  rules: FilingRule[];
  ledger: LedgerEntry[];
  inboxFiles: string[];
}

export interface PlanItem {
  fileName: string;
  status: 'ready' | 'review';
  newName?: string;
  destinationFolder?: string;
  reason?: string;
}

export interface ExecuteResultItem {
  fileName: string;
  moved: boolean;
  newName?: string;
  destination?: string;
  reason?: string;
}

export interface ExecuteResult {
  results: ExecuteResultItem[];
  movedCount: number;
  skippedCount: number;
}

// --- アプリトークンの扱い ---------------------------------------------------
// サーバーはローカル専用で、API にはトークンが要る。起動時に表示される
// トークン付きURLから開くと、ここで取り込んで sessionStorage に保持し、
// アドレスバーからは消す。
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
  } catch { /* 保存できない環境では、画面のトークン入力欄が受け口になる */ }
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

export interface RuleInput {
  name: string;
  keywords: string[];
  docType: string;
  folderPattern: string;
}

export const api = {
  getData: () => request<StoreData>('/api/data'),
  reset: () => request<StoreData>('/api/data/reset', { method: 'POST' }),
  preview: () => request<PlanItem[]>('/api/preview'),
  execute: (files: string[]) => request<ExecuteResult>('/api/execute', { method: 'POST', body: JSON.stringify({ files }) }),
  addRule: (input: RuleInput) => request<FilingRule>('/api/rules', { method: 'POST', body: JSON.stringify(input) }),
  updateRule: (id: string, input: RuleInput) => request<FilingRule>(`/api/rules/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  deleteRule: (id: string) => request<{ deleted: boolean }>(`/api/rules/${id}`, { method: 'DELETE' }),
  ledgerCsvUrl: () => `/api/ledger/csv?token=${encodeURIComponent(getToken())}`,
};
