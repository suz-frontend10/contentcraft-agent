export interface LlmToolDeclaration {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, any>;
  };
}

export interface LlmToolCall {
  id: string;
  name: string;
  args: Record<string, any>;
}

export interface LlmStepResult {
  toolCalls: LlmToolCall[];
  content: string;
  tokens: number;
}

export interface LlmTextResult {
  text: string;
  tokens?: number;
}

/**
 * Adapter interface isolating incompatible external LLM provider HTTP APIs
 * (OpenAI-compatible Groq chat completions vs Google Gemini Generative Language API).
 */
export interface LlmProviderAdapter {
  readonly id: 'groq' | 'gemini';
  readonly model: string;
  readonly providerLabel: string;
  readonly costPerTokenUsd: number;
  generateText(prompt: string, apiKey: string, timeoutMs?: number): Promise<LlmTextResult>;
  generateJsonBrief(prompt: string, apiKey: string, timeoutMs?: number): Promise<any>;
  runToolStep(
    input: {
      systemPrompt: string;
      messages: Array<Record<string, any>>;
      tools: LlmToolDeclaration[];
    },
    apiKey: string,
    timeoutMs?: number
  ): Promise<LlmStepResult>;
}

const BRIEF_SYSTEM_INSTRUCTION = `You are an Instagram Brand Partnerships & Creator Campaign Strategist.
Convert the brand's idea into a structured Instagram creator collaboration brief in strict JSON format.
Return ONLY valid JSON matching this schema:
{
  "title": "string (Concise Instagram campaign title)",
  "contentType": "string (one of: Instagram Reels (9:16), Instagram Carousel (4:5), Instagram Stories (9:16), UGC Product Demo, Audio & Voiceover Reel)",
  "style": "string (one of: Clean Editorial & High-Contrast, Minimalist Daylight Aesthetic, Energetic Lifestyle & Streetwear, High-Fashion Editorial, Warm Natural Lifestyle)",
  "aspectRatio": "string (one of: 9:16, 4:5, 1:1, 16:9)",
  "commercialUse": "string (one of: Full Buyout, Licensed)",
  "budget": "string in Indian Rupees (e.g. ₹3,50,000 - ₹6,50,000)",
  "deadline": "string (e.g. 3-5 Days)",
  "tools": ["array of Instagram formats/tools chosen ONLY from: Instagram Reels, Instagram Stories, Instagram Carousel, UGC Video, Premiere Pro, Lightroom, CapCut Pro, Audio & Voiceover"],
  "description": "string (detailed 3-sentence creator direction covering opening hook, narrative flow, and brand call-to-action)",
  "deliverables": ["array of 3-4 Instagram deliverables e.g. 1x 15s Instagram Reel (9:16), 3x Story Frames with Link Sticker, 5x Carousel Stills (4:5), Usage & Whitelisting Rights Agreement"]
}`;

async function postJsonWithTimeout(
  url: string,
  headers: Record<string, string>,
  body: Record<string, any>,
  timeoutMs = 10000,
  label = 'LLM'
): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`${label} API returned HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error(`${label} request timed out after ${timeoutMs}ms.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const groqAdapter: LlmProviderAdapter = {
  id: 'groq',
  model: 'llama-3.3-70b-versatile',
  providerLabel: 'groq-llama-3.3-70b-tool-calling',
  costPerTokenUsd: 0.0000008,

  async generateText(prompt: string, apiKey: string, timeoutMs = 10000): Promise<LlmTextResult> {
    const json = await postJsonWithTimeout(
      'https://api.groq.com/openai/v1/chat/completions',
      { Authorization: `Bearer ${apiKey}` },
      {
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 1024,
      },
      timeoutMs,
      'Groq'
    );
    const text = json.choices?.[0]?.message?.content;
    if (!text) throw new Error('Empty response from Groq');
    return { text, tokens: json.usage?.total_tokens };
  },

  async generateJsonBrief(prompt: string, apiKey: string, timeoutMs = 10000): Promise<any> {
    const data = await postJsonWithTimeout(
      'https://api.groq.com/openai/v1/chat/completions',
      { Authorization: `Bearer ${apiKey}` },
      {
        model: this.model,
        messages: [
          { role: 'system', content: BRIEF_SYSTEM_INSTRUCTION },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.7,
      },
      timeoutMs,
      'Groq'
    );
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('Empty response from Groq');
    return JSON.parse(content);
  },

  async runToolStep(input, apiKey, timeoutMs = 9000): Promise<LlmStepResult> {
    const data = await postJsonWithTimeout(
      'https://api.groq.com/openai/v1/chat/completions',
      { Authorization: `Bearer ${apiKey}` },
      {
        model: this.model,
        messages: input.messages,
        tools: input.tools,
        tool_choice: 'auto',
        temperature: 0.2,
        max_tokens: 900,
      },
      timeoutMs,
      'Groq tool step'
    );

    const msg = data.choices?.[0]?.message || {};
    const rawCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];
    const parsedCalls: LlmToolCall[] = rawCalls.map((tc: any) => {
      let args: Record<string, any> = {};
      try {
        args = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
      } catch {
        args = {};
      }
      return {
        id: tc.id || `call_${Date.now()}`,
        name: tc.function?.name || '',
        args,
      };
    });

    return {
      toolCalls: parsedCalls,
      content: typeof msg.content === 'string' ? msg.content : '',
      tokens: data.usage?.total_tokens || 650,
    };
  },
};

