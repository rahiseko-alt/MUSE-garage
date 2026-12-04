import {
  TERM_KEYS,
  type ExtractedTerm,
  type TermKey,
} from '@contract-checker/shared';

/**
 * 語句の規則だけで条件を抜き出す（AIは使わない）。
 * 文単位に切り、項目ごとの手がかり語と数値のパターンで拾う。
 * 拾えなかった項目は found: false にし、後段の「要確認」に回す。
 */

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[。！？])|\r?\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function normalizeDigits(text: string): string {
  return text.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
}

function findSentence(sentences: string[], keywords: string[]): string | null {
  for (const sentence of sentences) {
    if (keywords.some((k) => sentence.includes(k))) return sentence;
  }
  return null;
}

function base(key: TermKey): ExtractedTerm {
  return { key, found: false, value: null, excerpt: null, metric: null };
}

const AMOUNT_KEYWORDS = ['報酬', '委託料', '金額', '対価', '制作費', '費用', '料金'];

function extractAmount(sentences: string[], fullText: string): ExtractedTerm {
  const term = base('amount');
  const moneyPattern = /([0-9][0-9,]*)\s*(万円|円)/;
  // まず金額の手がかり語がある文から探し、無ければ文章全体の最初の金額を拾う
  const candidates = [...sentences.filter((s) => AMOUNT_KEYWORDS.some((k) => s.includes(k))), fullText];
  for (const candidate of candidates) {
    const match = normalizeDigits(candidate).match(moneyPattern);
    if (match) {
      const raw = Number(match[1].replaceAll(',', ''));
      const yen = match[2] === '万円' ? raw * 10000 : raw;
      const taxNote = candidate.includes('税込') ? '（税込）' : candidate.includes('税別') ? '（税別）' : '';
      term.found = true;
      term.value = `${yen.toLocaleString('ja-JP')}円${taxNote}`;
      term.excerpt = candidate === fullText ? (findSentence(sentences, [match[0]]) ?? candidate.slice(0, 80)) : candidate;
      term.metric = yen;
      return term;
    }
  }
  return term;
}

function extractPaymentDue(sentences: string[]): ExtractedTerm {
  const term = base('paymentDue');
  const sentence = findSentence(sentences, ['支払', '振込', '入金', 'お支払い']);
  if (!sentence) return term;
  term.found = true;
  term.excerpt = sentence;
  term.value = sentence;
  const normalized = normalizeDigits(sentence);
  const daysMatch = normalized.match(/(\d+)\s*日以内/) ?? normalized.match(/後\s*(\d+)\s*日/) ?? normalized.match(/(\d+)\s*日後/);
  if (daysMatch) term.metric = Number(daysMatch[1]);
  return term;
}

function extractDeliveryDue(sentences: string[]): ExtractedTerm {
  const term = base('deliveryDue');
  const sentence = findSentence(sentences, ['納期', '納品', '提出期限', '締切', '期限まで']);
  if (!sentence) return term;
  term.found = true;
  term.excerpt = sentence;
  term.value = sentence;
  return term;
}

function extractRevisionScope(sentences: string[]): ExtractedTerm {
  const term = base('revisionScope');
  const sentence = findSentence(sentences, ['修正', 'リテイク', '差し戻し', '手直し']);
  if (!sentence) return term;
  term.found = true;
  term.excerpt = sentence;
  term.value = sentence;
  if (sentence.includes('無制限')) {
    term.metric = 9999; // 無制限は大きな数として扱い、標準との照合で「超えている」と判定する
    return term;
  }
  const countMatch = normalizeDigits(sentence).match(/(\d+)\s*回/);
  if (countMatch) term.metric = Number(countMatch[1]);
  return term;
}

function extractRights(sentences: string[]): ExtractedTerm {
  const term = base('rights');
  const sentence = findSentence(sentences, ['著作権', '知的財産', '権利']);
  if (!sentence) return term;
  term.found = true;
  term.excerpt = sentence;
  term.value = sentence;
  return term;
}

function extractNda(sentences: string[]): ExtractedTerm {
  const term = base('nda');
  const sentence = findSentence(sentences, ['秘密保持', '機密', '秘密情報', 'NDA']);
  if (!sentence) return term;
  term.found = true;
  term.excerpt = sentence;
  term.value = sentence;
  return term;
}

function extractCancellation(sentences: string[]): ExtractedTerm {
  const term = base('cancellation');
  const sentence = findSentence(sentences, ['解約', '解除', 'キャンセル', '中止']);
  if (!sentence) return term;
  term.found = true;
  term.excerpt = sentence;
  term.value = sentence;
  return term;
}

export function extractTerms(text: string): ExtractedTerm[] {
  const sentences = splitSentences(text ?? '');
  const byKey: Record<TermKey, ExtractedTerm> = {
    amount: extractAmount(sentences, text ?? ''),
    paymentDue: extractPaymentDue(sentences),
    deliveryDue: extractDeliveryDue(sentences),
    revisionScope: extractRevisionScope(sentences),
    rights: extractRights(sentences),
    nda: extractNda(sentences),
    cancellation: extractCancellation(sentences),
  };
  return TERM_KEYS.map((key) => byKey[key]);
}
