import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { ASTADHYAYI_SUTRAS, type SutraReference } from '../sanskrit/paniniRules';

interface RulesViewProps {
  onTestExample: (example: string) => void;
}

const CATEGORIES: Array<'All' | SutraReference['category']> = [
  'All',
  'Sandhi',
  'Subanta',
  'Tiṅanta',
  'Ṇatva & Orthography',
  'Anusvāra & Visarga',
  'Saṃjñā & Paribhāṣā',
];

export function RulesView({ onTestExample }: RulesViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | SutraReference['category']>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ASTADHYAYI_SUTRAS.filter((s) => {
      if (category !== 'All' && s.category !== category) return false;
      if (!q) return true;
      return (
        s.number.includes(q) ||
        s.devanagari.includes(q) ||
        s.iast.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.exampleWrong.includes(q) ||
        s.exampleRight.includes(q)
      );
    });
  }, [query, category]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-zinc-200 pb-6">
        <div className="max-w-2xl space-y-1.5">
          <h1 className="serif-heading text-3xl font-semibold tracking-tight text-zinc-900">
            Aṣṭādhyāyī Sūtra Rules
          </h1>
          <p className="text-sm text-zinc-600">
            Core Pāṇinian rules powering orthographic checks, sandhi evaluation, and prakriyā derivations.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by sūtra number or term…"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-200 rounded-md text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-900"
          />
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
                ? 'bg-zinc-900 text-white'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:border-zinc-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="bg-white border border-zinc-200 rounded-lg divide-y divide-zinc-200">
        {filtered.length === 0 ? (
          <p className="p-8 text-sm text-zinc-500 text-center">
            No sūtras match your current filter.
          </p>
        ) : (
          filtered.map((sutra) => (
            <div
              key={sutra.number}
              className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start hover:bg-zinc-50/70 transition-colors"
            >
              <div className="lg:col-span-4 space-y-1">
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <span className="font-mono font-medium text-indigo-900 tabular-nums">
                    {sutra.number}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{sutra.category}</span>
                </div>
                <p className="devanagari text-lg font-semibold text-zinc-900">
                  {sutra.devanagari}
                </p>
                <p className="text-xs italic text-zinc-500">{sutra.iast}</p>
              </div>

              <div className="lg:col-span-5 space-y-1.5">
                <p className="text-sm text-zinc-800 leading-relaxed">{sutra.summary}</p>
                <p className="text-xs text-zinc-500 leading-relaxed">{sutra.commentaryNote}</p>
              </div>

              <div className="lg:col-span-3 flex flex-col lg:items-end justify-between gap-3">
                <div className="text-sm devanagari">
                  <span className="spell-error text-zinc-700">{sutra.exampleWrong}</span>
                  <span className="mx-2 text-zinc-400">→</span>
                  <span className="font-medium text-emerald-800">{sutra.exampleRight}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onTestExample(`${sutra.exampleWrong} ${sutra.exampleRight}`)}
                  className="px-3 py-1.5 text-xs font-medium text-indigo-900 bg-indigo-50 rounded-md hover:bg-indigo-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Test in Checker
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
