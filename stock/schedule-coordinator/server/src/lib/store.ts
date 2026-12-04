import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BookingSchema,
  DefaultSettings,
  SettingsSchema,
  SlotSchema,
} from '@schedule-tailor/shared';
import type { Booking, Settings, Slot } from '@schedule-tailor/shared';

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');
const storePath = path.join(dataDir, 'store.json');

export interface StoreData {
  bookings: Booking[];
  settings: Settings;
  slots: Slot[];
}

export function emptyStore(): StoreData {
  return {
    bookings: [],
    settings: { ...DefaultSettings, updatedAt: new Date().toISOString() },
    slots: [],
  };
}

export async function loadStore(): Promise<StoreData> {
  try {
    const raw = await fs.readFile(storePath, 'utf-8');
    const parsed = JSON.parse(raw) as { bookings?: unknown; settings?: unknown; slots?: unknown };
    const slots = Array.isArray(parsed.slots)
      ? parsed.slots.flatMap((item) => {
          const checked = SlotSchema.safeParse(item);
          return checked.success ? [checked.data] : [];
        })
      : [];
    const bookings = Array.isArray(parsed.bookings)
      ? parsed.bookings.flatMap((item) => {
          const checked = BookingSchema.safeParse(item);
          return checked.success ? [checked.data] : [];
        })
      : [];
    const settingsChecked = SettingsSchema.safeParse(parsed.settings);
    const settings = settingsChecked.success
      ? settingsChecked.data
      : { ...DefaultSettings, updatedAt: new Date().toISOString() };
    return { bookings, settings, slots };
  } catch {
    return emptyStore();
  }
}

export async function saveStore(data: StoreData): Promise<void> {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(storePath, JSON.stringify(data, null, 2), 'utf-8');
}

export function sortSlots(slots: Slot[]): Slot[] {
  return [...slots].sort((a, b) =>
    a.date === b.date ? (a.startTime < b.startTime ? -1 : 1) : a.date < b.date ? -1 : 1,
  );
}

export function sortBookings(bookings: Booking[]): Booking[] {
  return [...bookings].sort((a, b) =>
    a.date === b.date ? (a.startTime < b.startTime ? -1 : 1) : a.date < b.date ? -1 : 1,
  );
}
