import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Point the store at a temporary directory before importing it, so the tests
// never touch the real runtime data.
const dir = mkdtempSync(join(tmpdir(), 'payment-matching-store-'));
process.env.PAYMENT_MATCHING_DATA_DIR = dir;

const { loadStore, saveStore, storePath } = await import('./store.js');

const sample = {
  bankEntries: [{ id: 'e1', date: '2026-12-01', name: 'タナカ商店', amount: 10000 }],
  receivables: [{ id: 'r1', clientName: 'タナカ商店', amount: 10000, dueDate: '2026-12-10' }],
  mappings: [],
};

describe('store safety', () => {
  it('starts empty when neither store nor seed exists', () => {
    expect(loadStore()).toEqual({ bankEntries: [], receivables: [], mappings: [] });
  });

  it('round-trips saved data', () => {
    saveStore(sample);
    expect(loadStore()).toEqual(sample);
  });

  it('keeps the previous content in store.json.bak on save', () => {
    saveStore({ ...sample, mappings: [{ id: 'm1', bankName: 'タナカ', clientName: 'タナカ商店' }] });
    expect(existsSync(`${storePath}.bak`)).toBe(true);
    const bak = JSON.parse(readFileSync(`${storePath}.bak`, 'utf-8'));
    expect(bak.mappings).toEqual([]);
  });

  it('quarantines a corrupt store and throws instead of returning empty data', () => {
    writeFileSync(storePath, '{ this is not json', 'utf-8');
    expect(() => loadStore()).toThrow();
    expect(existsSync(storePath)).toBe(false);
    const quarantined = readdirSync(dir).filter((f) => f.startsWith('store.corrupt-'));
    expect(quarantined.length).toBe(1);
  });
});
