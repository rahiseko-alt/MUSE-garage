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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  const json = (await res.json()) as { data: T; error?: { message: string } };
  if (!res.ok) throw new Error(json.error?.message ?? `HTTP ${res.status}`);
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
