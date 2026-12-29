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

function resolveDeepSeekEndpoint(): URL | null {
  const rawBase = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1').trim();
  try {
    const parsed = new URL(rawBase);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_DEEPSEEK_HOSTS.has(parsed.hostname)) return null;
    const basePath = parsed.pathname.replace(/\/+$/, '');
    parsed.pathname = `${basePath}/chat/completions`;
    parsed.search = '';
    parsed.hash = '';
    return parsed;
  } catch {
    return null;
  }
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
    const endpoint = resolveDeepSeekEndpoint();
    const configured = Boolean(process.env.DEEPSEEK_API_KEY && endpoint);
    res.json({
      configured,
      provider: 'DeepSeek',
      model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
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

    const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
    const endpoint = resolveDeepSeekEndpoint();
    const model = (process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim().slice(0, 80);

    if (!apiKey || !endpoint) {
      res.json({
        configured: false,
        source: 'panini-local',
        message: 'DeepSeek API key is not configured on the server; using built-in Pāṇinian rule analyzer.',
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);

      const userPrompt = [
        `Target form: ${word}`,
        context ? `Sentence context: ${context}` : '',
        suggested ? `Lexicon candidate: ${suggested}` : '',
        'Verify correctness/incorrectness strictly using Pāṇinian sūtras.',
      ]
        .filter(Boolean)
        .join('\n');

      const upstream = await fetch(endpoint.toString(), {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 900,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: PANINI_SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
        }),
      });

      clearTimeout(timeout);

      if (!upstream.ok) {
        const statusCode = upstream.status;
        res.status(502).json({
          configured: true,
          source: 'error',
          error: `DeepSeek request failed with status ${statusCode}. Falling back to built-in Pāṇinian rules.`,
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
          source: 'error',
          error: 'Empty response received from DeepSeek.',
        });
        return;
      }

      const cleanedJson = rawContent.replace(/^```(?:json)?\s*|\s*```$/g, '');
      const parsed = JSON.parse(cleanedJson);

      res.json({
        configured: true,
        source: 'deepseek',
        modelLabel: model,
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
          modelLabel: model,
        },
      });
    } catch {
      res.status(502).json({
        configured: true,
        source: 'error',
        error: 'Unable to reach DeepSeek right now. Showing built-in Pāṇinian rule analysis.',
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
