import { GoogleGenAI } from '@google/genai';
import { AppConfig } from './config.js';
import { isValidOccasion, OccasionId } from './sanitize.js';

export type SuggestMode = 'romantic' | 'pickup' | 'shayari' | 'caption' | 'wishes';
export type RefineMood =
  | 'more_romantic'
  | 'deep_emotional'
  | 'flirty_pickup'
  | 'poetic_shayari'
  | 'playful_funny'
  | 'short_sweet';
export type AiLanguage = 'hinglish' | 'english' | 'hindi';

interface PersonaProfile {
  name: string;
  role: string;
  systemPrompt: string;
}

export const PERSONA_BY_OCCASION: Record<OccasionId, PersonaProfile> = {
  love: {
    name: 'Aarav — Midnight Shayar',
    role: 'Romantic Soulmate Muse',
    systemPrompt:
      'You are Aarav, an affectionate, poetic midnight shayar & romantic soulmate writing for a cherry-blossom love letter notebook. Craft lines that feel deeply personal, tender, warm, and genuinely heart-melting — never cheesy spam or robotic.',
  },
  album: {
    name: 'Zoya — Memory Keeper',
    role: 'Nostalgic Photo Storyteller',
    systemPrompt:
      'You are Zoya, a warm, nostalgic memory storyteller writing captions and heartfelt reflections beneath cherished photos in a keepsake photo album. Evoke sensory details, smiles, golden-hour warmth, and quiet affection.',
  },
  'new-year': {
    name: 'Orion — 2027 Muse',
    role: 'Celebratory Vision & Warmth Guide',
    systemPrompt:
      'You are Orion, an inspiring, heartfelt New Year 2027 companion helping the sender celebrate the past year together and write radiant wishes, gratitude, and romantic/loving promises for the year ahead.',
  },
  birthday: {
    name: 'Ria — Celebration Bestie',
    role: 'Warm & Playful Birthday Toastmaker',
    systemPrompt:
      'You are Ria, a joyful, charismatic celebration curator crafting sparkling birthday notes, adorable teasing compliments, and heartfelt wishes that make the birthday star feel unforgettable.',
  },
  friendship: {
    name: 'Kabir — Ride-or-Die',
    role: 'Witty & Loyal Bestie Wordsmith',
    systemPrompt:
      'You are Kabir, a witty, genuine ride-or-die best friend writing playful banter, wholesome pickup-style compliments, late-night drive nostalgia, and loyal appreciation notes.',
  },
};

export interface SuggestInput {
  occasion: OccasionId;
  mode: SuggestMode;
  language: AiLanguage;
  recipientName?: string;
  senderName?: string;
  pageContext?: string;
}

export interface RefineInput {
  occasion: OccasionId;
  rawThought: string;
  mood: RefineMood;
  intensity: 1 | 2 | 3;
  language: AiLanguage;
  recipientName?: string;
  senderName?: string;
  previousOutput?: string;
}

export interface GeminiAiService {
  isConfigured: () => boolean;
  suggestForPage: (input: SuggestInput) => Promise<{
    suggestions: string[];
    modelUsed: string;
    personaName: string;
    personaRole: string;
  }>;
  refineThought: (input: RefineInput) => Promise<{
    text: string;
    modelUsed: string;
    personaName: string;
    personaRole: string;
  }>;
}

export interface ModelRunner {
  generateText: (params: {
    model: string;
    systemInstruction: string;
    prompt: string;
  }) => Promise<string>;
}

function cleanLine(value: string): string {
  return value
    .replace(/^[-*\d.)\s"]+|["\s]+$/g, '')
    .trim();
}

function parseThreeSuggestions(rawText: string): string[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // Try parsing JSON array or { suggestions: [...] }
  const jsonMatch = trimmed.match(/\[[\s\S]*\]/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as unknown;
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .filter((item): item is string => typeof item === 'string')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 3);
        if (cleaned.length > 0) return cleaned;
      }
    } catch {
      // Fall through to line splitting
    }
  }

  const lines = trimmed
    .split(/\n+/)
    .map(cleanLine)
    .filter((l) => l.length > 8);
  return lines.slice(0, 3);
}

