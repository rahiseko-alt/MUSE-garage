import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_STANDARD_TERMS,
  type CheckRecord,
  type StandardTerms,
} from '@contract-checker/shared';

const dataDir = join(dirname(fileURLToPath(import.meta.url)), '../../data');
export const storePath = join(dataDir, 'store.json');

export interface StoreData {
  records: CheckRecord[];
  standards: StandardTerms;
}

const emptyStore: StoreData = { records: [], standards: DEFAULT_STANDARD_TERMS };

function readStore(): StoreData {
  if (!existsSync(storePath)) return { ...emptyStore };
  try {
    const parsed: unknown = JSON.parse(readFileSync(storePath, 'utf-8'));
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as { records?: unknown; standards?: unknown };
      return {
        records: Array.isArray(obj.records) ? (obj.records as CheckRecord[]) : [],
        standards: (obj.standards as StandardTerms | undefined) ?? DEFAULT_STANDARD_TERMS,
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

export function loadRecords(): CheckRecord[] {
  return readStore().records;
}

export function saveRecords(records: CheckRecord[]): void {
  const current = readStore();
  writeStore({ records, standards: current.standards });
}

export function loadStandards(): StandardTerms {
  return readStore().standards;
}

export function saveStandards(standards: StandardTerms): void {
  const current = readStore();
  writeStore({ records: current.records, standards });
}
