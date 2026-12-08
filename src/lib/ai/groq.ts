import { groqAdapter } from './adapters';

export async function generateBriefWithGroq(prompt: string, apiKey: string) {
  return groqAdapter.generateJsonBrief(prompt, apiKey);
}
