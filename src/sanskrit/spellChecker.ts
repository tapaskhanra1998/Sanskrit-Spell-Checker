import { BASE_LEXICON, LexiconEntry } from './lexicon';
import {
  devanagariToIAST,
  iastToDevanagari,
  isDevanagariWord,
  normalizeHKtoIAST,
  normalizeWord,
} from './transliterate';

export type IssueKind = 'spelling' | 'variant';

export interface Suggestion {
  word: string;
  displayDevanagari: string;
  displayIAST: string;
  meaning: string;
  category: string;
  distance: number;
  rule: string;
}

export interface SpellToken {
  id: string;
  raw: string;
  clean: string;
  isWord: boolean;
  start: number;
  end: number;
  script: 'devanagari' | 'iast' | 'other';
  status: 'correct' | 'error' | 'variant' | 'ignored' | 'punctuation';
  ruleLabel?: string;
  ruleDetail?: string;
  suggestions: Suggestion[];
  entry?: LexiconEntry;
}

export interface CheckSummary {
  totalWords: number;
  correctWords: number;
  errorWords: number;
  variantWords: number;
  ignoredWords: number;
}

export interface CheckResult {
  tokens: SpellToken[];
  summary: CheckSummary;
}

export interface PhonologicalRuleInfo {
  id: string;
  title: string;
  pattern: string;
  explanation: string;
  exampleWrong: string;
  exampleRight: string;
}

export const PHONOLOGICAL_RULES: PhonologicalRuleInfo[] = [
  {
    id: 'sibilant',
    title: 'Sibilant Distinction (Ś / Ṣ / S)',
    pattern: 'श ↔ ष ↔ स',
    explanation:
      'Palatal श (ś), retroflex ष (ṣ), and dental स (s) are phonemically distinct in Sanskrit. Confusion between them is the most common orthographic slip.',
    exampleWrong: 'भासा',
    exampleRight: 'भाषा',
  },
  {
    id: 'retroflex-dental',
    title: 'Retroflex vs. Dental Stops & Nasals',
    pattern: 'ट/ठ/ड/ढ/ण ↔ त/थ/द/ध/न',
    explanation:
      'Retroflex ण (ṇ) occurs in specific phonological environments (such as after ऋ, र, ष under ṇatva rules) and must not be replaced by dental न (n).',
    exampleWrong: 'पानिनिः',
    exampleRight: 'पाणिनिः',
  },
  {
    id: 'vowel-length',
    title: 'Vowel Length (Hrasva / Dīrgha)',
    pattern: 'अ/आ · इ/ई · उ/ऊ · ऋ/रि',
    explanation:
      'Short and long vowels distinguish lexical meanings and grammatical cases. Substituting सुर्य for सूर्य or सुत्र for सूत्र changes prosodic weight.',
    exampleWrong: 'सुर्यः',
    exampleRight: 'सूर्यः',
  },
  {
    id: 'halanta',
    title: 'Final Virāma (Halanta)',
    pattern: 'म → म् · त → त् · न → न्',
    explanation:
      'Consonant-final Sanskrit words such as संस्कृतम्, सत्यम्, and जगत् require an explicit virāma (्); omitting it leaves an unintended inherent a-vowel.',
    exampleWrong: 'संस्कृतम',
    exampleRight: 'संस्कृतम्',
  },
  {
    id: 'anusvara',
    title: 'Anusvāra & Final M-Variant',
    pattern: 'ं ↔ म् / न् / ङ्',
    explanation:
      'Before consonants, word-final म् may appear as anusvāra (ं) under sandhi (मोऽनुस्वारः, Pāṇini 8.3.23), while in pause or before vowels म् is standard.',
    exampleWrong: 'सत्यं',
    exampleRight: 'सत्यम्',
  },
  {
    id: 'aspiration-vb',
    title: 'Aspiration & V/B Alternation',
    pattern: 'व ↔ ब · द ↔ ध · त ↔ थ · प ↔ फ',
    explanation:
      'Unaspirated vs. aspirated stops and semivowel व (v) vs. labial stop ब (b) are frequently conflated in regional pronunciation and typing.',
    exampleWrong: 'बिध्या',
    exampleRight: 'विद्या',
  },
  {
    id: 'visarga',
    title: 'Visarga (ḥ) Retention',
    pattern: 'ः omission or doubling',
    explanation:
      'Nominative singular masculine nouns and certain indeclinables (like नमः, पुनः, धर्मः) end in visarga (ः) in citation form.',
    exampleWrong: 'धर्म',
    exampleRight: 'धर्मः',
  },
];

