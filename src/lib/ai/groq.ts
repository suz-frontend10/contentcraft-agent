export async function generateBriefWithGroq(prompt: string, apiKey: string) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: `You are an Instagram Brand Partnerships & Creator Campaign Strategist.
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
}`
        },
        { role: 'user', content: prompt }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    throw new Error(`Groq API returned HTTP ${response.status}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Empty response from Groq');
  }

  return JSON.parse(content);
}
