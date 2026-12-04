import {
  copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { storeSchema, type Rule, type Sample, type StoreData } from '@format-converter/shared';

// APP_DATA_DIR lets tests point the runtime data elsewhere; in normal use the
// data lives in server/data next to the built server.
export const dataDir = process.env.APP_DATA_DIR
  ?? join(dirname(fileURLToPath(import.meta.url)), '../../data');
export const storePath = join(dataDir, 'store.json');
// The seed is version-controlled; the live store is runtime data and is not.
// The seed always sits at server/seed.json, even when APP_DATA_DIR moves the
// live store elsewhere for tests.
const seedPath = join(dirname(fileURLToPath(import.meta.url)), '../../seed.json');

const emptyStore: StoreData = { rules: [], samples: [] };

function normalize(parsed: unknown): StoreData {
  const result = storeSchema.safeParse(parsed);
  if (result.success) return result.data;
  // A store whose shape is off is treated like a corrupt file by the caller:
  // return the marker so readStore can quarantine it instead of guessing.
  throw new Error('STORE_SHAPE_INVALID');
}

function readStore(): StoreData {
  if (!existsSync(storePath)) {
    // First start: build the live store from the version-controlled seed.
    if (existsSync(seedPath)) {
      const seeded = normalize(JSON.parse(readFileSync(seedPath, 'utf-8')));
      writeStore(seeded);
      return seeded;
    }
    return { rules: [], samples: [] };
  }
  let raw: string;
  try {
    raw = readFileSync(storePath, 'utf-8');
  } catch (err) {
    console.error('[store] failed to read store file:', err);
    throw new Error('データファイルを読めませんでした');
  }
  try {
    return normalize(JSON.parse(raw));
  } catch {
    // Never silently fall back to empty data: a later save would overwrite
    // the real records. Quarantine the broken file and stop with an error.
    const stamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
    const quarantinePath = join(dataDir, `store.corrupt-${stamp}.json`);
    try { renameSync(storePath, quarantinePath); } catch (err) { console.error('[store] failed to quarantine corrupt store:', err); }
    console.error(`[store] store file was corrupt; moved to ${quarantinePath}`);
    throw new Error('データファイルが壊れていたため、退避して停止しました');
  }
}

// Atomic save: keep the previous content in store.json.bak, write to a
// temporary file, then rename over the store so a crash mid-write can never
// leave a half-written store behind.
function writeStore(data: StoreData): void {
  mkdirSync(dataDir, { recursive: true });
  if (existsSync(storePath)) copyFileSync(storePath, `${storePath}.bak`);
  const tmpPath = join(dataDir, `store.json.tmp-${process.pid}-${Date.now()}`);
  writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  renameSync(tmpPath, storePath);
}

export function loadStore(): StoreData {
  return readStore();
}

export function saveStore(data: StoreData): void {
  writeStore(data);
}

export function loadRules(): Rule[] {
  return readStore().rules;
}

export function saveRules(rules: Rule[]): void {
  const current = readStore();
  writeStore({ rules, samples: current.samples });
}

export function loadSamples(): Sample[] {
  return readStore().samples;
}
