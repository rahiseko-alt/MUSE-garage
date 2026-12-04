import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CreateFilingRuleSchema, ExecuteRequestSchema, UpdateFilingRuleSchema,
} from '@document-filer/shared';
import { loadStore, resetStoreToSeed, saveStore } from '../lib/store.js';
import { csvCell } from '../lib/csv.js';
import { validateRequest } from '../middleware/error-handler.js';
import { buildPlan, ensureDataDirs, executePlan, filedDir, inboxDir, listInboxFiles } from '../services/filer.js';

export const filingRouter = Router();

// 見本ファイルの置き場所（製品フォルダの samples/）。
const samplesDir = join(dirname(fileURLToPath(import.meta.url)), '../../../samples');

function restoreSamples(): void {
  ensureDataDirs();
  // 受け取りフォルダと保存フォルダを空にして、見本を入れ直す。
  for (const dir of [inboxDir, filedDir]) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      rmSync(join(dir, entry.name), { recursive: true, force: true });
    }
  }
  if (existsSync(samplesDir)) {
    for (const entry of readdirSync(samplesDir, { withFileTypes: true })) {
      if (entry.isFile()) copyFileSync(join(samplesDir, entry.name), join(inboxDir, entry.name));
    }
  }
}

filingRouter.get('/data', (_req, res) => {
  const store = loadStore();
  res.json({ data: { rules: store.rules, ledger: store.ledger, inboxFiles: listInboxFiles() } });
});

filingRouter.post('/data/reset', (_req, res) => {
  const seeded = resetStoreToSeed();
  if (!seeded) {
    res.status(500).json({ error: { code: 'NO_SEED', message: '見本データがありません' } });
    return;
  }
  restoreSamples();
  res.json({ data: { rules: seeded.rules, ledger: seeded.ledger, inboxFiles: listInboxFiles() } });
});

filingRouter.get('/preview', (_req, res) => {
  const store = loadStore();
  res.json({ data: buildPlan(store.rules) });
});

filingRouter.post('/execute', validateRequest(ExecuteRequestSchema), (req, res) => {
  const store = loadStore();
  const { files } = req.body as { files: string[] };
  const { result, ledger } = executePlan(store.rules, files);
  if (ledger.length > 0) {
    store.ledger = [...ledger, ...store.ledger];
    saveStore(store);
  }
  res.json({ data: result });
});

filingRouter.post('/rules', validateRequest(CreateFilingRuleSchema), (req, res) => {
  const store = loadStore();
  const rule = { id: randomUUID(), ...(req.body as object) } as (typeof store.rules)[number];
  store.rules = [...store.rules, rule];
  saveStore(store);
  res.status(201).json({ data: rule });
});

filingRouter.put('/rules/:id', validateRequest(UpdateFilingRuleSchema), (req, res) => {
  const store = loadStore();
  const index = store.rules.findIndex((r) => r.id === req.params.id);
  if (index < 0) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: '規則が見つかりません' } });
    return;
  }
  const updated = { id: req.params.id, ...(req.body as object) } as (typeof store.rules)[number];
  store.rules = store.rules.map((r, i) => (i === index ? updated : r));
  saveStore(store);
  res.json({ data: updated });
});

filingRouter.delete('/rules/:id', (req, res) => {
  const store = loadStore();
  const before = store.rules.length;
  store.rules = store.rules.filter((r) => r.id !== req.params.id);
  if (store.rules.length === before) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: '規則が見つかりません' } });
    return;
  }
  saveStore(store);
  res.json({ data: { deleted: true } });
});

filingRouter.get('/ledger/csv', (_req, res) => {
  const store = loadStore();
  const lines = ['元の名前,新しい名前,仕分け先,日時'];
  for (const entry of store.ledger) {
    lines.push([
      csvCell(entry.originalName),
      csvCell(entry.newName),
      csvCell(entry.destination),
      csvCell(entry.executedAt),
    ].join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="ledger.csv"');
  res.send(`${lines.join('\n')}\n`);
});
