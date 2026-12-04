import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import cors from "cors";
import type { NextFunction, Request, Response } from "express";
import { dataDir } from "./store.js";

let cachedToken: string | null = null;

// APIトークン。環境変数 APP_TOKEN があればそれを優先し、
// 無ければ server/data/.token（Git管理外）へ自動生成して権限0600で保存する。
export function getToken(): string {
  if (process.env.APP_TOKEN) return process.env.APP_TOKEN;
  if (cachedToken) return cachedToken;
  const dir = dataDir();
  mkdirSync(dir, { recursive: true });
  const path = join(dir, ".token");
  if (existsSync(path)) {
    cachedToken = readFileSync(path, "utf8").trim();
    return cachedToken;
  }
  const token = randomBytes(24).toString("hex");
  writeFileSync(path, token, { encoding: "utf8", mode: 0o600 });
  try {
    chmodSync(path, 0o600);
  } catch {
    // 権限設定に失敗しても動作は続ける
  }
  cachedToken = token;
  return token;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function hostNameOf(req: Request): string {
  const host = req.headers.host ?? "";
  return host.replace(/:\d+$/, "").toLowerCase();
}

// Hostヘッダーがローカル以外なら403（DNSリバインディング対策）。
export function hostCheck(req: Request, res: Response, next: NextFunction): void {
  if (!LOCAL_HOSTS.has(hostNameOf(req))) {
    res.status(403).json({ error: { code: "FORBIDDEN_HOST", message: "このホストからは接続できません" } });
    return;
  }
  next();
}

// CORSは localhost / 127.0.0.1 のオリジンだけ許可する。
export const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin) {
      callback(null, true);
      return;
    }
    try {
      const url = new URL(origin);
      const host = url.hostname.toLowerCase();
      if (LOCAL_HOSTS.has(host)) {
        callback(null, true);
        return;
      }
    } catch {
      // 解釈できないオリジンは落とす
    }
    callback(new Error("CORS: 許可されていないオリジンです"));
  },
});

// 簡易レート制限（同一IP・1分300回まで、メモリ上の実装）。
const hits = new Map<string, number[]>();
export function rateLimit(req: Request, res: Response, next: NextFunction): void {
  const now = Date.now();
  const windowStart = now - 60_000;
  const key = req.ip ?? "unknown";
  const list = (hits.get(key) ?? []).filter((t) => t > windowStart);
  list.push(now);
  hits.set(key, list);
  if (list.length > 300) {
    res.status(429).json({ error: { code: "RATE_LIMITED", message: "リクエストが多すぎます。少し待ってから再試行してください" } });
    return;
  }
  next();
}

// トークン認証。/api 配下は x-app-token ヘッダー（CSVダウンロード用に token クエリも可）が
// 一致しないと401。ヘルスチェックだけ免除する。
export function tokenAuth(req: Request, res: Response, next: NextFunction): void {
  if (req.path === "/health") {
    next();
    return;
  }
  const header = req.headers["x-app-token"];
  const query = typeof req.query.token === "string" ? req.query.token : undefined;
  const provided = typeof header === "string" ? header : query;
  if (!provided || provided !== getToken()) {
    res.status(401).json({ error: { code: "UNAUTHORIZED", message: "トークンが必要です" } });
    return;
  }
  next();
}
