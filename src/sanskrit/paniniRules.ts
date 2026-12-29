import { devanagariToIAST, normalizeWord } from './transliterate';

export interface SutraReference {
  number: string;
  devanagari: string;
  iast: string;
  category:
    | 'Sandhi'
    | 'Subanta'
    | 'Tiṅanta'
    | 'Ṇatva & Orthography'
    | 'Anusvāra & Visarga'
    | 'Saṃjñā & Paribhāṣā';
  summary: string;
  exampleWrong: string;
  exampleRight: string;
  commentaryNote: string;
}

export interface DerivationStep {
  stage: string;
  sutra: string;
  explanation: string;
}

export interface PaniniAnalysisResult {
  word: string;
  verdict: 'correct' | 'incorrect' | 'variant' | 'unknown';
  correctedForm: string;
  correctedIAST: string;
  summary: string;
  sutras: Array<{
    number: string;
    text: string;
    iast: string;
    application: string;
  }>;
  derivation: DerivationStep[];
  commentaryNote: string;
  source: 'panini-local' | 'deepseek';
  modelLabel?: string;
}

export const ASTADHYAYI_SUTRAS: SutraReference[] = [
  {
    number: '1.4.14',
    devanagari: 'सुप्तिङन्तं पदम्',
    iast: 'suptiṅantaṃ padam',
    category: 'Saṃjñā & Paribhāṣā',
    summary: 'Only a form ending in a nominal (sup) or verbal (tiṅ) affix qualifies as a valid Sanskrit pada (word).',
    exampleWrong: 'राम',
    exampleRight: 'रामः',
    commentaryNote: 'In classical usage, bare nominal stems (prātipadika) cannot stand independently in a sentence without inflection (पदत्वम्).',
  },
  {
    number: '8.2.66',
    devanagari: 'ससजुषो रुः',
    iast: 'sasajuṣo ruḥ',
    category: 'Anusvāra & Visarga',
    summary: 'Word-final स् (or ष of सजुष्) is replaced by रुँ (r-element) at the end of a pada.',
    exampleWrong: 'रामस्',
    exampleRight: 'रामः',
    commentaryNote: 'This is the key step before visarga formation in nominative singular nouns like रामः, धर्मः, पाणिनिः.',
  },
  {
    number: '8.3.15',
    devanagari: 'खरवसानयोर्विसर्जनीयः',
    iast: 'kharavasānayor visarjanīyaḥ',
    category: 'Anusvāra & Visarga',
    summary: 'Word-final र is replaced by visarga (ः) before a voiceless consonant (khar) or at pause (avasāna).',
    exampleWrong: 'धर्म',
    exampleRight: 'धर्मः',
    commentaryNote: 'Explains why pause-final nominative masculine forms end in ः (visarga) rather than remaining as bare stem or -स्.',
  },
  {
    number: '8.3.23',
    devanagari: 'मोऽनुस्वारः',
    iast: 'mo ’nusvāraḥ',
    category: 'Anusvāra & Visarga',
    summary: 'Word-final म् becomes anusvāra (ं) when immediately followed by a consonant (hal).',
    exampleWrong: 'सत्यं अस्ति',
    exampleRight: 'सत्यम् अस्ति',
    commentaryNote: 'Before vowels or in sentence-final pause, retain म् (with virāma). Before consonants, ं is standard under Kāśikā practice.',
  },
  {
    number: '8.4.58',
    devanagari: 'अनुस्वारस्य ययि परसवर्णः',
    iast: 'anusvārasya yayi parasavarṇaḥ',
    category: 'Anusvāra & Visarga',
    summary: 'An internal anusvāra before a non-sibilant stop/semivowel assimilates to the homorganic nasal (ङ्, ञ्, ण्, न्, म्).',
    exampleWrong: 'शंतिः',
    exampleRight: 'शान्तिः',
    commentaryNote: 'Classical editions prefer homorganic nasals internally (शान्तिः, संस्कृतम्, अष्टाध्यायी, पण्डितः) over undifferentiated anusvāra.',
  },
  {
    number: '8.4.1',
    devanagari: 'रषाभ्यां नो णः समानपदे',
    iast: 'raṣābhyāṃ no ṇaḥ samānapade',
    category: 'Ṇatva & Orthography',
    summary: 'Within a single pada, dental न is retroflexed to ण when preceded by र or ष.',
    exampleWrong: 'पानिनिः',
    exampleRight: 'पाणिनिः',
    commentaryNote: 'Works with 8.4.2 when vowels, velars, labials, or y/v/h/ṃ intervene — e.g. व्याकरणम्, कारणम्, प्रमाणम्, रामायणम्.',
  },
  {
    number: '8.4.2',
    devanagari: 'अट्कुप्वाङ्नुम्व्यवायेऽपि',
    iast: 'aṭkupvāṅnumvyavāye ’pi',
    category: 'Ṇatva & Orthography',
    summary: 'Retroflexion of न → ण still applies even when vowels, velars, labials, आङ्, or नुम् intervene.',
    exampleWrong: 'व्याकरनम',
    exampleRight: 'व्याकरणम्',
    commentaryNote: 'In व्याकरणम्, र triggers ण in spite of intervening अ; final म also requires virāma (्).',
  },
  {
    number: '6.1.77',
    devanagari: 'इको यणचि',
    iast: 'iko yaṇ aci',
    category: 'Sandhi',
    summary: 'The vowels इ/ई, उ/ऊ, ऋ/ॠ, ऌ (ik) are replaced by semivowels य्, व्, र्, ल् (yaṇ) before a dissimilar vowel (ac).',
    exampleWrong: 'इतिआदि',
    exampleRight: 'इत्यादि',
    commentaryNote: 'One of the foundational vowel sandhi rules in Aṣṭādhyāyī (e.g. सु + आगतम् → स्वागतम्, प्रति + एकम् → प्रत्येकम्).',
  },
  {
    number: '6.1.78',
    devanagari: 'एचोऽयवायावः',
    iast: 'eco ’yavāyāvaḥ',
    category: 'Sandhi',
    summary: 'The diphthongs ए, ओ, ऐ, औ (ec) become अय्, अव्, आय्, आव् respectively before a vowel.',
    exampleWrong: 'भोअति',
    exampleRight: 'भवति',
    commentaryNote: 'Directly operates in verbal derivation: भू → भो (guṇa, 7.3.84) + अ + ति → भवति.',
  },
  {
    number: '6.1.87',
    devanagari: 'आद्गुणः',
    iast: 'ād guṇaḥ',
    category: 'Sandhi',
    summary: 'When अ/आ is followed by इ/उ/ऋ/ऌ, both coalesce into the single guṇa vowel (ए, ओ, अर्, अल्).',
    exampleWrong: 'महाईश्वरः',
    exampleRight: 'महेश्वरः',
    commentaryNote: 'Applies across both external sandhi (देव + इन्द्रः → देवेन्द्रः) and internal word formation.',
  },
  {
    number: '6.1.101',
    devanagari: 'अकः सवर्णे दीर्घः',
    iast: 'akaḥ savarṇe dīrghaḥ',
    category: 'Sandhi',
    summary: 'When a simple vowel (अ/इ/उ/ऋ/ऌ) is followed by a homogeneous vowel, both merge into the corresponding long vowel.',
    exampleWrong: 'विद्य आलयः',
    exampleRight: 'विद्यालयः',
    commentaryNote: 'Enforces vowel length (dīrgha) accuracy, e.g. विद्या + आलयः → विद्यालयः, पुस्तकालयः.',
  },
  {
    number: '3.1.68',
    devanagari: 'कर्तरि शप्',
    iast: 'kartari śap',
    category: 'Tiṅanta',
    summary: 'In active voice (kartari prayoga), the vikaraṇa affix शप् (a) is inserted after a verbal root before sārvadhātuka affixes.',
    exampleWrong: 'भूति',
    exampleRight: 'भवति',
    commentaryNote: 'Combined with 7.3.84 (guṇa) and 6.1.78 (av-ādeśa), yields भवति from root भू.',
  },
  {
    number: '7.3.84',
    devanagari: 'सार्वधातुकार्धधातुकयोः',
    iast: 'sārvadhātukārdhadhātukayoḥ',
    category: 'Tiṅanta',
    summary: 'An ik-final verbal base undergoes guṇa gradation before a sārvadhātuka or ārdhadhātuka affix.',
    exampleWrong: 'भुवति',
    exampleRight: 'भवति',
    commentaryNote: 'Turns the root vowel ऊ of भू into ओ before शप् (अ), setting up 6.1.78 (भो → भव्).',
  },
  {
    number: '8.4.40',
    devanagari: 'स्तोः श्चुना श्चुः',
    iast: 'stoḥ ścunā ścuḥ',
    category: 'Sandhi',
    summary: 'Dental स/त-वर्ग assimilate to palatal श/च-वर्ग when in contact with palatal श or च-वर्ग.',
    exampleWrong: 'सत्चित्',
    exampleRight: 'सच्चित्',
    commentaryNote: 'Maintains correct palatal sibilant and stop distinction; compare 8.4.41 (ष्टुना ष्टुः) for retroflexion.',
  },
  {
    number: '6.1.135',
    devanagari: 'सुट् कात् पूर्वः',
    iast: 'suṭ kāt pūrvaḥ',
    category: 'Subanta',
    summary: 'Augment सुट् (स्) is inserted before कृ after सम् when the meaning is adornment or refinement.',
    exampleWrong: 'संसकृतम',
    exampleRight: 'संस्कृतम्',
    commentaryNote: 'Yields सम् + स् + कृ + त → संस्कृतम् (with 8.3.23 anusvāra before स् and final virāma on म्).',
  },
  {
    number: '1.3.3',
    devanagari: 'हलन्त्यम्',
    iast: 'halantyam',
    category: 'Saṃjñā & Paribhāṣā',
    summary: 'The final consonant of an upadeśa (technical grammatical teaching) receives the it-marker label and is elided by 1.3.9.',
    exampleWrong: 'जगत',
    exampleRight: 'जगत्',
    commentaryNote: 'In written Devanagari, consonant-ending words always show an explicit virāma (् / halanta) so the inherent अ is suppressed.',
  },
];

