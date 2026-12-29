export type ScriptKind = 'devanagari' | 'iast' | 'mixed';

const INDEPENDENT_VOWELS: Array<[string, string]> = [
  ['आ', 'ā'],
  ['ई', 'ī'],
  ['ऊ', 'ū'],
  ['ॠ', 'ṝ'],
  ['ॡ', 'ḹ'],
  ['ऐ', 'ai'],
  ['औ', 'au'],
  ['अ', 'a'],
  ['इ', 'i'],
  ['उ', 'u'],
  ['ऋ', 'ṛ'],
  ['ऌ', 'ḷ'],
  ['ए', 'e'],
  ['ओ', 'o'],
];

const MATRAS: Array<[string, string]> = [
  ['ा', 'ā'],
  ['ी', 'ī'],
  ['ू', 'ū'],
  ['ॄ', 'ṝ'],
  ['ॣ', 'ḹ'],
  ['ै', 'ai'],
  ['ौ', 'au'],
  ['ि', 'i'],
  ['ु', 'u'],
  ['ृ', 'ṛ'],
  ['ॢ', 'ḷ'],
  ['े', 'e'],
  ['ो', 'o'],
];

const CONSONANTS: Array<[string, string]> = [
  ['क', 'k'],
  ['ख', 'kh'],
  ['ग', 'g'],
  ['घ', 'gh'],
  ['ङ', 'ṅ'],
  ['च', 'c'],
  ['छ', 'ch'],
  ['ज', 'j'],
  ['झ', 'jh'],
  ['ञ', 'ñ'],
  ['ट', 'ṭ'],
  ['ठ', 'ṭh'],
  ['ड', 'ḍ'],
  ['ढ', 'ḍh'],
  ['ण', 'ṇ'],
  ['त', 't'],
  ['थ', 'th'],
  ['द', 'd'],
  ['ध', 'dh'],
  ['न', 'n'],
  ['प', 'p'],
  ['फ', 'ph'],
  ['ब', 'b'],
  ['भ', 'bh'],
  ['म', 'm'],
  ['य', 'y'],
  ['र', 'r'],
  ['ल', 'l'],
  ['ळ', 'ḻ'],
  ['व', 'v'],
  ['श', 'ś'],
  ['ष', 'ṣ'],
  ['स', 's'],
  ['ह', 'h'],
];

const VIRAMA = '्';
const ANUSVARA = 'ं';
const CANDRABINDU = 'ँ';
const VISARGA = 'ः';
const AVAGRAHA = 'ऽ';
const DANDA = '।';
const DOUBLE_DANDA = '॥';

const DEV_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

const DEVA_VOWEL_MAP = new Map(INDEPENDENT_VOWELS);
const DEVA_MATRA_MAP = new Map(MATRAS);
const DEVA_CONSONANT_MAP = new Map(CONSONANTS);

const IAST_VOWELS: Array<[string, string, string]> = [
  ['ai', 'ऐ', 'ै'],
  ['au', 'औ', 'ौ'],
  ['ā', 'आ', 'ा'],
  ['ī', 'ई', 'ी'],
  ['ū', 'ऊ', 'ू'],
  ['ṝ', 'ॠ', 'ॄ'],
  ['ḹ', 'ॡ', 'ॣ'],
  ['ṛ', 'ऋ', 'ृ'],
  ['ḷ', 'ऌ', 'ॢ'],
  ['a', 'अ', ''],
  ['i', 'इ', 'ि'],
  ['u', 'उ', 'ु'],
  ['e', 'ए', 'े'],
  ['o', 'ओ', 'ो'],
];

const IAST_CONSONANTS: Array<[string, string]> = [
  ['kh', 'ख'],
  ['gh', 'घ'],
  ['ch', 'छ'],
  ['jh', 'झ'],
  ['ṭh', 'ठ'],
  ['ḍh', 'ढ'],
  ['th', 'थ'],
  ['dh', 'ध'],
  ['ph', 'फ'],
  ['bh', 'भ'],
  ['k', 'क'],
  ['g', 'ग'],
  ['ṅ', 'ङ'],
  ['c', 'च'],
  ['j', 'ज'],
  ['ñ', 'ञ'],
  ['ṭ', 'ट'],
  ['ḍ', 'ड'],
  ['ṇ', 'ण'],
  ['t', 'त'],
  ['d', 'द'],
  ['n', 'न'],
  ['p', 'प'],
  ['b', 'ब'],
  ['m', 'म'],
  ['y', 'य'],
  ['r', 'र'],
  ['l', 'ल'],
  ['ḻ', 'ळ'],
  ['v', 'व'],
  ['ś', 'श'],
  ['ṣ', 'ष'],
  ['s', 'स'],
  ['h', 'ह'],
];

