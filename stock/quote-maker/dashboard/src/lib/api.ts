export interface QuoteLine {
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: 10 | 8;
}

export interface EnrichedQuote {
  id: string;
  clientName: string;
  clientContact?: string;
  title: string;
  issueDate: string;
  validUntil?: string;
  sentAt?: string | null;
  status: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'DECLINED';
  lines: QuoteLine[];
  note?: string;
  money: { byRate: { taxRate: number; subtotal: number; tax: number }[]; subtotal: number; taxTotal: number; total: number };
  analysis: { status: string; daysLeft: number | null; total: number };
  gaps: { code: string; message: string }[];
}

export interface MonthlySummary {
  month: string;
  count: number;
  totalAmount: number;
  acceptedCount: number;
  acceptedAmount: number;
  decidedCount: number;
  acceptanceRate: number;
}

export interface BusinessProfile {
  businessName: string;
  registrationNumber?: string;
  bankAccount?: string;
  defaultValidDays: number;
  termsNote?: string;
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
  list: () => request<EnrichedQuote[]>('/api/quotes'),
  summary: () => request<MonthlySummary>('/api/quotes/summary/monthly'),
  create: (body: unknown) => request<EnrichedQuote>('/api/quotes', { method: 'POST', body: JSON.stringify(body) }),
  remove: (id: string) => request<{ id: string; deleted: boolean }>(`/api/quotes/${id}`, { method: 'DELETE' }),
  send: (id: string) => request<EnrichedQuote>(`/api/quotes/${id}/send`, { method: 'POST' }),
  respond: (id: string, decision: 'ACCEPTED' | 'DECLINED') =>
    request<EnrichedQuote>(`/api/quotes/${id}/respond`, { method: 'POST', body: JSON.stringify({ decision }) }),
  getProfile: () => request<BusinessProfile | null>('/api/profile'),
  updateProfile: (body: BusinessProfile) => request<BusinessProfile>('/api/profile', { method: 'PUT', body: JSON.stringify(body) }),
};
export const yen = (n: number): string => `${n.toLocaleString('ja-JP')}円`;
