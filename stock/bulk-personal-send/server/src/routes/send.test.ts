import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { request, type IncomingMessage } from 'node:http';
import type { Server } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.APP_TOKEN = 'test-token-for-routes';
process.env.BULK_PERSONAL_SEND_DATA_DIR = mkdtempSync(join(tmpdir(), 'bulk-personal-send-routes-'));

const { app } = await import('../index.js');
const { saveStore } = await import('../lib/store.js');

let server: Server;
let port = 0;

interface HttpResult { status: number; body: string }

function call(method: string, path: string, body?: unknown): Promise<HttpResult> {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = request({
      host: '127.0.0.1', port, path, method,
      headers: {
        'x-app-token': 'test-token-for-routes',
        ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
      },
    }, (res: IncomingMessage) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf-8') }));
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

beforeAll(async () => {
  saveStore({
    recipients: [
      {
        id: 'ok1', name: '青木 さくら', destination: 'aoki@example.com', fileName: 'a.pdf',
        fields: { '金額': '52,000円' }, confirmed: false,
      },
      {
        id: 'ng1', name: '中村 翔', destination: '', fileName: 'b.pdf',
        fields: { '金額': '36,000円' }, confirmed: false,
      },
    ],
    files: ['a.pdf', 'b.pdf'],
    template: { subject: '報酬表', body: '{{名前}} 様 金額は {{金額}} です' },
  });
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  port = typeof address === 'object' && address ? address.port : 0;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('plan and confirmation flow', () => {
  it('returns the plan with review reasons', async () => {
    const res = await call('GET', '/api/plan');
    expect(res.status).toBe(200);
    const plan = JSON.parse(res.body).data;
    expect(plan.summary.total).toBe(2);
    expect(plan.summary.readyCount).toBe(1);
    expect(plan.summary.reviewCount).toBe(1);
    expect(plan.rows.find((r: { recipientId: string }) => r.recipientId === 'ng1').issues)
      .toContain('送り先が空です');
    expect(plan.summary.preparationComplete).toBe(false);
  });

  it('refuses to confirm a recipient that still has review issues', async () => {
    const res = await call('POST', '/api/recipients/ng1/confirm', { confirmed: true });
    expect(res.status).toBe(400);
  });

  it('confirms a ready recipient and exports the checklist CSV', async () => {
    const res = await call('POST', '/api/recipients/ok1/confirm', { confirmed: true });
    expect(res.status).toBe(200);
    expect(JSON.parse(res.body).data.confirmed).toBe(true);

    const csv = await call('GET', '/api/export/checklist.csv');
    expect(csv.status).toBe(200);
    expect(csv.body).toContain('青木 さくら');
    expect(csv.body).toContain('はい');
    expect(csv.body).toContain('要確認');
  });

  it('un-confirms everyone when the template changes', async () => {
    const res = await call('PUT', '/api/template', { subject: '新しい件名', body: '本文' });
    expect(res.status).toBe(200);
    const data = await call('GET', '/api/data');
    const recipients = JSON.parse(data.body).data.recipients;
    expect(recipients.every((r: { confirmed: boolean }) => r.confirmed === false)).toBe(true);
  });
});
