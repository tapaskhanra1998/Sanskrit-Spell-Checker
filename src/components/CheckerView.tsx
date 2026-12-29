import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpenCheck,
  BookPlus,
  Check,
  Copy,
  Download,
  EyeOff,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { SAMPLE_PASSAGES } from '../sanskrit/lexicon';
import {
  buildLocalPaniniAnalysis,
  type PaniniAnalysisResult,
} from '../sanskrit/paniniRules';
import type { CheckResult, SpellToken } from '../sanskrit/spellChecker';
import {
  detectScript,
  devanagariToIAST,
  iastToDevanagari,
} from '../sanskrit/transliterate';

interface CheckerViewProps {
  text: string;
  onChangeText: (value: string) => void;
  result: CheckResult;
  selectedTokenId: string | null;
  onSelectToken: (id: string | null) => void;
  onReplaceToken: (token: SpellToken, replacement: string) => void;
  onReplaceAll: (targetRaw: string, replacement: string) => void;
  onAddWordToDictionary: (word: string) => void;
  onIgnoreWord: (word: string) => void;
  deepSeekConfigured: boolean;
  deepSeekModel: string;
  analysisCache: Record<string, PaniniAnalysisResult>;
  onSaveAnalysis: (key: string, analysis: PaniniAnalysisResult) => void;
  onOpenSkillSetup: () => void;
}