// Built-in rich Pāṇinian derivations for hallmark forms and common mistakes
const KNOWN_DERIVATIONS: Record<string, PaniniAnalysisResult> = {
  रामः: {
    word: 'रामः',
    verdict: 'correct',
    correctedForm: 'रामः',
    correctedIAST: 'rāmaḥ',
    summary: 'Correct nominative singular (prathamā ekavacana) masculine form of the a-ending stem राम.',
    sutras: [
      {
        number: '4.1.2',
        text: 'स्वौजसमौट्छष्टाभ्याम्भिस्ङेभ्याम्भ्यस्ङसिभ्याम्भ्यस्ङसोसाम्ङ्योस्सुप्',
        iast: 'svaujasamauṭchaṣṭābhyāmbhisṅebhyāmbhyasṅasibhyāmbhyasṅasosāmṅyossup',
        application: 'Introduces the nominative singular affix सुँ after the nominal stem राम.',
      },
      {
        number: '1.3.2',
        text: 'उपदेशेऽजनुनासिक इत्',
        iast: 'upadeśe ’janunāsika it',
        application: 'Marks the nasalized उँ in सुँ as an it-marker, elided by 1.3.9 (तस्य लोपः), leaving स्.',
      },
      {
        number: '8.2.66',
        text: 'ससजुषो रुः',
        iast: 'sasajuṣo ruḥ',
        application: 'Replaces pada-final स् with रुँ (leaving र् after it-elision).',
      },
      {
        number: '8.3.15',
        text: 'खरवसानयोर्विसर्जनीयः',
        iast: 'kharavasānayor visarjanīyaḥ',
        application: 'Replaces final र् with visarga (ः) at pause (avasāna) or before a khar consonant.',
      },
    ],
    derivation: [
      { stage: 'राम', sutra: '1.2.45', explanation: 'Meaningful nominal stem (prātipadika).' },
      { stage: 'राम + सुँ', sutra: '4.1.2', explanation: 'Nominative singular case ending सुँ added.' },
      { stage: 'राम + स्', sutra: '1.3.2 / 1.3.9', explanation: 'Elision of nasalized उँ leaves स्.' },
      { stage: 'राम + रुँ → रामर्', sutra: '8.2.66', explanation: 'Pada-final स् becomes रुँ, then र्.' },
      { stage: 'रामः', sutra: '8.3.15', explanation: 'Final र् becomes visarga (ः) in pause.' },
    ],
    commentaryNote: 'Per Kāśikā, this derivation demonstrates the basic subanta pipeline yielding a valid pada under 1.4.14 (सुप्तिङन्तं पदम्).',
    source: 'panini-local',
  },
  भवति: {
    word: 'भवति',
    verdict: 'correct',
    correctedForm: 'भवति',
    correctedIAST: 'bhavati',
    summary: 'Correct 3rd person singular present indicative (laṭ, prathama puruṣa ekavacana) active form of root भू (सत्तायाम्).',
    sutras: [
      {
        number: '3.2.123',
        text: 'वर्तमाने लट्',
        iast: 'vartamāne laṭ',
        application: 'Introduces tense marker लट् after root भू to denote present action.',
      },
      {
        number: '3.4.78',
        text: 'तिप्तस्झिसिप्थस्थमिब्वस्मस्ताताम्झथासाथांध्वमिड्वहिमहिङ्',
        iast: 'tiptasjhisipthasthamibvasmastātāmjha...',
        application: 'Substitutes 3rd person singular affix तिप् for लट्; प् is elided by 1.3.3/1.3.9 leaving ति.',
      },
      {
        number: '3.1.68',
        text: 'कर्तरि शप्',
        iast: 'kartari śap',
        application: 'Inserts the bhvādi-gaṇa vikaraṇa शप् (अ) between भू and ति in active voice.',
      },
      {
        number: '7.3.84',
        text: 'सार्वधातुकार्धधातुकयोः',
        iast: 'sārvadhātukārdhadhātukayoḥ',
        application: 'Applies guṇa gradation to the final ऊ of भू, turning it into ओ (भो).',
      },
      {
        number: '6.1.78',
        text: 'एचोऽयवायावः',
        iast: 'eco ’yavāyāvaḥ',
        application: 'Replaces ओ with अव् before the following vowel अ of शप्.',
      },
    ],
    derivation: [
      { stage: 'भू', sutra: '1.3.1', explanation: 'Verbal root भू (bhvādi-gaṇa, “to be/become”).' },
      { stage: 'भू + लट्', sutra: '3.2.123', explanation: 'Present tense abstract marker attached.' },
      { stage: 'भू + ति', sutra: '3.4.78 / 1.3.3', explanation: 'तिप् replaces लट्; final प् is elided.' },
      { stage: 'भू + अ + ति', sutra: '3.1.68', explanation: 'Vikaraṇa शप् (अ) inserted in kartari prayoga.' },
      { stage: 'भो + अ + ति', sutra: '7.3.84', explanation: 'Guṇa converts ऊ → ओ before sārvadhātuka affix.' },
      { stage: 'भव् + अ + ति → भवति', sutra: '6.1.78', explanation: 'अव् replaces ओ before अ, joining to form भवति.' },
    ],
    commentaryNote: 'Classic active-voice (kartari prayoga) derivation contrasted with karmaṇi/bhāve prayoga (भूयते via 3.1.67 सार्वधातुके यक्).',
    source: 'panini-local',
  },
  संस्कृतम्: {
    word: 'संस्कृतम्',
    verdict: 'correct',
    correctedForm: 'संस्कृतम्',
    correctedIAST: 'saṃskṛtam',
    summary: 'Correct neuter nominative/accusative singular form of सम् + कृ + क्त with सुट्-augment.',
    sutras: [
      {
        number: '6.1.135',
        text: 'सुट् कात् पूर्वः',
        iast: 'suṭ kāt pūrvaḥ',
        application: 'Inserts the augment सुट् (स्) before कृ following सम् in the sense of refinement.',
      },
      {
        number: '8.3.23',
        text: 'मोऽनुस्वारः',
        iast: 'mo ’nusvāraḥ',
        application: 'Converts म् of सम् into anusvāra (ं) before the following consonant स्.',
      },
      {
        number: '1.3.3',
        text: 'हलन्त्यम्',
        iast: 'halantyam',
        application: 'Retains explicit virāma on the final म् of the neuter ending अम् in pause.',
      },
    ],
    derivation: [
      { stage: 'सम् + कृ + क्त', sutra: '3.2.102', explanation: 'Past passive participle formed with क्त (त).' },
      { stage: 'सम् + स् + कृ + त', sutra: '6.1.135', explanation: 'Augment सुट् (स्) added before कृ.' },
      { stage: 'संस्कृत + सुँ (अम्)', sutra: '8.3.23 / 7.1.24', explanation: 'Anusvāra replaces म्; neuter ending अम् applied.' },
      { stage: 'संस्कृतम्', sutra: '1.4.14', explanation: 'Complete inflected pada ending in halanta म्.' },
    ],
    commentaryNote: 'Avoid writing संसकृतम (missing halanta on both स् and म्) or संश्कृतम् (incorrect palatal sibilant).',
    source: 'panini-local',
  },
  पाणिनिः: {
    word: 'पाणिनिः',
    verdict: 'correct',
    correctedForm: 'पाणिनिः',
    correctedIAST: 'pāṇiniḥ',
    summary: 'Correct nominative singular form of the grammarian’s name with retroflex ण and final visarga.',
    sutras: [
      {
        number: '8.4.1',
        text: 'रषाभ्यां नो णः समानपदे',
        iast: 'raṣābhyāṃ no ṇaḥ samānapade',
        application: 'Retroflex nasal ण is lexically established in the stem पाणिनि (patronymic of पणिन्).',
      },
      {
        number: '8.2.66',
        text: 'ससजुषो रुः',
        iast: 'sasajuṣo ruḥ',
        application: 'Converts the nominative singular ending स् into रुँ (र्).',
      },
      {
        number: '8.3.15',
        text: 'खरवसानयोर्विसर्जनीयः',
        iast: 'kharavasānayor visarjanīyaḥ',
        application: 'Converts pada-final र् to visarga (ः).',
      },
    ],
    derivation: [
      { stage: 'पाणिनि', sutra: '4.1.95', explanation: 'Patronymic stem retaining retroflex ण.' },
      { stage: 'पाणिनि + सुँ', sutra: '4.1.2', explanation: 'Nominative singular ending added.' },
      { stage: 'पाणिनिः', sutra: '8.2.66 / 8.3.15', explanation: 'स् → रुँ → visarga (ः).' },
    ],
    commentaryNote: 'Writing पानिनिः with dental न is incorrect; the first nasal is retroflex ण and the second nasal is dental न.',
    source: 'panini-local',
  },
};

