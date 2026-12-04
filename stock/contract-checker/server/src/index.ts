import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checksRouter } from './routes/checks.js';
import { standardsRouter } from './routes/standards.js';
import { errorHandler, notFound } from './middleware/error-handler.js';

export const app = express();
app.use(express.json());
app.use(cors());
app.use('/api/checks', checksRouter);
app.use('/api/standards', standardsRouter);
app.get('/api/health', (_req, res) => { res.json({ data: { ok: true } }); });
app.use('/api', notFound);

const dashboardDist = join(dirname(fileURLToPath(import.meta.url)), '../../dashboard/dist');
if (existsSync(dashboardDist)) {
  app.use(express.static(dashboardDist));
  app.get('*', (_req, res) => { res.sendFile(join(dashboardDist, 'index.html')); });
}

const port = Number(process.env.PORT ?? 4005);
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  app.listen(port, () => { console.log(`contract-checker server on http://localhost:${port}`); });
}
