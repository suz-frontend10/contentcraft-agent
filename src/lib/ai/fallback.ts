export function generateBriefWithFallback(prompt: string) {
  const lower = prompt.toLowerCase();

  // Determine Instagram content type
  let contentType = 'Instagram Reels (9:16)';
  if (lower.includes('carousel') || lower.includes('flatlay') || lower.includes('photo') || lower.includes('packshot') || lower.includes('image') || lower.includes('4:5')) {
    contentType = 'Instagram Carousel (4:5)';
  } else if (lower.includes('story') || lower.includes('stories') || lower.includes('poll') || lower.includes('takeover')) {
    contentType = 'Instagram Stories (9:16)';
  } else if (lower.includes('ugc') || lower.includes('review') || lower.includes('grwm') || lower.includes('unbox') || lower.includes('demo')) {
    contentType = 'UGC Product Demo';
  } else if (lower.includes('voice') || lower.includes('audio') || lower.includes('sound') || lower.includes('podcast') || lower.includes('asmr')) {
    contentType = 'Audio & Voiceover Reel';
  }

  // Determine editorial aesthetic
  let style = 'Clean Editorial & High-Contrast';
  if (lower.includes('minimal') || lower.includes('clean') || lower.includes('daylight') || lower.includes('skin') || lower.includes('serum')) {
    style = 'Minimalist Daylight Aesthetic';
  } else if (lower.includes('street') || lower.includes('neon') || lower.includes('cyber') || lower.includes('night') || lower.includes('drift')) {
    style = 'Energetic Lifestyle & Streetwear';
  } else if (lower.includes('fashion') || lower.includes('couture') || lower.includes('luxury') || lower.includes('editorial')) {
    style = 'High-Fashion Editorial';
  } else if (lower.includes('warm') || lower.includes('home') || lower.includes('kitchen') || lower.includes('organic') || lower.includes('family')) {
    style = 'Warm Natural Lifestyle';
  }

  // Determine Instagram aspect ratio (default 9:16 for Reels/Stories, 4:5 for Carousels)
  let aspectRatio: '16:9' | '9:16' | '1:1' | '4:5' = '9:16';
  if (lower.includes('4:5') || lower.includes('carousel') || lower.includes('portrait') || lower.includes('lookbook')) {
    aspectRatio = '4:5';
  } else if (lower.includes('1:1') || lower.includes('square')) {
    aspectRatio = '1:1';
  } else if (lower.includes('16:9') || lower.includes('landscape') || lower.includes('youtube')) {
    aspectRatio = '16:9';
  }

  // Production formats & creator tools
  const tools: string[] = [];
  if (contentType === 'Instagram Carousel (4:5)') {
    tools.push('Instagram Carousel', 'Lightroom', 'Instagram Reels');
  } else if (contentType === 'Instagram Stories (9:16)') {
    tools.push('Instagram Stories', 'Instagram Reels', 'CapCut Pro');
  } else if (contentType === 'UGC Product Demo') {
    tools.push('UGC Video', 'Instagram Reels', 'Instagram Stories');
  } else if (contentType === 'Audio & Voiceover Reel') {
    tools.push('Audio & Voiceover', 'Instagram Reels', 'Instagram Stories');
  } else {
    tools.push('Instagram Reels', 'Premiere Pro', 'Instagram Stories');
  }

  // Generate title
  const cleanPrompt = prompt.replace(/[^\w\s]/gi, '').trim();
  const words = cleanPrompt.split(' ').filter(w => w.length > 2);
  const topicWord = words.slice(0, 3).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || 'Instagram Brand';
  const title = `${topicWord} — Instagram Creator Campaign`;

  const description = `Creator collaboration campaign (${style.toLowerCase()}) based on brief: "${prompt}". Structured for ${aspectRatio} Instagram delivery with a strong 3-second opening hook, organic audience storytelling, and clear Paid Partnership & whitelisting terms.`;

  const deliverables = aspectRatio === '4:5'
    ? [
        '1x 5-Slide Editorial Instagram Carousel (4:5)',
        '3x Supporting Story Frames with Brand Link Sticker',
        'High-Res Edited Stills for Brand Social & Paid Ads',
        'Signed Usage & Whitelisting Rights Agreement'
      ]
    : [
        `1x Main Instagram Reel (${aspectRatio} 1080x1920)`,
        '3x Instagram Story Frames with Link & Brand Tag',
        'Clean Raw + Captioned Cuts for Paid Partnership Ads',
        'Signed Usage & Whitelisting Rights Agreement'
      ];

  const budget = lower.includes('cheap') || lower.includes('quick') ? '₹1,50,000 - ₹2,80,000' : '₹3,50,000 - ₹7,00,000';
  const deadline = lower.includes('rush') || lower.includes('urgent') || lower.includes('asap') ? '48 Hours Express' : '3-5 Days';

  return {
    title,
    contentType,
    style,
    aspectRatio,
    commercialUse: 'Full Buyout' as const,
    budget,
    deadline,
    tools,
    description,
    deliverables,
  };
}
