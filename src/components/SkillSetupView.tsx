import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface SkillSetupViewProps {
  deepSeekConfigured: boolean;
  deepSeekModel: string;
  onTryPrompt: (text: string) => void;
}

const COMMAND_BLOCKS = [
  {
    id: 'install-opencode',
    label: '1. Install or verify OpenCode',
    code: 'opencode --version\nbrew install anomalyco/tap/opencode-v2',
  },
  {
    id: 'install-skill',
    label: '2. Install the sanskrit-coders grammar skill',
    code: 'mkdir -p ~/.config/opencode/skills/grammar\ncurl -L https://raw.githubusercontent.com/sanskrit-coders/doc_curation/master/doc_curation/llm/configurer/data/opencode/skills/grammar/SKILL.md -o ~/.config/opencode/skills/grammar/SKILL.md\ncat ~/.config/opencode/skills/grammar/SKILL.md',
  },
  {
    id: 'run-opencode',
    label: '3. Connect DeepSeek in OpenCode and invoke @grammar',
    code: 'opencode\n/connect\n@grammar Explain the derivation of रामः according to Pāṇini.',
  },
];

const CORPUS_RESOURCES = [
  {
    resource: 'Aṣṭādhyāyī commentary dataset',
    purpose: 'Sūtras and commentaries such as Kāśikā, Nyāsa, and Padamañjarī',
    expectedPath: '~/gitland/sanskrit/raw_etexts/vyAkaraNam/',
  },
  {
    resource: 'Pāṇinīya notes',
    purpose: 'Sandhi, samāsa, kāraka, and derivational procedures',
    expectedPath: '~/gitland/vishvAsa/sanskrit/content/vyAkaraNam/',
  },
  {
    resource: "Whitney's Sanskrit Grammar",
    purpose: 'General grammatical rules and exceptions',
    expectedPath: 'Local reference corpus',
  },
  {
    resource: 'A Sanskrit Primer (Deshpande)',
    purpose: 'Learner-oriented explanations',
    expectedPath: 'Local reference corpus',
  },
  {
    resource: 'Vidyut / Airaavata',
    purpose: 'Computational derivation of Sanskrit forms',
    expectedPath: '~/gitland/sanskrit-coders/airaavata/',
  },
  {
    resource: 'Vedic accent dictionaries',
    purpose: 'Svara identification and verification',
    expectedPath: 'Local reference corpus',
  },
];

const QUICK_PROMPTS = [
  { label: 'रामः (subanta derivation)', text: 'रामः' },
  { label: 'भवति (tiṅanta derivation)', text: 'भवति' },
  { label: 'संस्कृतम् (suṭ augment)', text: 'संस्कृतम संस्कृतम्' },
  { label: 'पाणिनिः (ṇatva check)', text: 'पानिनिः पाणिनिः' },
];

export function SkillSetupView({
  deepSeekConfigured,
  deepSeekModel,
  onTryPrompt,
}: SkillSetupViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleCopy(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-zinc-200 pb-6 max-w-3xl space-y-2">
        <h1 className="serif-heading text-3xl font-semibold tracking-tight text-zinc-900">
          DeepSeek & OpenCode Grammar Skill Setup
        </h1>
        <p className="text-sm leading-relaxed text-zinc-600">
          This web interface uses a server-side proxy for DeepSeek alongside its built-in Aṣṭādhyāyī rule engine.
          Your local OpenCode console and personal accounts cannot be accessed directly by the browser, so both the
          server configuration and local macOS setup steps are documented below.
        </p>
      </div>

      {/* Server Integration Status */}
      <section className="bg-white border border-zinc-200 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-900">Web App DeepSeek Server Proxy</h2>
          <span
            className={`text-xs font-medium ${
              deepSeekConfigured ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {deepSeekConfigured
              ? `Configured (${deepSeekModel})`
              : 'Not configured · Built-in rules active'}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-zinc-600">
          To enable live DeepSeek Pāṇinian responses on the <strong>Pāṇini Check</strong> button without exposing keys
          in browser code, configure these variables in your server environment secrets:
        </p>
        <pre className="p-3 bg-zinc-50 border border-zinc-200 rounded-md font-mono text-xs text-zinc-800 overflow-x-auto">
{`DEEPSEEK_API_KEY=<your-deepseek-or-openrouter-key>
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
DEEPSEEK_MODEL=deepseek-chat`}
        </pre>
      </section>

      {/* Local OpenCode Setup Commands */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-zinc-900">Local macOS OpenCode Setup</h2>
        <div className="grid grid-cols-1 gap-4">
          {COMMAND_BLOCKS.map((block) => (
            <div key={block.id} className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-100">
                <span className="text-xs font-medium text-zinc-800">{block.label}</span>
                <button
                  type="button"
                  onClick={() => void handleCopy(block.id, block.code)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 cursor-pointer"
                >
                  {copiedId === block.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 font-mono text-xs text-zinc-800 bg-zinc-50 overflow-x-auto leading-relaxed">
                {block.code}
              </pre>
            </div>
          ))}
        </div>
      </section>

      {/* Reference Corpus Table */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-zinc-900">Sanskrit Knowledge Resources</h2>
        <div className="bg-white border border-zinc-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs font-medium text-zinc-500">
                <th className="py-3 px-4">Resource</th>
                <th className="py-3 px-4">Purpose</th>
                <th className="py-3 px-4">Expected Local Path</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {CORPUS_RESOURCES.map((row) => (
                <tr key={row.resource}>
                  <td className="py-3 px-4 font-medium text-zinc-900 whitespace-nowrap">
                    {row.resource}
                  </td>
                  <td className="py-3 px-4 text-zinc-600">{row.purpose}</td>
                  <td className="py-3 px-4 font-mono text-xs text-zinc-500 whitespace-nowrap">
                    {row.expectedPath}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Quick Test Forms */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-zinc-900">Test Classic Derivations in Checker</h2>
        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onTryPrompt(item.text)}
              className="px-3.5 py-2 text-xs font-medium text-indigo-900 bg-indigo-50 border border-indigo-100 rounded-md hover:bg-indigo-100 transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
