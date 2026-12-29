import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_DEEPSEEK_HOSTS = new Set([
  'api.deepseek.com',
  'openrouter.ai',
  'api.siliconflow.cn',
]);

function normalizeApiKey(raw: string | undefined): {
  key: string;
  hadFormattingIssue: boolean;
} {
  if (!raw) return { key: '', hadFormattingIssue: false };
  let cleaned = raw.trim();
  let hadFormattingIssue = cleaned !== raw;

  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
    hadFormattingIssue = true;
  }

  if (/^Bearer\s+/i.test(cleaned)) {
    cleaned = cleaned.replace(/^Bearer\s+/i, '').trim();
    hadFormattingIssue = true;
  }

  return { key: cleaned, hadFormattingIssue };
}

function resolveProviderConfig(): {
  configured: boolean;
  provider: 'DeepSeek' | 'OpenRouter' | 'SiliconFlow' | 'Unconfigured';
  endpoint: URL | null;
  apiKey: string;
  model: string;
  keyFormat: 'openrouter' | 'deepseek' | 'other' | 'missing';
  hadFormattingIssue: boolean;
  hasGeminiKey: boolean;
} {
  const deepSeekNorm = normalizeApiKey(process.env.DEEPSEEK_API_KEY);
  const openRouterNorm = normalizeApiKey(process.env.OPENROUTER_API_KEY);
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());

  const usingOpenRouterEnv = !deepSeekNorm.key && Boolean(openRouterNorm.key);
  const apiKey = usingOpenRouterEnv ? openRouterNorm.key : deepSeekNorm.key;
  const hadFormattingIssue = usingOpenRouterEnv
    ? openRouterNorm.hadFormattingIssue
    : deepSeekNorm.hadFormattingIssue;

  const keyFormat: 'openrouter' | 'deepseek' | 'other' | 'missing' = !apiKey
    ? 'missing'
    : apiKey.startsWith('sk-or-')
      ? 'openrouter'
      : apiKey.startsWith('sk-')
        ? 'deepseek'
        : 'other';

  const explicitBase = process.env.DEEPSEEK_BASE_URL?.trim();
  const isOpenRouter = usingOpenRouterEnv || keyFormat === 'openrouter' || Boolean(explicitBase?.includes('openrouter.ai'));

  const rawBase = explicitBase
    ? explicitBase
    : isOpenRouter
      ? 'https://openrouter.ai/api/v1'
      : 'https://api.deepseek.com/v1';

  let endpoint: URL | null = null;
  try {
    const parsed = new URL(rawBase);
    if (parsed.protocol === 'https:' && ALLOWED_DEEPSEEK_HOSTS.has(parsed.hostname)) {
      const basePath = parsed.pathname.replace(/\/+$/, '');
      parsed.pathname = `${basePath}/chat/completions`;
      parsed.search = '';
      parsed.hash = '';
      endpoint = parsed;
    }
  } catch {
    endpoint = null;
  }

  const defaultModel = isOpenRouter
    ? 'deepseek/deepseek-chat-v3-0324:free'
    : 'deepseek-chat';
  const model = (process.env.DEEPSEEK_MODEL?.trim() || defaultModel).slice(0, 100);

  const provider: 'DeepSeek' | 'OpenRouter' | 'SiliconFlow' | 'Unconfigured' = !apiKey
    ? 'Unconfigured'
    : endpoint?.hostname === 'openrouter.ai'
      ? 'OpenRouter'
      : endpoint?.hostname === 'api.siliconflow.cn'
        ? 'SiliconFlow'
        : 'DeepSeek';

  return {
    configured: Boolean(apiKey && endpoint),
    provider,
    endpoint,
    apiKey,
    model,
    keyFormat,
    hadFormattingIssue,
    hasGeminiKey,
  };
}

interface PaniniRequestBody {
  word?: unknown;
  context?: unknown;
  suggested?: unknown;
}