// Confusion groups on Devanagari / IAST canonical string for weighted edit distance
const CONFUSION_GROUPS: Array<{ chars: string[]; cost: number; label: string }> = [
  { chars: ['ś', 'ṣ', 's'], cost: 0.35, label: 'Sibilant confusion (ś / ṣ / s)' },
  { chars: ['ṇ', 'n', 'ñ', 'ṅ'], cost: 0.35, label: 'Nasal / retroflex substitution' },
  { chars: ['ṭ', 't'], cost: 0.4, label: 'Retroflex vs. dental stop' },
  { chars: ['ḍ', 'd'], cost: 0.4, label: 'Retroflex vs. dental stop' },
  { chars: ['v', 'b'], cost: 0.35, label: 'Labial v / b confusion' },
  { chars: ['a', 'ā'], cost: 0.35, label: 'Vowel length (a / ā)' },
  { chars: ['i', 'ī'], cost: 0.35, label: 'Vowel length (i / ī)' },
  { chars: ['u', 'ū'], cost: 0.35, label: 'Vowel length (u / ū)' },
  { chars: ['ṛ', 'r'], cost: 0.45, label: 'Vocalic ṛ substitution' },
  { chars: ['ṃ', 'm', 'n'], cost: 0.3, label: 'Anusvāra / nasal alternation' },
  { chars: ['ḥ', 'h'], cost: 0.35, label: 'Visarga / h alternation' },
  { chars: ['k', 'g'], cost: 0.65, label: 'Voicing alternation' },
  { chars: ['c', 'j'], cost: 0.65, label: 'Voicing alternation' },
  { chars: ['t', 'd'], cost: 0.65, label: 'Voicing alternation' },
  { chars: ['p', 'b'], cost: 0.65, label: 'Voicing alternation' },
];

const CONFUSION_MAP = new Map<string, { cost: number; label: string }>();
for (const group of CONFUSION_GROUPS) {
  for (const a of group.chars) {
    for (const b of group.chars) {
      if (a !== b) {
        CONFUSION_MAP.set(`${a}|${b}`, { cost: group.cost, label: group.label });
      }
    }
  }
}

// Segment IAST into phonological tokens so aspirated stops like 'dh', 'kh' compare as single units
function toPhonemes(iast: string): string[] {
  const s = iast.toLowerCase().replace(/ṁ/g, 'ṃ');
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const next = s[i + 1];
    if (
      next === 'h' &&
      (ch === 'k' ||
        ch === 'g' ||
        ch === 'c' ||
        ch === 'j' ||
        ch === 'ṭ' ||
        ch === 'ḍ' ||
        ch === 't' ||
        ch === 'd' ||
        ch === 'p' ||
        ch === 'b')
    ) {
      out.push(ch + next);
      i += 1;
    } else if ((ch === 'a' && (next === 'i' || next === 'u'))) {
      out.push(ch + next);
      i += 1;
    } else {
      out.push(ch);
    }
  }
  return out;
}

function substitutionInfo(a: string, b: string): { cost: number; label: string } {
  if (a === b) return { cost: 0, label: '' };

  const direct = CONFUSION_MAP.get(`${a}|${b}`);
  if (direct) return direct;

  // Aspiration pairs: k <-> kh, d <-> dh, etc.
  if (
    (a.length === 2 && a[1] === 'h' && b === a[0]) ||
    (b.length === 2 && b[1] === 'h' && a === b[0])
  ) {
    return { cost: 0.35, label: 'Aspiration mismatch' };
  }

  // Aspirated retroflex vs dental: ṭh <-> th, ḍh <-> dh
  if ((a === 'ṭh' && b === 'th') || (a === 'th' && b === 'ṭh')) {
    return { cost: 0.4, label: 'Retroflex vs. dental aspirate' };
  }
  if ((a === 'ḍh' && b === 'dh') || (a === 'dh' && b === 'ḍh')) {
    return { cost: 0.4, label: 'Retroflex vs. dental aspirate' };
  }

  return { cost: 1.0, label: 'Character substitution' };
}

