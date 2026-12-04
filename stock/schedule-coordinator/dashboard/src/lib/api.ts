export type BookingStatus = 'tentative' | 'confirmed' | 'declined' | 'cancelled';

export interface SlotDto {
  date: string;
  endTime: string;
  id: string;
  note: string;
  startTime: string;
  title: string;
}

export interface SlotWithAvailabilityDto extends SlotDto {
  availability: 'open' | 'tentative' | 'booked' | 'past';
}

export interface BookingDto {
  contact: string;
  counterpartName: string;
  date: string;
  endTime: string;
  id: string;
  note: string;
  slotId: string | null;
  startTime: string;
  status: BookingStatus;
  title: string;
}

export interface GapDto {
  bookingId: string | null;
  message: string;
  slotId: string | null;
  type: string;
}

export interface WeekDayDto {
  bookings: BookingDto[];
  date: string;
  slots: SlotWithAvailabilityDto[];
  weekday: string;
}

export interface WeekDataDto {
  analysis: {
    confirmedCount: number;
    openSlotCount: number;
    tentativeCount: number;
    tomorrowTentativeCount: number;
  } | null;
  capacity: { bookedMinutes: number; businessMinutes: number; date: string; slotMinutes: number }[];
  gaps: GapDto[];
  week: { days: WeekDayDto[]; weekEnd: string; weekStart: string } | null;
}

export interface SettingsDto {
  businessEndTime: string;
  businessName: string;
  businessStartTime: string;
  defaultSlotMinutes: number;
  ownerName: string;
  signature: string;
}

export interface MessageDto {
  email: { body: string; subject: string };
  line: { body: string };
  needsCheck: string[];
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
  const body = await res.json() as { data?: T; error?: { message: string } };
  if (!res.ok || body.error) throw new Error(body.error?.message ?? '通信に失敗しました');
  return body.data as T;
}

export const api = {
  changeStatus: (id: string, status: BookingStatus) =>
    request<BookingDto>(`/api/schedule/bookings/${id}/status`, { body: JSON.stringify({ status }), method: 'POST' }),
  createBooking: (input: unknown) => request<BookingDto>('/api/schedule/bookings', { body: JSON.stringify(input), method: 'POST' }),
  createSlot: (input: unknown) =>
    request<{ slot: SlotDto; warnings: string[] }>('/api/schedule/slots', { body: JSON.stringify(input), method: 'POST' }),
  deleteBooking: (id: string) => request<{ deleted: boolean }>(`/api/schedule/bookings/${id}`, { method: 'DELETE' }),
  deleteSlot: (id: string) => request<{ deleted: boolean }>(`/api/schedule/slots/${id}`, { method: 'DELETE' }),
  getBookings: () => request<BookingDto[]>('/api/schedule/bookings'),
  getGaps: () => request<GapDto[]>('/api/schedule/gaps'),
  getReminder: (bookingId: string) => request<MessageDto>(`/api/schedule/messages/reminder/${bookingId}`),
  getSettings: () => request<SettingsDto>('/api/settings'),
  getSlots: () => request<SlotDto[]>('/api/schedule/slots'),
  getWeek: (start?: string) => request<WeekDataDto>(`/api/schedule/week${start ? `?start=${start}` : ''}`),
  guide: (counterpartName: string, slotIds: string[]) =>
    request<MessageDto>('/api/schedule/messages/guide', { body: JSON.stringify({ counterpartName, slotIds }), method: 'POST' }),
  updateSettings: (input: unknown) => request<SettingsDto>('/api/settings', { body: JSON.stringify(input), method: 'PUT' }),
};
