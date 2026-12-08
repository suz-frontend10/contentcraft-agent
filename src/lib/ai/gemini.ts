import { geminiAdapter } from './adapters';

export async function generateBriefWithGemini(prompt: string, apiKey: string) {
  return geminiAdapter.generateJsonBrief(prompt, apiKey);
}