function weightedEditDistance(sourceIAST: string, targetIAST: string): {
  distance: number;
  dominantRule: string;
} {
  const a = toPhonemes(sourceIAST);
  const b = toPhonemes(targetIAST);
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  const ruleTrack: string[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(''));

  for (let i = 1; i <= m; i++) {
    // Missing final virāma often yields an extra trailing 'a'
    const delCost = i === m && a[i - 1] === 'a' ? 0.3 : i === m && a[i - 1] === 'ḥ' ? 0.35 : 0.9;
    dp[i][0] = dp[i - 1][0] + delCost;
    ruleTrack[i][0] =
      i === m && a[i - 1] === 'a'
        ? 'Missing final virāma (्)'
        : i === m && a[i - 1] === 'ḥ'
          ? 'Extra visarga (ः)'
          : 'Extra character';
  }
  for (let j = 1; j <= n; j++) {
    const insCost =
      j === n && b[j - 1] === 'ḥ'
        ? 0.35
        : j === n && b[j - 1] === 'a'
          ? 0.35
          : 0.9;
    dp[0][j] = dp[0][j - 1] + insCost;
    ruleTrack[0][j] =
      j === n && b[j - 1] === 'ḥ'
        ? 'Missing visarga (ः)'
        : j === n && b[j - 1] === 'a'
          ? 'Missing inherent vowel'
          : 'Missing character';
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const sub = substitutionInfo(a[i - 1], b[j - 1]);
      const costSub = dp[i - 1][j - 1] + sub.cost;

      const delIsFinalA = i === m && a[i - 1] === 'a' && b[j - 1] === 'm';
      const delCost = delIsFinalA ? 0.25 : i === m && a[i - 1] === 'ḥ' ? 0.35 : 0.85;
      const costDel = dp[i - 1][j] + delCost;

      const insIsFinalA = j === n && b[j - 1] === 'a' && a[i - 1] === 'm';
      const insIsFinalH = j === n && b[j - 1] === 'ḥ';
      const insCost = insIsFinalA ? 0.25 : insIsFinalH ? 0.35 : 0.85;
      const costIns = dp[i][j - 1] + insCost;

      let best = costSub;
      let rule = sub.label || ruleTrack[i - 1][j - 1];

      if (costDel < best) {
        best = costDel;
        rule = delIsFinalA
          ? 'Missing final virāma (्)'
          : i === m && a[i - 1] === 'ḥ'
            ? 'Extra visarga (ः)'
            : 'Extra character';
      }
      if (costIns < best) {
        best = costIns;
        rule = insIsFinalA
          ? 'Extra final virāma (्)'
          : insIsFinalH
            ? 'Missing visarga (ः)'
            : 'Missing character';
      }

      // Adjacent transposition
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        const trans = dp[i - 2][j - 2] + 0.6;
        if (trans < best) {
          best = trans;
          rule = 'Transposed sounds';
        }
      }

      dp[i][j] = best;
      ruleTrack[i][j] = rule;
    }
  }

  let dominantRule = ruleTrack[m][n];
  if (a.length === b.length + 1 && a[a.length - 1] === 'a' && a.slice(0, -1).join('') === b.join('')) {
    dominantRule = 'Missing final virāma (्)';
  } else if (
    b.length === a.length + 1 &&
    b[b.length - 1] === 'ḥ' &&
    b.slice(0, -1).join('') === a.join('')
  ) {
    dominantRule = 'Missing visarga (ः)';
  } else if (
    a.length === b.length &&
    a[a.length - 1] === 'ṃ' &&
    b[b.length - 1] === 'm' &&
    a.slice(0, -1).join('') === b.slice(0, -1).join('')
  ) {
    dominantRule = 'Anusvāra / final म् variant';
  }

  return {
    distance: Number(dp[m][n].toFixed(3)),
    dominantRule: dominantRule || 'Orthographic difference',
  };
}