const PANINI_SYSTEM_PROMPT = `You are a rigorous Pāṇinian Sanskrit grammarian and spell-checker following the Aṣṭādhyāyī, Kāśikā, Nyāsa, Padamañjarī, Whitney's Sanskrit Grammar, and Deshpande's A Sanskrit Primer.
Given a Sanskrit word or short phrase (and optional surrounding sentence context), determine whether it is grammatically and orthographically correct, an acceptable sandhi variant, or incorrect.
Respond ONLY with valid JSON matching this exact schema (no markdown fences):
{
  "word": "string",
  "verdict": "correct" | "incorrect" | "variant" | "unknown",
  "correctedForm": "Devanagari string",
  "correctedIAST": "IAST string",
  "summary": "1-2 clear sentences explaining correctness or incorrectness",
  "sutras": [
    { "number": "e.g. 6.1.77", "text": "Devanagari sutra", "iast": "IAST sutra", "application": "concise application" }
  ],
  "derivation": [
    { "stage": "prakriya step", "sutra": "number", "explanation": "short note" }
  ],
  "commentaryNote": "brief note citing Kāśikā / Nyāsa / Padamañjarī / Whitney / Deshpande tradition where relevant"
}`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/panini-status', (_req, res) => {
    const cfg = resolveProviderConfig();
    res.json({
      configured: cfg.configured,
      provider: cfg.provider,
      model: cfg.model,
      keyFormat: cfg.keyFormat,
      hadFormattingIssue: cfg.hadFormattingIssue,
      hasGeminiKey: cfg.hasGeminiKey,
    });
  });

  app.post('/api/panini-check', async (req, res) => {
    const body = (req.body ?? {}) as PaniniRequestBody;
    const word = typeof body.word === 'string' ? body.word.trim().slice(0, 120) : '';
    const context = typeof body.context === 'string' ? body.context.trim().slice(0, 800) : '';
    const suggested = typeof body.suggested === 'string' ? body.suggested.trim().slice(0, 120) : '';

    if (!word) {
      res.status(400).json({ error: 'Please provide a Sanskrit word or expression to analyze.' });
      return;
    }

    const cfg = resolveProviderConfig();

    if (!cfg.configured || !cfg.endpoint) {
      res.json({
        configured: false,
        source: 'panini-local',
        message: 'DeepSeek API key is not configured on the server; using built-in Pāṇinian rule analyzer.',
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);

      const userPrompt = [
        `Target form: ${word}`,
        context ? `Sentence context: ${context}` : '',
        suggested ? `Lexicon candidate: ${suggested}` : '',
        'Verify correctness/incorrectness strictly using Pāṇinian sūtras.',
      ]
        .filter(Boolean)
        .join('\n');

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      };

      if (cfg.provider === 'OpenRouter') {
        headers['X-Title'] = 'Sanskrit Spell Checker';
      }

      const requestPayload: Record<string, unknown> = {
        model: cfg.model,
        temperature: 0.1,
        max_tokens: 900,
        messages: [
          { role: 'system', content: PANINI_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      };

      if (cfg.provider === 'DeepSeek') {
        requestPayload.response_format = { type: 'json_object' };
      }

      const upstream = await fetch(cfg.endpoint.toString(), {
        method: 'POST',
        signal: controller.signal,
        headers,
        body: JSON.stringify(requestPayload),
      });

      clearTimeout(timeout);

      if (!upstream.ok) {
        const statusCode = upstream.status;
        let providerDetail = '';
        try {
          const errJson = (await upstream.json()) as {
            error?: { message?: string } | string;
          };
          const msg =
            typeof errJson.error === 'string'
              ? errJson.error
              : errJson.error?.message ?? '';
          providerDetail = msg
            .replace(/sk-[A-Za-z0-9_-]+/g, '[redacted]')
            .replace(/Your api key:\s*\S+/gi, 'API key invalid')
            .replace(/\*{2,}[A-Za-z0-9_-]+/g, '[redacted]')
            .trim()
            .slice(0, 180);
        } catch {
          providerDetail = '';
        }

        let helpfulHint = `${cfg.provider} request failed with status ${statusCode}.`;
        if (statusCode === 401) {
          helpfulHint =
            cfg.keyFormat === 'other'
              ? `${cfg.provider} rejected the API key (401). Make sure DEEPSEEK_API_KEY in Settings > Secrets is a valid DeepSeek key (sk-...) or OpenRouter key (sk-or-...).`
              : `${cfg.provider} rejected the API key (401 Unauthorized). Check or regenerate the key in Settings > Secrets (and confirm no extra characters or expired key).`;
        } else if (statusCode === 402) {
          helpfulHint = `${cfg.provider} returned 402 (insufficient balance). For free DeepSeek access, use an OpenRouter key (sk-or-...) with model deepseek/deepseek-chat-v3-0324:free.`;
        } else if (statusCode === 404) {
          helpfulHint = `${cfg.provider} could not find model "${cfg.model}" (404). Update DEEPSEEK_MODEL in Settings > Secrets.`;
        } else if (statusCode === 429) {
          helpfulHint = `${cfg.provider} rate-limited this request (429). Please wait a moment and try again.`;
        }

        res.status(502).json({
          configured: true,
          provider: cfg.provider,
          statusCode,
          source: 'error',
          error: providerDetail ? `${helpfulHint} (${providerDetail})` : helpfulHint,
        });
        return;
      }

      const payload = (await upstream.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawContent = payload.choices?.[0]?.message?.content?.trim() ?? '';
      if (!rawContent) {
        res.status(502).json({
          configured: true,
          provider: cfg.provider,
          source: 'error',
          error: `Empty response received from ${cfg.provider}.`,
        });
        return;
      }

      // Extract JSON even if wrapped in markdown fences or thinking tags
      const stripped = rawContent
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/^```(?:json)?\s*|\s*```$/g, '')
        .trim();
      const firstBrace = stripped.indexOf('{');
      const lastBrace = stripped.lastIndexOf('}');
      const jsonCandidate =
        firstBrace !== -1 && lastBrace > firstBrace
          ? stripped.slice(firstBrace, lastBrace + 1)
          : stripped;
      const parsed = JSON.parse(jsonCandidate);

      res.json({
        configured: true,
        provider: cfg.provider,
        source: 'deepseek',
        modelLabel: cfg.model,
        analysis: {
          word: typeof parsed.word === 'string' ? parsed.word : word,
          verdict:
            parsed.verdict === 'correct' ||
            parsed.verdict === 'incorrect' ||
            parsed.verdict === 'variant' ||
            parsed.verdict === 'unknown'
              ? parsed.verdict
              : 'unknown',
          correctedForm: typeof parsed.correctedForm === 'string' ? parsed.correctedForm : word,
          correctedIAST: typeof parsed.correctedIAST === 'string' ? parsed.correctedIAST : '',
          summary: typeof parsed.summary === 'string' ? parsed.summary : '',
          sutras: Array.isArray(parsed.sutras) ? parsed.sutras.slice(0, 8) : [],
          derivation: Array.isArray(parsed.derivation) ? parsed.derivation.slice(0, 10) : [],
          commentaryNote: typeof parsed.commentaryNote === 'string' ? parsed.commentaryNote : '',
          source: 'deepseek',
          modelLabel: `${cfg.provider} · ${cfg.model}`,
        },
      });
    } catch {
      res.status(502).json({
        configured: true,
        provider: cfg.provider,
        source: 'error',
        error: `Unable to reach ${cfg.provider} or parse its response. Showing built-in Pāṇinian rule analysis.`,
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('Sanskrit Spell Checker server listening on http://0.0.0.0:3000');
  });
}

startServer();
