const TOKEN_KEY = "ec-inventory-token";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// 起動時にURLの ?token= を取り込んで sessionStorage に保持する。
export function bootstrapToken(): string | null {
  const url = new URL(window.location.href);
  const fromUrl = url.searchParams.get("token");
  if (fromUrl) {
    sessionStorage.setItem(TOKEN_KEY, fromUrl);
    url.searchParams.delete("token");
    window.history.replaceState(null, "", url.toString());
  }
  return sessionStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function currentToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const token = currentToken();
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "x-app-token": token } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    let message = `エラーが発生しました (${res.status})`;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch {
      // 本文が無い場合は既定の文言を使う
    }
    throw new ApiError(res.status, message);
  }
  return res;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await request(path, init);
  const body = (await res.json()) as { data: T };
  return body.data;
}

export async function downloadCsv(mallId: string): Promise<void> {
  const res = await request(`/api/export/${mallId}`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${mallId}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
