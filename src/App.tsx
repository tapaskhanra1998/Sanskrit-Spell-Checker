import { useEffect, useMemo, useState } from 'react';
import { CheckerView } from './components/CheckerView';
import { DictionaryView } from './components/DictionaryView';
import { RulesView } from './components/RulesView';
import { SkillSetupView } from './components/SkillSetupView';
import {
  SAMPLE_PASSAGES,
  type LexiconCategory,
  type LexiconEntry,
} from './sanskrit/lexicon';
import type { PaniniAnalysisResult } from './sanskrit/paniniRules';
import {
  checkSanskritText,
  replaceAllOccurrences,
  replaceTokenInText,
  type SpellToken,
} from './sanskrit/spellChecker';
import { devanagariToIAST, iastToDevanagari, isDevanagariWord } from './sanskrit/transliterate';

type ActiveTab = 'checker' | 'rules' | 'dictionary' | 'skill';

const STORAGE_CUSTOM_KEY = 'sanskrit_spell_custom_words_v1';
const STORAGE_IGNORED_KEY = 'sanskrit_spell_ignored_words_v1';

function loadCustomWords(): LexiconEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadIgnoredWords(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_IGNORED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('checker');
  const [text, setText] = useState(SAMPLE_PASSAGES[0].text);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [customWords, setCustomWords] = useState<LexiconEntry[]>(loadCustomWords);
  const [ignoredList, setIgnoredList] = useState<string[]>(loadIgnoredWords);
  const [analysisCache, setAnalysisCache] = useState<Record<string, PaniniAnalysisResult>>({});
  const [deepSeekStatus, setDeepSeekStatus] = useState<{
    configured: boolean;
    model: string;
  }>({ configured: false, model: 'deepseek-chat' });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify(customWords));
    } catch {
      // Ignore storage quota errors
    }
  }, [customWords]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_IGNORED_KEY, JSON.stringify(ignoredList));
    } catch {
      // Ignore storage quota errors
    }
  }, [ignoredList]);

  useEffect(() => {
    let active = true;
    fetch('/api/panini-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setDeepSeekStatus({
          configured: Boolean(data.configured),
          model:
            typeof data.provider === 'string' && typeof data.model === 'string'
              ? `${data.provider} · ${data.model}`
              : typeof data.model === 'string'
                ? data.model
                : 'deepseek-chat',
        });
      })
      .catch(() => {
        // Offline or static preview: remain on built-in Aṣṭādhyāyī rules
      });
    return () => {
      active = false;
    };
  }, []);

  const ignoredSet = useMemo(() => new Set(ignoredList), [ignoredList]);

  const checkResult = useMemo(
    () => checkSanskritText(text, customWords, ignoredSet),
    [text, customWords, ignoredSet]
  );

  function handleAddCustomWord(
    word: string,
    category: LexiconCategory = 'Noun',
    meaning = 'User-added form'
  ) {
    const clean = word.normalize('NFC').trim();
    if (!clean) return;
    const isDeva = isDevanagariWord(clean);
    const devanagari = isDeva ? clean : iastToDevanagari(clean);
    const iast = isDeva ? devanagariToIAST(clean) : clean.toLowerCase();

    setCustomWords((prev) => {
      if (prev.some((e) => e.devanagari === devanagari)) return prev;
      return [{ devanagari, iast, category, meaning, isCustom: true }, ...prev];
    });
  }

  function handleRemoveCustomWord(devanagari: string) {
    setCustomWords((prev) => prev.filter((e) => e.devanagari !== devanagari));
  }

  function handleIgnoreWord(word: string) {
    setIgnoredList((prev) => (prev.includes(word) ? prev : [...prev, word]));
    setSelectedTokenId(null);
  }

  function handleReplaceToken(token: SpellToken, replacement: string) {
    setText((prev) => replaceTokenInText(prev, token, replacement));
    setSelectedTokenId(null);
  }

  function handleReplaceAll(targetRaw: string, replacement: string) {
    setText((prev) => replaceAllOccurrences(prev, targetRaw, replacement));
    setSelectedTokenId(null);
  }

  function handleSaveAnalysis(key: string, analysis: PaniniAnalysisResult) {
    setAnalysisCache((prev) => ({ ...prev, [key]: analysis }));
  }

  function handleLoadInChecker(sampleText: string) {
    setText(sampleText);
    setSelectedTokenId(null);
    setActiveTab('checker');
  }

  function handleCheckFirstFlagged() {
    setActiveTab('checker');
    const firstFlagged = checkResult.tokens.find(
      (t) => t.isWord && (t.status === 'error' || t.status === 'variant')
    );
    setSelectedTokenId(firstFlagged?.id ?? null);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-zinc-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('checker')}
            className="serif-heading text-lg font-semibold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sanskrit Spell Checker
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {(
              [
                ['checker', 'Checker'],
                ['rules', 'Sūtra Rules'],
                ['dictionary', 'Dictionary'],
                ['skill', 'Grammar Skill'],
              ] as Array<[ActiveTab, string]>
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  activeTab === tab
                    ? 'border-indigo-900 text-zinc-900'
                    : 'border-transparent text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary action */}
          <button
            type="button"
            onClick={handleCheckFirstFlagged}
            className="px-4 py-2 text-xs font-medium text-white bg-indigo-900 rounded-md hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Check Text
          </button>
        </div>

        {/* Mobile navigation row */}
        <div className="md:hidden border-t border-zinc-100 px-5 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium">
          {(
            [
              ['checker', 'Checker'],
              ['rules', 'Sūtra Rules'],
              ['dictionary', 'Dictionary'],
              ['skill', 'Grammar Skill'],
            ] as Array<[ActiveTab, string]>
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`whitespace-nowrap shrink-0 py-1 cursor-pointer ${
                activeTab === tab ? 'text-indigo-900 font-semibold' : 'text-zinc-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 py-8">
        {activeTab === 'checker' && (
          <CheckerView
            text={text}
            onChangeText={setText}
            result={checkResult}
            selectedTokenId={selectedTokenId}
            onSelectToken={setSelectedTokenId}
            onReplaceToken={handleReplaceToken}
            onReplaceAll={handleReplaceAll}
            onAddWordToDictionary={(word) => handleAddCustomWord(word)}
            onIgnoreWord={handleIgnoreWord}
            deepSeekConfigured={deepSeekStatus.configured}
            deepSeekModel={deepSeekStatus.model}
            analysisCache={analysisCache}
            onSaveAnalysis={handleSaveAnalysis}
            onOpenSkillSetup={() => setActiveTab('skill')}
          />
        )}

        {activeTab === 'rules' && <RulesView onTestExample={handleLoadInChecker} />}

        {activeTab === 'dictionary' && (
          <DictionaryView
            customWords={customWords}
            onAddCustomWord={handleAddCustomWord}
            onRemoveCustomWord={handleRemoveCustomWord}
            onVerifyWord={handleLoadInChecker}
          />
        )}

        {activeTab === 'skill' && (
          <SkillSetupView
            deepSeekConfigured={deepSeekStatus.configured}
            deepSeekModel={deepSeekStatus.model}
            onTryPrompt={handleLoadInChecker}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-zinc-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
          <span>Classical Sanskrit Spell Checker · Aṣṭādhyāyī orthographic rules</span>
          <span>Supports Devanagari, IAST, and Harvard-Kyoto shorthand</span>
        </div>
      </footer>
    </div>
  );
}
