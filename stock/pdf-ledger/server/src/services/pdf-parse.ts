import { Worker } from 'node:worker_threads';
import type { ExtractedPdf } from './pdf-text.js';

// PDF解析の制限値。外部から取得するファイルを処理するため、時間・
// ページ数・テキスト量に上限を設け、上限を超えたら「要確認」ではなく
// 明確なエラーとして返す。
export interface PdfLimits {
  timeoutMs: number;
  maxPages: number;
  maxTextBytes: number;
}

export const PDF_LIMITS: PdfLimits = {
  timeoutMs: 30_000,
  maxPages: 200,
  maxTextBytes: 5 * 1024 * 1024,
};

export class PdfParseError extends Error {
  code: string;
  status: number;

  constructor(code: string, status: number, message: string) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const STATUS_BY_CODE: Record<string, number> = {
  PDF_TOO_MANY_PAGES: 413,
  PDF_TEXT_TOO_LARGE: 413,
  PDF_TIMEOUT: 408,
  PDF_PARSE_FAILED: 400,
};

// 解析はワーカースレッドで実行する。制限時間を超えたらワーカーを終了
// させるので、CPUを回し続ける処理が残ることはない。
export function parsePdfWithLimits(
  data: Uint8Array,
  limits: PdfLimits = PDF_LIMITS,
): Promise<ExtractedPdf> {
  return new Promise((resolvePromise, reject) => {
    const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
    const worker = new Worker(new URL('./pdf-parse-worker.mjs', import.meta.url), {
      workerData: { buffer, limits },
    });
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate();
      fn();
    };
    const timer = setTimeout(() => {
      finish(() => reject(new PdfParseError(
        'PDF_TIMEOUT',
        STATUS_BY_CODE.PDF_TIMEOUT,
        `PDFの解析が制限時間（${Math.round(limits.timeoutMs / 1000)}秒）を超えました`,
      )));
    }, limits.timeoutMs);
    timer.unref();

    worker.once('message', (msg: { ok: boolean; extracted?: ExtractedPdf; code?: string; message?: string }) => {
      if (msg.ok && msg.extracted) {
        const extracted = msg.extracted;
        finish(() => resolvePromise(extracted));
      } else {
        const code = msg.code ?? 'PDF_PARSE_FAILED';
        finish(() => reject(new PdfParseError(
          code,
          STATUS_BY_CODE[code] ?? 400,
          msg.message ?? 'PDFを読み取れませんでした',
        )));
      }
    });
    worker.once('error', () => {
      finish(() => reject(new PdfParseError(
        'PDF_PARSE_FAILED',
        STATUS_BY_CODE.PDF_PARSE_FAILED,
        'PDFを読み取れませんでした',
      )));
    });
    worker.once('exit', (exitCode) => {
      if (exitCode !== 0) {
        finish(() => reject(new PdfParseError(
          'PDF_PARSE_FAILED',
          STATUS_BY_CODE.PDF_PARSE_FAILED,
          'PDFを読み取れませんでした',
        )));
      }
    });
  });
}
