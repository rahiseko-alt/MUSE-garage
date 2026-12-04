import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BusinessProfile, Quote } from '@quote-maker/shared';

const dataDir = join(dirname(fileURLToPath(import.meta.url)), '../../data');
export const storePath = join(dataDir, 'store.json');

export interface StoreData {
  quotes: Quote[];
  profile: BusinessProfile | null;
}

const emptyStore: StoreData = { quotes: [], profile: null };

function readStore(): StoreData {
  if (!existsSync(storePath)) return { ...emptyStore };
  try {
    const parsed: unknown = JSON.parse(readFileSync(storePath, 'utf-8'));
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as { quotes?: unknown; profile?: unknown };
      return {
        quotes: Array.isArray(obj.quotes) ? (obj.quotes as Quote[]) : [],
        profile: (obj.profile as BusinessProfile | null) ?? null,
      };
    }
    return { ...emptyStore };
  } catch {
    return { ...emptyStore }; // graceful degradation: return partial (empty) rather than crash
  }
}

function writeStore(data: StoreData): void {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(storePath, JSON.stringify(data, null, 2), 'utf-8');
}

export function loadStore(): StoreData {
  return readStore();
}

export function saveStore(data: StoreData): void {
  writeStore(data);
}

export function loadQuotes(): Quote[] {
  return readStore().quotes;
}

export function saveQuotes(quotes: Quote[]): void {
  const current = readStore();
  writeStore({ quotes, profile: current.profile });
}

export function loadProfile(): BusinessProfile | null {
  return readStore().profile;
}

export function saveProfile(profile: BusinessProfile | null): void {
  const current = readStore();
  writeStore({ quotes: current.quotes, profile });
}
