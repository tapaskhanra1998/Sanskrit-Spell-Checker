import { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { BASE_LEXICON, type LexiconCategory, type LexiconEntry } from '../sanskrit/lexicon';

interface DictionaryViewProps {
  customWords: LexiconEntry[];
  onAddCustomWord: (word: string, category: LexiconCategory, meaning: string) => void;
  onRemoveCustomWord: (word: string) => void;
  onVerifyWord: (word: string) => void;
}

const CATEGORIES: Array<'All' | LexiconCategory> = [
  'All',
  'Noun',
  'Verb',
  'Grammar',
  'Pronoun',
  'Indeclinable',
  'Numeral',
  'Name',
];

export function DictionaryView({
  customWords,
  onAddCustomWord,
  onRemoveCustomWord,
  onVerifyWord,
}: DictionaryViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | LexiconCategory>('All');
  const [newWord, setNewWord] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newCategory, setNewCategory] = useState<LexiconCategory>('Noun');

  const combined = useMemo(
    () => [...customWords, ...BASE_LEXICON],
    [customWords]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return combined.filter((entry) => {
      if (category !== 'All' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.devanagari.includes(q) ||
        entry.iast.toLowerCase().includes(q) ||
        entry.meaning.toLowerCase().includes(q)
      );
    });
  }, [combined, query, category]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newWord.trim()) return;
    onAddCustomWord(newWord.trim(), newCategory, newMeaning.trim() || 'User-added form');
    setNewWord('');
    setNewMeaning('');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-zinc-200 pb-6">
        <div className="space-y-1.5">
          <h1 className="serif-heading text-3xl font-semibold tracking-tight text-zinc-900">
            Lexicon & Custom Dictionary
          </h1>
          <p className="text-sm text-zinc-600 tabular-nums">
            {BASE_LEXICON.length} Classical Sanskrit entries · {customWords.length} custom terms saved in browser storage.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Devanagari, IAST, or meaning…"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-200 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-900"
          />
        </div>
      </div>

      {/* Add Custom Word Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-zinc-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-3 space-y-1">
          <label className="text-xs font-medium text-zinc-700" htmlFor="custom-word-input">
            Word (Devanagari or IAST)
          </label>
          <input
            id="custom-word-input"
            type="text"
            value={newWord}
            onChange={(e) => setNewWord(e.target.value)}
            placeholder="शब्दबोधः"
            className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-900"
          />
        </div>
        <div className="md:col-span-3 space-y-1">
          <label className="text-xs font-medium text-zinc-700" htmlFor="custom-cat-select">
            Category
          </label>
          <select
            id="custom-cat-select"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as LexiconCategory)}
            className="w-full px-3 py-2 text-sm bg-white border border-zinc-200 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-900"
          >
            {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-4 space-y-1">
          <label className="text-xs font-medium text-zinc-700" htmlFor="custom-meaning-input">
            Gloss / Note
          </label>
          <input
            id="custom-meaning-input"
            type="text"
            value={newMeaning}
            onChange={(e) => setNewMeaning(e.target.value)}
            placeholder="Verbal cognition; sentence comprehension"
            className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-900"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-900 rounded-md hover:bg-indigo-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Word</span>
          </button>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
                ? 'bg-zinc-900 text-white'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white border border-zinc-200 rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 text-xs font-medium text-zinc-500">
              <th className="py-3 px-4">Devanagari</th>
              <th className="py-3 px-4">IAST</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Meaning</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-sm">
            {filtered.slice(0, 120).map((entry) => (
              <tr key={`${entry.devanagari}-${entry.isCustom ? 'c' : 'b'}`} className="hover:bg-zinc-50/70">
                <td className="py-2.5 px-4 devanagari text-base font-medium text-zinc-900 whitespace-nowrap">
                  {entry.devanagari}
                </td>
                <td className="py-2.5 px-4 font-mono text-xs text-zinc-600 whitespace-nowrap">
                  {entry.iast}
                </td>
                <td className="py-2.5 px-4 text-xs text-zinc-600 whitespace-nowrap">
                  {entry.category}
                  {entry.isCustom ? ' · Custom' : ''}
                </td>
                <td className="py-2.5 px-4 text-zinc-700">{entry.meaning}</td>
                <td className="py-2.5 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onVerifyWord(entry.devanagari)}
                      className="text-xs font-medium text-indigo-900 hover:underline cursor-pointer"
                    >
                      Inspect
                    </button>
                    {entry.isCustom && (
                      <button
                        type="button"
                        onClick={() => onRemoveCustomWord(entry.devanagari)}
                        className="text-zinc-400 hover:text-red-700 transition-colors cursor-pointer"
                        aria-label={`Delete ${entry.devanagari}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length > 120 && (
          <p className="px-4 py-3 text-xs text-zinc-500 border-t border-zinc-100 tabular-nums">
            Showing 120 of {filtered.length} entries. Refine your search to narrow results.
          </p>
        )}
      </div>
    </div>
  );
}