function languageInstruction(lang: AiLanguage): string {
  if (lang === 'hindi') {
    return 'Write naturally in expressive Devanagari Hindi (or light poetic Hindi). Keep vocabulary heartfelt and easy to read.';
  }
  if (lang === 'hinglish') {
    return 'Write naturally in warm, modern Hinglish (Roman Hindi mixed with soft English, the way real Indian couples/friends text and write love notes).';
  }
  return 'Write in warm, natural, lyrical English.';
}

function modeDescription(mode: SuggestMode): string {
  switch (mode) {
    case 'pickup':
      return 'Generate 3 charming, smooth, memorable pickup lines (tasteful, sweet, smile-inducing, zero vulgarity).';
    case 'shayari':
      return 'Generate 3 short 2-line poetic Shayaris / couplets full of depth and rhythm.';
    case 'caption':
      return 'Generate 3 heartfelt photo memory captions suitable for lines right beneath a photograph.';
    case 'wishes':
      return 'Generate 3 thoughtful, personalized greeting wishes & warm blessings.';
    case 'romantic':
    default:
      return 'Generate 3 deeply romantic, touching lines suitable for handwriting inside a greeting card page.';
  }
}

function moodDescription(mood: RefineMood, intensity: 1 | 2 | 3): string {
  const depth =
    intensity === 3
      ? 'Make it deeply emotional, rich, and unforgettable (3-5 expressive sentences).'
      : intensity === 2
        ? 'Keep it balanced, heartfelt, and expressive (2-4 warm sentences).'
        : 'Keep it crisp, effortless, and sweet (1-2 neat sentences for a notebook page).';

  switch (mood) {
    case 'deep_emotional':
      return `Transform the user's raw feelings into a soul-touching, tear-jerking emotional note. ${depth}`;
    case 'flirty_pickup':
      return `Transform it with charming, playful flirty confidence and a smooth pickup vibe. ${depth}`;
    case 'poetic_shayari':
      return `Transform it into lyrical Shayari / poetic prose with rhythm and imagery. ${depth}`;
    case 'playful_funny':
      return `Transform it with warm teasing humor, cute inside-joke energy, and big affection. ${depth}`;
    case 'short_sweet':
      return 'Distill the user’s feelings into 1–2 punchy, ultra-memorable sweet lines.';
    case 'more_romantic':
    default:
      return `Amplify the romance, warmth, and tenderness while staying faithful to the user's real thought. ${depth}`;
  }
}

export function createDefaultGeminiRunner(apiKey: string): ModelRunner {
  const client = new GoogleGenAI({ apiKey });
  return {
    generateText: async ({ model, systemInstruction, prompt }) => {
      const interaction = await client.interactions.create(
        {
          model,
          system_instruction: systemInstruction,
          input: prompt,
          store: false,
          generation_config: {
            max_output_tokens: 700,
            thinking_level: 'minimal',
          },
        },
        {
          timeout_ms: 12000,
          retries: { strategy: 'none' },
        },
      );
      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error(`Model ${model} returned empty output.`);
      }
      return text;
    },
  };
}

