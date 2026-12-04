import { describe, expect, it } from 'vitest';
import { extractTerms } from './term-extractor.js';

const FULL_TEXT = '発注書：ホームページ制作一式。報酬額は330,000円（税込）とします。支払いは検収完了後30日以内に指定口座へ振り込むこと。納期は2027年1月31日までとし、成果物は検収合格をもって納品とする。修正は2回まで無償とし、それ以降は別途協議する。本業務で生じた著作権は制作者に帰属し、第三者へ譲渡しない。業務上知り得た情報は秘密保持の対象とし、第三者に開示しない。着手後に発注者の都合で解約する場合は、進捗分の報酬を支払う。';

function byKey(text: string) {
  return new Map(extractTerms(text).map((t) => [t.key, t]));
}

describe('extractTerms', () => {
  it('そろった文章から7項目すべてを抜き出す', () => {
    const terms = byKey(FULL_TEXT);
    for (const key of ['amount', 'paymentDue', 'deliveryDue', 'revisionScope', 'rights', 'nda', 'cancellation'] as const) {
      expect(terms.get(key)?.found).toBe(true);
    }
  });

  it('報酬額は数値に直して拾う（万円も円に直す）', () => {
    expect(byKey(FULL_TEXT).get('amount')?.value).toBe('330,000円（税込）');
    expect(byKey('報酬は20万円でお願いします。').get('amount')?.metric).toBe(200000);
  });

  it('支払期日は日数を指標として拾う', () => {
    expect(byKey(FULL_TEXT).get('paymentDue')?.metric).toBe(30);
  });

  it('修正の回数を指標として拾い、無制限は大きな数になる', () => {
    expect(byKey(FULL_TEXT).get('revisionScope')?.metric).toBe(2);
    expect(byKey('修正は無制限に対応します。').get('revisionScope')?.metric).toBeGreaterThan(100);
  });

  it('書かれていない項目は found: false になる', () => {
    const terms = byKey('制作の件、報酬は20万円でお願いします。納品は来月末まで。');
    expect(terms.get('amount')?.found).toBe(true);
    expect(terms.get('deliveryDue')?.found).toBe(true);
    expect(terms.get('rights')?.found).toBe(false);
    expect(terms.get('nda')?.found).toBe(false);
    expect(terms.get('cancellation')?.found).toBe(false);
  });

  it('空の文章でも落ちず、全項目が未検出になる', () => {
    const terms = extractTerms('');
    expect(terms).toHaveLength(7);
    expect(terms.every((t) => !t.found)).toBe(true);
  });
});