export function buildLocalPaniniAnalysis(
  rawWord: string,
  suggestedWord: string | undefined,
  status: 'correct' | 'error' | 'variant' | 'ignored',
  ruleLabel?: string
): PaniniAnalysisResult {
  const clean = normalizeWord(rawWord);

  if (KNOWN_DERIVATIONS[clean]) {
    return KNOWN_DERIVATIONS[clean];
  }

  if (suggestedWord && KNOWN_DERIVATIONS[normalizeWord(suggestedWord)] && status !== 'correct') {
    const base = KNOWN_DERIVATIONS[normalizeWord(suggestedWord)];
    return {
      ...base,
      word: clean,
      verdict: status === 'variant' ? 'variant' : 'incorrect',
      summary: `“${clean}” is ${
        status === 'variant' ? 'a sandhi/orthographic variant of' : 'incorrect; expected'
      } “${base.correctedForm}”. ${ruleLabel ? `Primary issue: ${ruleLabel}.` : ''}`,
    };
  }

  // Match sūtras heuristically based on detected phonological rule label
  const rl = (ruleLabel ?? '').toLowerCase();
  const matchedSutras: PaniniAnalysisResult['sutras'] = [];

  if (rl.includes('virāma') || rl.includes('halanta')) {
    matchedSutras.push({
      number: '1.3.3',
      text: 'हलन्त्यम्',
      iast: 'halantyam',
      application: 'Consonant-ending forms must mark the final consonant with explicit virāma (्).',
    });
  }
  if (rl.includes('anusvāra') || rl.includes('nasal')) {
    matchedSutras.push({
      number: '8.3.23',
      text: 'मोऽनुस्वारः',
      iast: 'mo ’nusvāraḥ',
      application: 'Word-final म् alternates with anusvāra (ं) before consonants; retain म् before vowels or pause.',
    });
    matchedSutras.push({
      number: '8.4.58',
      text: 'अनुस्वारस्य ययि परसवर्णः',
      iast: 'anusvārasya yayi parasavarṇaḥ',
      application: 'Prefer the homorganic nasal inside a word (e.g. शान्तिः, संस्कृतम्, पण्डितः).',
    });
  }
  if (rl.includes('retroflex') || rl.includes('ṇatva')) {
    matchedSutras.push({
      number: '8.4.1',
      text: 'रषाभ्यां नो णः समानपदे',
      iast: 'raṣābhyāṃ no ṇaḥ samānapade',
      application: 'Check whether र or ष conditions retroflex ण instead of dental न within the same pada.',
    });
    matchedSutras.push({
      number: '8.4.2',
      text: 'अट्कुप्वाङ्नुम्व्यवायेऽपि',
      iast: 'aṭkupvāṅnumvyavāye ’pi',
      application: 'Retroflexion applies across intervening vowels, velars, labials, आङ्, and नुम्.',
    });
  }
  if (rl.includes('visarga')) {
    matchedSutras.push({
      number: '8.2.66',
      text: 'ससजुषो रुः',
      iast: 'sasajuṣo ruḥ',
      application: 'Pada-final स् becomes रुँ before turning into visarga.',
    });
    matchedSutras.push({
      number: '8.3.15',
      text: 'खरवसानयोर्विसर्जनीयः',
      iast: 'kharavasānayor visarjanīyaḥ',
      application: 'Pada-final र् becomes visarga (ः) before voiceless consonants or in pause.',
    });
  }
  if (rl.includes('sibilant')) {
    matchedSutras.push({
      number: '8.4.40',
      text: 'स्तोः श्चुना श्चुः',
      iast: 'stoḥ ścunā ścuḥ',
      application: 'Palatal श (ś), retroflex ष (ṣ), and dental स (s) are phonemically distinct in Sanskrit orthography.',
    });
  }
  if (rl.includes('vowel length')) {
    matchedSutras.push({
      number: '6.1.101',
      text: 'अकः सवर्णे दीर्घः',
      iast: 'akaḥ savarṇe dīrghaḥ',
      application: 'Distinguish short (hrasva) and long (dīrgha) vowels accurately for lexical identity and meter.',
    });
  }
  if (matchedSutras.length === 0) {
    matchedSutras.push({
      number: '1.4.14',
      text: 'सुप्तिङन्तं पदम्',
      iast: 'suptiṅantaṃ padam',
      application:
        status === 'correct'
          ? 'Verified against the active Classical Sanskrit lexicon as a valid form.'
          : 'Check nominal/verbal inflection (sup/tiṅ) and stem orthography.',
    });
  }

  const target = suggestedWord ? normalizeWord(suggestedWord) : clean;
  const targetIAST = /[\u0900-\u097F]/.test(target) ? devanagariToIAST(target) : target;

  return {
    word: clean,
    verdict:
      status === 'correct'
        ? 'correct'
        : status === 'variant'
          ? 'variant'
          : status === 'ignored'
            ? 'unknown'
            : 'incorrect',
    correctedForm: target,
    correctedIAST: targetIAST,
    summary:
      status === 'correct'
        ? `“${clean}” is attested as a valid Sanskrit form in the active dictionary.`
        : status === 'variant'
          ? `“${clean}” is an acceptable sandhi/orthographic variant of “${target}”.`
          : suggestedWord
            ? `“${clean}” appears misspelled. Closest attested form is “${target}” (${ruleLabel ?? 'orthographic difference'}).`
            : `“${clean}” was not matched in the built-in lexicon. Configure the DeepSeek backend key for open-ended Pāṇinian derivation.`,
    sutras: matchedSutras,
    derivation: suggestedWord
      ? [
          {
            stage: `${clean} → ${target}`,
            sutra: matchedSutras[0].number,
            explanation: matchedSutras[0].application,
          },
        ]
      : [],
    commentaryNote:
      'Generated by the built-in Aṣṭādhyāyī rule analyzer. Add DEEPSEEK_API_KEY in server environment secrets to enable live DeepSeek Pāṇinian commentary.',
    source: 'panini-local',
  };
}
