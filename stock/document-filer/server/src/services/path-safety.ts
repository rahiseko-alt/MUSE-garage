import { resolve, sep } from 'node:path';

// ファイル名やフォルダ名に使えない文字を取り除く。
// パスの区切り文字が混ざると、意図しない場所を指すので必ずここを通す。
export function sanitizeNameComponent(value: string): string {
  return value
    .replaceAll(/[\\/:*?"<>|]/g, '')
    .replaceAll(/[\u0000-\u001f\u007f]/g, '')
    .trim();
}

// 基準フォルダからの相対パスとして安全かどうかを確かめる。
// 絶対パス、.. による外への移動、空の階層は受け付けない。
export function isSafeRelativePath(value: string): boolean {
  if (!value) return false;
  if (value.startsWith('/') || value.startsWith('\\')) return false;
  if (/^[a-zA-Z]:/.test(value)) return false;
  const parts = value.split('/');
  return parts.every((part) => part !== '' && part !== '.' && part !== '..');
}

// base の中にあるパスに解決できることを確かめてから絶対パスを返す。
// base の外を指す場合は null（呼び出し側はエラーにする）。
export function resolveInside(base: string, relative: string): string | null {
  if (!isSafeRelativePath(relative)) return null;
  const baseResolved = resolve(base);
  const target = resolve(baseResolved, relative);
  if (target !== baseResolved && !target.startsWith(baseResolved + sep)) return null;
  return target;
}

// 受け取りフォルダ直下のファイル名として安全か（階層を含まないこと）。
export function isPlainFileName(value: string): boolean {
  return (
    value.length > 0
    && !value.includes('/')
    && !value.includes('\\')
    && value !== '.'
    && value !== '..'
    && !value.startsWith('.')
  );
}
