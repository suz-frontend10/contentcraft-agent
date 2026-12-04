export async function generateBriefWithGemini(prompt: string, apiKey: string) {
  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
  const response = await fetch(geminiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `Convert this idea into a structured Instagram brand & creator collaboration brief in pure JSON without markdown tags:
Idea: "${prompt}"

Required JSON fields:
- title: string
- contentType: one of ("Instagram Reels (9:16)", "Instagram Carousel (4:5)", "Instagram Stories (9:16)", "UGC Product Demo", "Audio & Voiceover Reel")
- style: one of ("Clean Editorial & High-Contrast", "Minimalist Daylight Aesthetic", "Energetic Lifestyle & Streetwear", "High-Fashion Editorial", "Warm Natural Lifestyle")
- aspectRatio: one of ("9:16", "4:5", "1:1", "16:9")
- commercialUse: one of ("Full Buyout", "Licensed")
- budget: string in Indian Rupees (e.g. ₹3,50,000 - ₹6,50,000)
- deadline: string (e.g. 3-5 Days)
- tools: array containing only ("Instagram Reels", "Instagram Stories", "Instagram Carousel", "UGC Video", "Premiere Pro", "Lightroom", "CapCut Pro", "Audio & Voiceover")
- description: string
- deliverables: array of strings`
            }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    throw new Error(`Gemini API returned HTTP ${response.status}`);
  }

  const data = await response.json();
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Empty response from Gemini');
  }

  return JSON.parse(rawText);
}