export const geminiAdapter: LlmProviderAdapter = {
  id: 'gemini',
  model: 'gemini-1.5-flash',
  providerLabel: 'gemini-1.5-flash-tool-calling',
  costPerTokenUsd: 0.0000004,

  async generateText(prompt: string, apiKey: string, timeoutMs = 10000): Promise<LlmTextResult> {
    const json = await postJsonWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${apiKey}`,
      {},
      {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
      },
      timeoutMs,
      'Gemini'
    );
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Empty response from Gemini');
    return { text, tokens: json.usageMetadata?.totalTokenCount };
  },

  async generateJsonBrief(prompt: string, apiKey: string, timeoutMs = 10000): Promise<any> {
    const data = await postJsonWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${apiKey}`,
      {},
      {
        contents: [
          {
            parts: [
              {
                text: `${BRIEF_SYSTEM_INSTRUCTION}\n\nIdea: "${prompt}"`,
              },
            ],
          },
        ],
        generationConfig: { responseMimeType: 'application/json' },
      },
      timeoutMs,
      'Gemini'
    );
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty response from Gemini');
    return JSON.parse(rawText);
  },

  async runToolStep(input, apiKey, timeoutMs = 9000): Promise<LlmStepResult> {
    const transcript = input.messages
      .slice(1)
      .map((m) => `${String(m.role || 'user').toUpperCase()}: ${typeof m.content === 'string' ? m.content : JSON.stringify(m)}`)
      .join('\n\n');

    const toolDecls = input.tools.map((t) => ({
      name: t.function.name,
      description: t.function.description,
      parameters: t.function.parameters,
    }));

    const data = await postJsonWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${apiKey}`,
      {},
      {
        systemInstruction: { parts: [{ text: input.systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: transcript }] }],
        tools: [{ functionDeclarations: toolDecls }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 900 },
      },
      timeoutMs,
      'Gemini tool step'
    );

    const parts = data.candidates?.[0]?.content?.parts || [];
    const toolCalls: LlmToolCall[] = [];
    let textContent = '';

    for (const part of parts) {
      if (part.functionCall?.name) {
        toolCalls.push({
          id: `gem_${Date.now()}_${toolCalls.length}`,
          name: part.functionCall.name,
          args: part.functionCall.args || {},
        });
      }
      if (part.text) {
        textContent += part.text;
      }
    }

    return {
      toolCalls,
      content: textContent,
      tokens: data.usageMetadata?.totalTokenCount || 600,
    };
  },
};

export interface AdapterResolutionOptions {
  groqApiKey?: string;
  geminiApiKey?: string;
  provider?: 'groq' | 'gemini' | 'fallback' | 'auto';
}

/**
 * Resolves live LLM provider adapters in priority order based on configured keys
 * and caller preference. Deterministic fallback is intentionally excluded here.
 */
export function resolveAvailableAdapters(
  options: AdapterResolutionOptions = {}
): Array<{ adapter: LlmProviderAdapter; apiKey: string }> {
  const { groqApiKey, geminiApiKey, provider = 'auto' } = options;
  if (provider === 'fallback') return [];

  const effectiveGroq = groqApiKey || process.env.GROQ_API_KEY;
  const effectiveGemini = geminiApiKey || process.env.GOOGLE_GEMINI_API_KEY;
  const list: Array<{ adapter: LlmProviderAdapter; apiKey: string }> = [];

  if (effectiveGroq && (provider === 'groq' || provider === 'auto')) {
    list.push({ adapter: groqAdapter, apiKey: effectiveGroq });
  }
  if (effectiveGemini && (provider === 'gemini' || provider === 'auto')) {
    list.push({ adapter: geminiAdapter, apiKey: effectiveGemini });
  }

  return list;
}