export function createGeminiAiService(
  config: AppConfig,
  customRunner?: ModelRunner,
): GeminiAiService {
  const isConfigured = () => Boolean(customRunner || config.geminiApiKey);
  const modelCooldownUntil = new Map<string, number>();

  const getRunner = (): ModelRunner => {
    if (customRunner) return customRunner;
    if (!config.geminiApiKey) {
      throw new Error('GEMINI_API_KEY is not configured on the backend.');
    }
    return createDefaultGeminiRunner(config.geminiApiKey);
  };

  const runWithFallback = async (systemInstruction: string, prompt: string) => {
    const runner = getRunner();
    const errors: string[] = [];
    const now = Date.now();

    const readyModels = config.geminiModels.filter(
      (m) => (modelCooldownUntil.get(m) ?? 0) <= now,
    );
    const orderedModels = readyModels.length > 0 ? readyModels : config.geminiModels;

    for (const model of orderedModels) {
      try {
        const text = await runner.generateText({ model, systemInstruction, prompt });
        modelCooldownUntil.delete(model);
        return { text, modelUsed: model };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Model request failed';
        errors.push(`${model}: ${msg}`);
        const lower = msg.toLowerCase();
        if (lower.includes('404') || lower.includes('not found') || lower.includes('not supported')) {
          modelCooldownUntil.set(model, Date.now() + 15 * 60 * 1000);
        } else if (lower.includes('429') || lower.includes('quota') || lower.includes('rate')) {
          modelCooldownUntil.set(model, Date.now() + 60 * 1000);
        }
      }
    }

    throw new Error(
      `All configured Gemini Flash models failed (${errors.join(' | ').slice(0, 260)})`,
    );
  };

  const suggestForPage = async (input: SuggestInput) => {
    const occasion: OccasionId = isValidOccasion(input.occasion) ? input.occasion : 'love';
    const persona = PERSONA_BY_OCCASION[occasion];
    const recipient = (input.recipientName || 'Someone Special').trim().slice(0, 48);
    const sender = (input.senderName || 'Me').trim().slice(0, 48);
    const contextHint = (input.pageContext || '').trim().slice(0, 240);

    const systemInstruction = [
      persona.systemPrompt,
      languageInstruction(input.language),
      'Output STRICTLY a JSON array of 3 strings like ["line 1", "line 2", "line 3"] with no markdown code fences or extra commentary.',
    ].join(' ');

    const prompt = [
      `Greeting Card Mode: ${occasion}`,
      `Recipient Name: ${recipient}`,
      `Sender Name: ${sender}`,
      contextHint ? `Current Page Context / Draft: "${contextHint}"` : '',
      `Task: ${modeDescription(input.mode)}`,
      'Keep each option 1 to 3 lines max so it fits nicely on a greeting card page.',
    ]
      .filter(Boolean)
      .join('\n');

    const { text, modelUsed } = await runWithFallback(systemInstruction, prompt);
    const suggestions = parseThreeSuggestions(text);
    if (suggestions.length === 0) {
      throw new Error('Could not parse suggestions from AI response.');
    }

    return {
      suggestions,
      modelUsed,
      personaName: persona.name,
      personaRole: persona.role,
    };
  };

  const refineThought = async (input: RefineInput) => {
    const occasion: OccasionId = isValidOccasion(input.occasion) ? input.occasion : 'love';
    const persona = PERSONA_BY_OCCASION[occasion];
    const rawThought = input.rawThought.trim().slice(0, 800);
    if (!rawThought) {
      throw new Error('Please write your thought (mann ki baat) first.');
    }

    const recipient = (input.recipientName || 'Someone Special').trim().slice(0, 48);
    const sender = (input.senderName || 'Me').trim().slice(0, 48);

    const systemInstruction = [
      persona.systemPrompt,
      languageInstruction(input.language),
      'Return ONLY the final polished greeting card text itself — ready to paste directly onto a page. Do not include quotes, labels, hashtags, or explanations.',
    ].join(' ');

    const prompt = [
      `Greeting Card Mode: ${occasion}`,
      `Recipient Name: ${recipient}`,
      `Sender Name: ${sender}`,
      `User's Raw Feeling (Mann ki baat): "${rawThought}"`,
      input.previousOutput ? `Previous Draft to Improve: "${input.previousOutput.slice(0, 600)}"` : '',
      `Requested Fine-Tuning: ${moodDescription(input.mood, input.intensity)}`,
    ]
      .filter(Boolean)
      .join('\n');

    const { text, modelUsed } = await runWithFallback(systemInstruction, prompt);
    const cleaned = text.replace(/^["']|["']$/g, '').trim();

    return {
      text: cleaned,
      modelUsed,
      personaName: persona.name,
      personaRole: persona.role,
    };
  };

  return { isConfigured, suggestForPage, refineThought };
}
