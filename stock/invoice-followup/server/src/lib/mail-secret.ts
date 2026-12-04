import {
  chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dataDir = join(dirname(fileURLToPath(import.meta.url)), '../../data');
// The SMTP password lives only in this file: it is excluded from Git and is
// never written into store.json or returned by any API.
export const mailSecretPath = join(dataDir, 'mail-secret.json');

export function loadMailPassword(): string | null {
  if (!existsSync(mailSecretPath)) return null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(mailSecretPath, 'utf-8'));
    if (parsed && typeof parsed === 'object') {
      const password = (parsed as { password?: unknown }).password;
      return typeof password === 'string' && password.length > 0 ? password : null;
    }
    return null;
  } catch (err) {
    console.error('[mail-secret] failed to read mail secret file:', err);
    return null;
  }
}

export function saveMailPassword(password: string): void {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(mailSecretPath, JSON.stringify({ password }), { encoding: 'utf-8', mode: 0o600 });
  // writeFileSync's mode only applies when the file is created; enforce it.
  chmodSync(mailSecretPath, 0o600);
}

export function clearMailPassword(): void {
  if (existsSync(mailSecretPath)) rmSync(mailSecretPath);
}
