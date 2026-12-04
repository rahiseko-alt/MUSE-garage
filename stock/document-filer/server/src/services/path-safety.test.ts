import { describe, expect, it } from 'vitest';
import { isPlainFileName, isSafeRelativePath, resolveInside, sanitizeNameComponent } from './path-safety.js';

describe('isSafeRelativePath', () => {
  it('accepts ordinary relative paths', () => {
    expect(isSafeRelativePath('2026-12/請求書')).toBe(true);
    expect(isSafeRelativePath('file.pdf')).toBe(true);
  });

  it('rejects paths that escape with ..', () => {
    expect(isSafeRelativePath('../outside')).toBe(false);
    expect(isSafeRelativePath('a/../../b')).toBe(false);
    expect(isSafeRelativePath('..')).toBe(false);
  });

  it('rejects absolute paths and empty segments', () => {
    expect(isSafeRelativePath('/etc/passwd')).toBe(false);
    expect(isSafeRelativePath('C:/windows')).toBe(false);
    expect(isSafeRelativePath('a//b')).toBe(false);
    expect(isSafeRelativePath('')).toBe(false);
  });
});

describe('resolveInside', () => {
  it('resolves paths inside the base directory', () => {
    expect(resolveInside('/base', 'a/b.pdf')).toBe('/base/a/b.pdf');
  });

  it('returns null for paths escaping the base directory', () => {
    expect(resolveInside('/base', '../secret')).toBeNull();
    expect(resolveInside('/base', '/etc/passwd')).toBeNull();
  });
});

describe('sanitizeNameComponent', () => {
  it('removes path separators and other unsafe characters', () => {
    expect(sanitizeNameComponent('a/b\\c:d')).toBe('abcd');
    expect(sanitizeNameComponent('株式会社テスト')).toBe('株式会社テスト');
  });
});

describe('isPlainFileName', () => {
  it('accepts plain file names only', () => {
    expect(isPlainFileName('請求書_20261203.pdf')).toBe(true);
    expect(isPlainFileName('a/b.pdf')).toBe(false);
    expect(isPlainFileName('..')).toBe(false);
    expect(isPlainFileName('.hidden')).toBe(false);
  });
});