export function detectScript(text: string): ScriptKind {
  const hasDeva = /[\u0900-\u097F]/.test(text);
  const hasLatin = /[A-Za-zāīūṛṝḷḹṅñṭḍṇśṣḥṁṃḻ']/.test(text);
  if (hasDeva && hasLatin) return 'mixed';
  if (hasDeva) return 'devanagari';
  return 'iast';
}

export function isDevanagariWord(word: string): boolean {
  return /[\u0900-\u097F]/.test(word);
}

/**
 * Normalizes Harvard-Kyoto ASCII shorthand to IAST for users without diacritic keyboards.
 */
export function normalizeHKtoIAST(input: string): string {
  // Only apply HK conversion if text has no diacritics already and uses uppercase HK markers
  if (/[āīūṛṝḷḹṅñṭḍṇśṣḥṁṃḻ]/.test(input)) {
    return input.replace(/ṁ/g, 'ṃ');
  }
  const hasHKMarkers = /[AIURGLTNDJSMH]/.test(input) || /[a-z][z]/.test(input);
  if (!hasHKMarkers) return input.replace(/ṁ/g, 'ṃ');

  return input
    .replace(/RR/g, 'ṝ')
    .replace(/lR/g, 'ḷ')
    .replace(/A/g, 'ā')
    .replace(/I/g, 'ī')
    .replace(/U/g, 'ū')
    .replace(/R/g, 'ṛ')
    .replace(/G/g, 'ṅ')
    .replace(/J/g, 'ñ')
    .replace(/T/g, 'ṭ')
    .replace(/D/g, 'ḍ')
    .replace(/N/g, 'ṇ')
    .replace(/z/g, 'ś')
    .replace(/S/g, 'ṣ')
    .replace(/M/g, 'ṃ')
    .replace(/H/g, 'ḥ')
    .replace(/ṁ/g, 'ṃ');
}

export function devanagariToIAST(input: string): string {
  const text = input.normalize('NFC');
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (DEVA_CONSONANT_MAP.has(ch)) {
      out += DEVA_CONSONANT_MAP.get(ch)!;
      const next = text[i + 1];
      if (next === VIRAMA) {
        i += 1;
      } else if (next && DEVA_MATRA_MAP.has(next)) {
        out += DEVA_MATRA_MAP.get(next)!;
        i += 1;
      } else {
        out += 'a';
      }
      continue;
    }
    if (DEVA_VOWEL_MAP.has(ch)) {
      out += DEVA_VOWEL_MAP.get(ch)!;
      continue;
    }
    if (ch === ANUSVARA) {
      out += 'ṃ';
    } else if (ch === CANDRABINDU) {
      out += 'm̐';
    } else if (ch === VISARGA) {
      out += 'ḥ';
    } else if (ch === AVAGRAHA) {
      out += "'";
    } else if (ch === DOUBLE_DANDA) {
      out += '||';
    } else if (ch === DANDA) {
      out += '|';
    } else if (DEV_DIGITS[ch]) {
      out += DEV_DIGITS[ch];
    } else {
      out += ch;
    }
  }
  return out;
}

export function iastToDevanagari(input: string): string {
  const normalized = input.normalize('NFC').replace(/ṁ/g, 'ṃ').replace(/w/g, 'v');
  let out = '';
  let i = 0;

  while (i < normalized.length) {
    const slice2 = normalized.slice(i, i + 2);
    const slice2Lower = slice2.toLowerCase();

    if (slice2 === '||') {
      out += DOUBLE_DANDA;
      i += 2;
      continue;
    }

    // Try matching consonant (2-char aspirated first, then 1-char)
    const consMatch = IAST_CONSONANTS.find(([lat]) =>
      lat.length === 2 ? slice2Lower === lat : normalized[i].toLowerCase() === lat
    );
    if (consMatch) {
      const [lat, deva] = consMatch;
      out += deva;
      i += lat.length;

      // Check following vowel
      const rest2 = normalized.slice(i, i + 2).toLowerCase();
      const rest1 = normalized[i]?.toLowerCase() ?? '';
      const vowelMatch = IAST_VOWELS.find(([vLat]) =>
        vLat.length === 2 ? rest2 === vLat : rest1 === vLat
      );

      if (vowelMatch) {
        out += vowelMatch[2]; // empty for 'a', matra otherwise
        i += vowelMatch[0].length;
      } else {
        out += VIRAMA;
      }
      continue;
    }

    // Try matching independent vowel
    const vowelMatch = IAST_VOWELS.find(([vLat]) =>
      vLat.length === 2 ? slice2Lower === vLat : normalized[i].toLowerCase() === vLat
    );
    if (vowelMatch) {
      out += vowelMatch[1];
      i += vowelMatch[0].length;
      continue;
    }

    const ch = normalized[i];
    if (ch === 'ṃ' || ch === 'ṁ') {
      out += ANUSVARA;
    } else if (ch === 'ḥ') {
      out += VISARGA;
    } else if (ch === "'") {
      out += AVAGRAHA;
    } else if (ch === '|') {
      out += DANDA;
    } else {
      out += ch;
    }
    i += 1;
  }

  return out.normalize('NFC');
}

export function normalizeWord(word: string): string {
  return word
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/ṁ/g, 'ṃ')
    .trim();
}
