import { Brief, Creator } from '../../types';
import { resolveAvailableAdapters } from './adapters';
import { generateBriefWithFallback } from './fallback';

export interface ProviderOptions {
  groqApiKey?: string;
  geminiApiKey?: string;
  provider?: 'groq' | 'gemini' | 'fallback' | 'auto';
  timeoutMs?: number;
}

export interface GenerateBriefInput extends ProviderOptions {
  prompt: string;
}

export interface GenerateBriefResult {
  success: boolean;
  provider: 'groq' | 'gemini' | 'deterministic-template-engine';
  brief: {
    title: string;
    contentType: string;
    style: string;
    aspectRatio: '16:9' | '9:16' | '1:1' | '4:5';
    commercialUse: 'Full Buyout' | 'Licensed';
    budget: string;
    deadline: string;
    tools: string[];
    description: string;
    deliverables: string[];
  };
}

/**
 * Generates plain text using configured LLM adapters, falling back explicitly
 * to a non-LLM deterministic response when live keys are unavailable or fail.
 */
export async function generateText(
  prompt: string,
  options: ProviderOptions = {}
): Promise<{ text: string; provider: 'groq' | 'gemini' | 'deterministic-template-engine' }> {
  const { timeoutMs = 10000 } = options;
  const adapters = resolveAvailableAdapters(options);

  for (const { adapter, apiKey } of adapters) {
    try {
      const res = await adapter.generateText(prompt, apiKey, timeoutMs);
      return { text: res.text, provider: adapter.id };
    } catch (err) {
      console.warn(`${adapter.id} generateText failed:`, err);
    }
  }

  return {
    text: 'Deterministic template synthesis fallback used because no live LLM key succeeded.',
    provider: 'deterministic-template-engine',
  };
}

/**
 * Generates structured JSON output via configured LLM adapters.
 */
export async function generateStructuredOutput<T>(
  schemaDescription: string,
  prompt: string,
  options: ProviderOptions = {}
): Promise<{ data: T; provider: 'groq' | 'gemini' | 'deterministic-template-engine' }> {
  const fullPrompt = `You must output ONLY valid, parseable JSON matching this schema:\n${schemaDescription}\n\nTask:\n${prompt}`;
  const { text, provider } = await generateText(fullPrompt, options);

  try {
    const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return { data: parsed as T, provider };
  } catch (err) {
    console.warn('Failed to parse AI output as JSON, returning fallback structure:', err);
    return {
      data: {} as T,
      provider: 'deterministic-template-engine',
    };
  }
}

/**
 * Generates a structured Instagram campaign brief via Groq, Gemini, or deterministic template fallback.
 */
export async function generateBriefRequirements(input: GenerateBriefInput): Promise<GenerateBriefResult> {
  const { prompt, timeoutMs = 10000 } = input;
  const adapters = resolveAvailableAdapters(input);

  for (const { adapter, apiKey } of adapters) {
    try {
      const brief = await adapter.generateJsonBrief(prompt, apiKey, timeoutMs);
      return {
        success: true,
        provider: adapter.id,
        brief,
      };
    } catch (err) {
      console.warn(`${adapter.id} brief generation failed, attempting next provider:`, err);
    }
  }

  const fallbackBrief = generateBriefWithFallback(prompt);
  return {
    success: true,
    provider: 'deterministic-template-engine',
    brief: fallbackBrief,
  };
}

export const generateStructuredBrief = generateBriefRequirements;

export async function generateMatchExplanation(
  brief: Brief,
  creator: Creator,
  scores: { finalScore: number; contentFit: number; styleAndFormat: number; skillsAndTools: number },
  options: ProviderOptions = {}
): Promise<{ explanation: string; provider: string }> {
  const prompt = `Explain why creator ${creator.name} (${creator.specialization}) scored ${scores.finalScore}% match for campaign "${brief.title}" (${brief.contentType}, ${brief.aspectRatio}). Ground your explanation in verified creator tools (${creator.tools.join(', ')}) and portfolio items. Keep to 2 concise sentences.`;
  const { text, provider } = await generateText(prompt, options);
  return { explanation: text, provider };
}

export async function generateShortlistProposal(
  brief: Brief,
  creators: Creator[],
  options: ProviderOptions = {}
): Promise<{ summary: string; recommendedIds: string[]; provider: string }> {
  const topNames = creators.slice(0, 3).map(c => `${c.id}: ${c.name} (${c.tools.join('/')})`).join('\n');
  const prompt = `Review these top matched candidates for campaign "${brief.title}":\n${topNames}\nProvide a 2-sentence executive summary explaining the shortlist selection.`;
  const { text, provider } = await generateText(prompt, options);
  return {
    summary: text,
    recommendedIds: creators.slice(0, 3).map(c => c.id),
    provider,
  };
}