function buildLookup(customWords: LexiconEntry[]) {
  const allEntries = [...BASE_LEXICON, ...customWords];
  const byDeva = new Map<string, LexiconEntry>();
  const byIAST = new Map<string, LexiconEntry>();

  for (const entry of allEntries) {
    const devaKey = normalizeWord(entry.devanagari);
    const iastKey = entry.iast.toLowerCase().replace(/ṁ/g, 'ṃ');
    if (!byDeva.has(devaKey)) byDeva.set(devaKey, entry);
    if (!byIAST.has(iastKey)) byIAST.set(iastKey, entry);
  }

  return { allEntries, byDeva, byIAST };
}

// Tokenize preserving whitespace and punctuation faithfully
const TOKEN_REGEX =
  /([\u0900-\u0963\u0966-\u096F\u0970-\u097F]+|[A-Za-zāīūṛṝḷḹṅñṭḍṇśṣḥṁṃḻ']+)/g;

export function checkSanskritText(
  text: string,
  customWords: LexiconEntry[],
  ignoredWords: Set<string>
): CheckResult {
  const { allEntries, byDeva, byIAST } = buildLookup(customWords);
  const tokens: SpellToken[] = [];

  let cursor = 0;
  let idx = 0;
  const normalized = text.normalize('NFC');

  for (const match of normalized.matchAll(TOKEN_REGEX)) {
    const start = match.index ?? 0;
    const raw = match[0];

    if (start > cursor) {
      tokens.push({
        id: `sep-${idx++}`,
        raw: normalized.slice(cursor, start),
        clean: '',
        isWord: false,
        start: cursor,
        end: start,
        script: 'other',
        status: 'punctuation',
        suggestions: [],
      });
    }

    const clean = normalizeWord(raw);
    const end = start + raw.length;
    const isDeva = isDevanagariWord(clean);

    // Strip leading/trailing apostrophes in IAST avagraha cases
    const isPureDigits = /^[०-९]+$/.test(clean);
    if (!clean || isPureDigits) {
      tokens.push({
        id: `tok-${idx++}`,
        raw,
        clean,
        isWord: false,
        start,
        end,
        script: isDeva ? 'devanagari' : 'other',
        status: 'punctuation',
        suggestions: [],
      });
      cursor = end;
      continue;
    }

    const canonicalIAST = isDeva
      ? devanagariToIAST(clean).toLowerCase()
      : normalizeHKtoIAST(clean).toLowerCase().replace(/^'+|'+$/g, '');

    if (ignoredWords.has(clean) || ignoredWords.has(canonicalIAST)) {
      tokens.push({
        id: `tok-${idx++}`,
        raw,
        clean,
        isWord: true,
        start,
        end,
        script: isDeva ? 'devanagari' : 'iast',
        status: 'ignored',
        suggestions: [],
      });
      cursor = end;
      continue;
    }

    // 1. Exact dictionary match
    const exactEntry = isDeva ? byDeva.get(clean) : byIAST.get(canonicalIAST);
    if (exactEntry) {
      tokens.push({
        id: `tok-${idx++}`,
        raw,
        clean,
        isWord: true,
        start,
        end,
        script: isDeva ? 'devanagari' : 'iast',
        status: 'correct',
        entry: exactEntry,
        suggestions: [],
      });
      cursor = end;
      continue;
    }

    // 2. Check common valid sandhi / anusvāra variant (e.g. सत्यं vs सत्यम्)
    if (canonicalIAST.endsWith('ṃ')) {
      const mForm = canonicalIAST.slice(0, -1) + 'm';
      const variantEntry = byIAST.get(mForm);
      if (variantEntry) {
        const preferred = isDeva ? variantEntry.devanagari : variantEntry.iast;
        tokens.push({
          id: `tok-${idx++}`,
          raw,
          clean,
          isWord: true,
          start,
          end,
          script: isDeva ? 'devanagari' : 'iast',
          status: 'variant',
          ruleLabel: 'Anusvāra / final म् variant',
          ruleDetail:
            'Valid before consonants under sandhi (मोऽनुस्वारः, 8.3.23); use म् in pause or before vowels.',
          entry: variantEntry,
          suggestions: [
            {
              word: preferred,
              displayDevanagari: variantEntry.devanagari,
              displayIAST: variantEntry.iast,
              meaning: variantEntry.meaning,
              category: variantEntry.category,
              distance: 0.2,
              rule: 'Pause / vowel-initial standard form',
            },
          ],
        });
        cursor = end;
        continue;
      }
    }

    // 3. Check missing final halanta (e.g. संस्कृतम -> संस्कृतम्) or virāma variant
    if (isDeva && clean.endsWith('म') && !clean.endsWith('म्')) {
      const viramaEntry = byDeva.get(clean + '्');
      if (viramaEntry) {
        tokens.push({
          id: `tok-${idx++}`,
          raw,
          clean,
          isWord: true,
          start,
          end,
          script: 'devanagari',
          status: 'error',
          ruleLabel: 'Missing final virāma (्)',
          ruleDetail:
            'Consonant-ending word lacks an explicit virāma (halanta) on the final म्.',
          suggestions: [
            {
              word: viramaEntry.devanagari,
              displayDevanagari: viramaEntry.devanagari,
              displayIAST: viramaEntry.iast,
              meaning: viramaEntry.meaning,
              category: viramaEntry.category,
              distance: 0.25,
              rule: 'Add final virāma (्)',
            },
          ],
        });
        cursor = end;
        continue;
      }
    }

    // 4. Rank suggestions via weighted Sanskrit phonological edit distance
    const maxLen = Math.max(canonicalIAST.length, 3);
    const threshold = Math.min(2.6, Math.max(1.3, maxLen * 0.42));

    const scored: Suggestion[] = [];
    for (const candidate of allEntries) {
      const candIAST = candidate.iast.toLowerCase();
      if (Math.abs(candIAST.length - canonicalIAST.length) > 3) continue;

      const { distance, dominantRule } = weightedEditDistance(canonicalIAST, candIAST);
      if (distance <= threshold) {
        scored.push({
          word: isDeva ? candidate.devanagari : candidate.iast,
          displayDevanagari: candidate.devanagari,
          displayIAST: candidate.iast,
          meaning: candidate.meaning,
          category: candidate.category,
          distance,
          rule: dominantRule,
        });
      }
    }

    scored.sort((a, b) => a.distance - b.distance);
    const topSuggestions = scored.slice(0, 5);
    const primaryRule = topSuggestions[0]?.rule ?? 'Not found in lexicon';

    // Handle missing IAST diacritics softly when transliterated spelling matches cleanly
    const isVariant =
      !isDeva &&
      topSuggestions.length > 0 &&
      topSuggestions[0].distance <= 0.35 &&
      !topSuggestions[0].rule.includes('Missing final virāma');

    tokens.push({
      id: `tok-${idx++}`,
      raw,
      clean,
      isWord: true,
      start,
      end,
      script: isDeva ? 'devanagari' : 'iast',
      status: isVariant ? 'variant' : 'error',
      ruleLabel: primaryRule,
      ruleDetail:
        topSuggestions.length > 0
          ? isDeva
            ? `Closest match suggests ${primaryRule.toLowerCase()}.`
            : `Compare diacritics and phonological form with ${iastToDevanagari(clean)} / ${topSuggestions[0].displayIAST}.`
          : 'This word is not in the active dictionary. Add it if it is a valid inflected form or proper noun.',
      suggestions: topSuggestions,
    });

    cursor = end;
  }

  if (cursor < normalized.length) {
    tokens.push({
      id: `sep-${idx++}`,
      raw: normalized.slice(cursor),
      clean: '',
      isWord: false,
      start: cursor,
      end: normalized.length,
      script: 'other',
      status: 'punctuation',
      suggestions: [],
    });
  }

  const summary: CheckSummary = {
    totalWords: 0,
    correctWords: 0,
    errorWords: 0,
    variantWords: 0,
    ignoredWords: 0,
  };

  for (const t of tokens) {
    if (!t.isWord) continue;
    summary.totalWords += 1;
    if (t.status === 'correct') summary.correctWords += 1;
    else if (t.status === 'error') summary.errorWords += 1;
    else if (t.status === 'variant') summary.variantWords += 1;
    else if (t.status === 'ignored') summary.ignoredWords += 1;
  }

  return { tokens, summary };
}

export function replaceTokenInText(text: string, token: SpellToken, replacement: string): string {
  return text.slice(0, token.start) + replacement + text.slice(token.end);
}

export function replaceAllOccurrences(text: string, targetRaw: string, replacement: string): string {
  if (!targetRaw) return text;
  const escaped = targetRaw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(escaped, 'g'), replacement);
}