export function CheckerView({
  text,
  onChangeText,
  result,
  selectedTokenId,
  onSelectToken,
  onReplaceToken,
  onReplaceAll,
  onAddWordToDictionary,
  onIgnoreWord,
  deepSeekConfigured,
  deepSeekModel,
  analysisCache,
  onSaveAnalysis,
  onOpenSkillSetup,
}: CheckerViewProps) {
  const [copied, setCopied] = useState(false);
  const [loadingDeep, setLoadingDeep] = useState(false);
  const [deepError, setDeepError] = useState<string | null>(null);
  const [directQuery, setDirectQuery] = useState('');

  const scriptKind = useMemo(() => detectScript(text), [text]);

  const flaggedTokens = useMemo(
    () => result.tokens.filter((t) => t.isWord && (t.status === 'error' || t.status === 'variant')),
    [result.tokens]
  );

  const selectedToken = useMemo(() => {
    if (selectedTokenId) {
      const exact = result.tokens.find((t) => t.id === selectedTokenId);
      if (exact) return exact;
    }
    return flaggedTokens[0] ?? result.tokens.find((t) => t.isWord) ?? null;
  }, [result.tokens, selectedTokenId, flaggedTokens]);

  const activeAnalysis: PaniniAnalysisResult | null = useMemo(() => {
    if (!selectedToken) return null;
    const cached = analysisCache[selectedToken.clean];
    if (cached) return cached;
    return buildLocalPaniniAnalysis(
      selectedToken.clean,
      selectedToken.suggestions[0]?.word,
      selectedToken.status === 'punctuation' ? 'correct' : selectedToken.status,
      selectedToken.ruleLabel
    );
  }, [selectedToken, analysisCache]);

  function handleTransliterate() {
    if (!text.trim()) return;
    if (scriptKind === 'devanagari') {
      onChangeText(devanagariToIAST(text));
    } else {
      onChangeText(iastToDevanagari(text));
    }
  }

  async function handleCopy() {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be unavailable inside restricted iframes
    }
  }

  function handleDownloadReport() {
    const lines: string[] = [
      'Sanskrit Spell Checker — Pāṇinian Verification Report',
      '======================================================',
      '',
      `Total words: ${result.summary.totalWords}`,
      `Correct: ${result.summary.correctWords}`,
      `Incorrect: ${result.summary.errorWords}`,
      `Sandhi variants: ${result.summary.variantWords}`,
      '',
      'Checked Text:',
      text,
      '',
      'Flagged Forms:',
    ];
    if (flaggedTokens.length === 0) {
      lines.push('None — all words verified against active rules.');
    } else {
      for (const tok of flaggedTokens) {
        const sug = tok.suggestions.map((s) => s.word).join(', ') || 'No suggestion';
        lines.push(
          `- ${tok.clean} [${tok.status === 'error' ? 'Incorrect' : 'Variant'}] — ${tok.ruleLabel ?? 'Review'} — Suggestions: ${sug}`
        );
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sanskrit-spell-report.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function runPaniniCheck(word: string, suggested?: string) {
    if (!word.trim()) return;
    setLoadingDeep(true);
    setDeepError(null);
    try {
      const response = await fetch('/api/panini-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: word.trim(),
          context: text.slice(0, 600),
          suggested,
        }),
      });
      const data = await response.json();
      if (response.ok && data.source === 'deepseek' && data.analysis) {
        onSaveAnalysis(word.trim(), data.analysis as PaniniAnalysisResult);
      } else if (data.error) {
        setDeepError(data.error as string);
      } else {
        const localFallback = buildLocalPaniniAnalysis(
          word.trim(),
          suggested,
          selectedToken?.clean === word.trim() && selectedToken.status !== 'punctuation'
            ? selectedToken.status
            : 'error',
          selectedToken?.ruleLabel
        );
        onSaveAnalysis(word.trim(), localFallback);
        if (!data.configured) {
          setDeepError(
            'DeepSeek API key is not configured on the server yet — showing built-in Aṣṭādhyāyī sūtra analysis.'
          );
        }
      }
    } catch {
      setDeepError('Could not reach the analysis endpoint — showing built-in Aṣṭādhyāyī rules.');
    } finally {
      setLoadingDeep(false);
    }
  }

  function handleDirectAnalyze(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = directQuery.trim();
    if (!cleaned) return;
    onChangeText(text.trim() ? `${text.trim()} ${cleaned}` : cleaned);
    setDirectQuery('');
    void runPaniniCheck(cleaned);
  }

  return (
    <div className="space-y-8">
      {/* Editorial Intro + Sample Strip */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between border-b border-zinc-200 pb-6">
        <div className="max-w-2xl space-y-2">
          <h1 className="serif-heading text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900">
            Verify Sanskrit spelling with Pāṇinian rules
          </h1>
          <p className="text-[15px] leading-relaxed text-zinc-600">
            Inspect Devanagari, IAST, or Harvard-Kyoto text for sibilant, retroflex, vowel-length,
            anusvāra, visarga, and halanta errors—backed by exact Aṣṭādhyāyī sūtras and derivation steps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {SAMPLE_PASSAGES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                onChangeText(sample.text);
                onSelectToken(null);
                setDeepError(null);
              }}
              className="px-3 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-md hover:border-zinc-400 hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary metrics row — unboxed typography with tabular numerals */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-600">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
          <span>
            <strong className="font-semibold text-zinc-900">{result.summary.totalWords}</strong> words
          </span>
          <span aria-hidden="true" className="text-zinc-300">
            ·
          </span>
          <span>
            <strong className="font-semibold text-emerald-700">{result.summary.correctWords}</strong>{' '}
            correct
          </span>
          <span aria-hidden="true" className="text-zinc-300">
            ·
          </span>
          <span>
            <strong className="font-semibold text-red-700">{result.summary.errorWords}</strong>{' '}
            incorrect
          </span>
          <span aria-hidden="true" className="text-zinc-300">
            ·
          </span>
          <span>
            <strong className="font-semibold text-amber-700">{result.summary.variantWords}</strong>{' '}
            sandhi variants
          </span>
          <span aria-hidden="true" className="text-zinc-300">
            ·
          </span>
          <span className="capitalize">Script: {scriptKind}</span>
        </div>

        <button
          type="button"
          onClick={onOpenSkillSetup}
          className="text-xs text-zinc-600 hover:text-zinc-900 underline underline-offset-4 decoration-zinc-300 hover:decoration-zinc-600 transition-colors cursor-pointer whitespace-nowrap"
        >
          {deepSeekConfigured
            ? `Model connected: ${deepSeekModel}`
            : 'Built-in Aṣṭādhyāyī rules active · Setup DeepSeek / OpenCode'}
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Input + Annotated Preview */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Input Pane */}
          <section className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-zinc-100">
              <span className="text-xs font-medium text-zinc-700">Input Text (Devanagari / IAST / HK)</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleTransliterate}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-700 rounded hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Convert between Devanagari and IAST"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>{scriptKind === 'devanagari' ? 'To IAST' : 'To Devanagari'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-700 rounded hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-700 rounded hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeText('');
                    onSelectToken(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-500 rounded hover:bg-zinc-100 hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
            <textarea
              value={text}
              onChange={(e) => onChangeText(e.target.value)}
              rows={5}
              spellCheck={false}
              placeholder="Enter Sanskrit prose or verses in Devanagari (e.g. संसकृतम भासा अस्ति) or IAST (e.g. saṃskṛtam bhāṣā asti)…"
              className={`w-full p-4 text-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-900 resize-y ${
                scriptKind === 'devanagari' ? 'devanagari' : 'font-serif'
              }`}
            />
          </section>

          {/* Annotated Interactive Output */}
          <section className="bg-white border border-zinc-200 rounded-lg p-5 flex-1 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-zinc-100">
              <h2 className="text-sm font-semibold text-zinc-900">Annotated Reading View</h2>
              <div className="flex items-center gap-3 text-xs text-zinc-500">
                <span className="spell-error text-zinc-800">Incorrect</span>
                <span aria-hidden="true">·</span>
                <span className="spell-variant text-zinc-800">Sandhi variant</span>
                <span aria-hidden="true">·</span>
                <span>Click any word to inspect</span>
              </div>
            </div>

            {text.trim().length === 0 ? (
              <p className="text-sm text-zinc-400 py-8 text-center">
                Enter Sanskrit text above or select a sample passage to inspect spelling and sūtra rulings.
              </p>
            ) : (
              <div
                className={`text-xl leading-[2.1] text-zinc-900 whitespace-pre-wrap break-words ${
                  scriptKind === 'devanagari' ? 'devanagari' : 'font-serif'
                }`}
              >
                {result.tokens.map((tok) => {
                  if (!tok.isWord) {
                    return <span key={tok.id}>{tok.raw}</span>;
                  }
                  const isSelected = selectedToken?.id === tok.id;
                  const stateClass =
                    tok.status === 'error'
                      ? 'spell-error hover:bg-red-50'
                      : tok.status === 'variant'
                        ? 'spell-variant hover:bg-amber-50'
                        : 'hover:bg-zinc-100';
                  const selectedRing = isSelected
                    ? tok.status === 'error'
                      ? 'bg-red-50 ring-1 ring-red-300'
                      : tok.status === 'variant'
                        ? 'bg-amber-50 ring-1 ring-amber-300'
                        : 'bg-indigo-50 ring-1 ring-indigo-300'
                    : '';

                  return (
                    <button
                      key={tok.id}
                      type="button"
                      onClick={() => {
                        onSelectToken(tok.id);
                        setDeepError(null);
                      }}
                      className={`inline rounded px-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-900 ${stateClass} ${selectedRing}`}
                    >
                      {tok.raw}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick word verification input */}
            <form
              onSubmit={handleDirectAnalyze}
              className="mt-6 pt-4 border-t border-zinc-100 flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={directQuery}
                onChange={(e) => setDirectQuery(e.target.value)}
                placeholder="Quick derive or check a single form (e.g. रामः, भवति, पानिनिः)…"
                className="flex-1 px-3 py-2 text-sm border border-zinc-200 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-900"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-zinc-900 bg-zinc-100 border border-zinc-200 rounded-md hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Verify Form
              </button>
            </form>
          </section>
        </div>

        {/* Right: Pāṇinian Ruling & Derivation Inspector */}
        <aside className="lg:col-span-5 bg-white border border-zinc-200 rounded-lg p-5 flex flex-col">
          {!selectedToken || !activeAnalysis ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-zinc-800">No word selected</p>
              <p className="text-xs text-zinc-500">
                Select any word in the reading view to inspect its correctness verdict, Aṣṭādhyāyī sūtras, and derivation steps.
              </p>
            </div>
          ) : (
            <div className="space-y-5 flex-1">
              {/* Verdict Header */}
              <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                    <span
                      className={
                        activeAnalysis.verdict === 'correct'
                          ? 'text-emerald-700'
                          : activeAnalysis.verdict === 'variant'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }
                    >
                      {activeAnalysis.verdict === 'correct'
                        ? 'Correct form'
                        : activeAnalysis.verdict === 'variant'
                          ? 'Acceptable sandhi variant'
                          : activeAnalysis.verdict === 'incorrect'
                            ? 'Incorrect orthography'
                            : 'Unlisted form'}
                    </span>
                    <span aria-hidden="true" className="text-zinc-300">
                      ·
                    </span>
                    <span className="text-zinc-500 font-mono text-[11px]">
                      {activeAnalysis.source === 'deepseek'
                        ? `DeepSeek (${activeAnalysis.modelLabel ?? 'model'})`
                        : 'Aṣṭādhyāyī rules'}
                    </span>
                  </div>
                  <h3 className="devanagari text-2xl font-semibold text-zinc-900 break-words">
                    {selectedToken.clean}
                  </h3>
                  {activeAnalysis.correctedIAST && (
                    <p className="font-mono text-xs text-zinc-500">
                      {selectedToken.status === 'correct'
                        ? activeAnalysis.correctedIAST
                        : `Target: ${activeAnalysis.correctedForm} (${activeAnalysis.correctedIAST})`}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={loadingDeep}
                  onClick={() =>
                    void runPaniniCheck(selectedToken.clean, selectedToken.suggestions[0]?.word)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-indigo-900 rounded-md hover:bg-indigo-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {loadingDeep ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <BookOpenCheck className="w-3.5 h-3.5" />
                  )}
                  <span>{loadingDeep ? 'Analyzing…' : 'Pāṇini Check'}</span>
                </button>
              </div>

              {deepError && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                  {deepError}
                </p>
              )}

              {/* Summary Verdict */}
              <p className="text-sm leading-relaxed text-zinc-700">{activeAnalysis.summary}</p>

              {/* Suggestions & One-click Replacement */}
              {selectedToken.suggestions.length > 0 && selectedToken.status !== 'correct' && (
                <div className="space-y-2.5 pt-2 border-t border-zinc-100">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-zinc-900">Ranked Corrections</h4>
                    <span className="text-[11px] text-zinc-500">Phonological distance</span>
                  </div>
                  <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-md">
                    {selectedToken.suggestions.map((sug) => (
                      <div
                        key={sug.word}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-zinc-50 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2">
                            <span className="devanagari text-base font-medium text-zinc-900">
                              {sug.displayDevanagari}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-500">
                              {sug.displayIAST}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500 truncate">
                            {sug.meaning} · {sug.rule}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onReplaceToken(selectedToken, sug.word)}
                            className="px-2.5 py-1.5 text-xs font-medium text-indigo-900 bg-indigo-50 rounded hover:bg-indigo-100 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => onReplaceAll(selectedToken.raw, sug.word)}
                            className="px-2 py-1.5 text-xs text-zinc-600 rounded hover:bg-zinc-100 hover:text-zinc-900 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            All
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions for unlisted or flagged forms */}
              {selectedToken.status !== 'correct' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAddWordToDictionary(selectedToken.clean)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 border border-zinc-200 rounded-md hover:bg-zinc-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <BookPlus className="w-3.5 h-3.5" />
                    <span>Add to Dictionary</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onIgnoreWord(selectedToken.clean)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-600 border border-zinc-200 rounded-md hover:bg-zinc-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Ignore Word</span>
                  </button>
                </div>
              )}

              {/* Applicable Aṣṭādhyāyī Sūtras */}
              <div className="space-y-2.5 pt-3 border-t border-zinc-100">
                <h4 className="text-xs font-semibold text-zinc-900">Applicable Aṣṭādhyāyī Sūtras</h4>
                <div className="space-y-3">
                  {activeAnalysis.sutras.map((sutra, index) => (
                    <div key={`${sutra.number}-${index}`} className="space-y-0.5">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-mono text-xs font-medium text-indigo-900 tabular-nums">
                          {sutra.number}
                        </span>
                        <span className="devanagari text-sm font-medium text-zinc-900">
                          {sutra.text}
                        </span>
                        <span className="text-xs italic text-zinc-500">{sutra.iast}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-600">{sutra.application}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Prakriyā Derivation Steps */}
              {activeAnalysis.derivation.length > 0 && (
                <div className="space-y-2.5 pt-3 border-t border-zinc-100">
                  <h4 className="text-xs font-semibold text-zinc-900">Prakriyā (Derivation Steps)</h4>
                  <ol className="space-y-2">
                    {activeAnalysis.derivation.map((step, i) => (
                      <li
                        key={`${step.sutra}-${i}`}
                        className="flex items-start justify-between gap-3 text-xs border-b border-zinc-100 pb-2 last:border-b-0 last:pb-0"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <span className="devanagari font-medium text-zinc-900 text-[13px]">
                            {step.stage}
                          </span>
                          <p className="text-zinc-600">{step.explanation}</p>
                        </div>
                        <span className="font-mono text-[11px] text-zinc-500 tabular-nums shrink-0 pt-0.5">
                          {step.sutra}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Commentary Note */}
              {activeAnalysis.commentaryNote && (
                <p className="text-xs leading-relaxed text-zinc-500 pt-3 border-t border-zinc-100">
                  {activeAnalysis.commentaryNote}
                </p>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
