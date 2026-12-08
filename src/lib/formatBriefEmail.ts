import { Brief } from '../types';

/**
 * Formats a Brief into a complete plain-text collaboration email body
 * containing every field sent on the campaign brief.
 */
export function formatBriefAsEmailText(brief: Partial<Brief>): string {
  const isBarter =
    brief.collabType === 'barter' ||
    Boolean(brief.budget && brief.budget.toLowerCase().includes('barter'));

  const notes = [brief.productRequirement, brief.shootType].filter(
    (n): n is string => Boolean(n && n.trim())
  );

  const lines: string[] = [
    `Brand: ${brief.brandName || 'GenCraft Brand Partner'}`,
    `Collaboration Type: ${isBarter ? 'Barter Collaboration' : 'Paid Collaboration'}`,
    `Campaign Title: ${brief.title || 'Instagram Collaboration'}`,
    '',
    'Campaign Brief:',
    (brief.description || '').trim(),
    '',
    `Deliverable: ${brief.deliverableSummary || brief.deliverables?.[0] || brief.contentType || '1 Instagram Reel'}`,
    brief.usageRightsNote ? `Usage Rights: ${brief.usageRightsNote}` : '',
    isBarter
      ? `Barter Exchange: ${brief.barterExchange || brief.budget || 'Products exchanged for Reel'}`
      : `Budget: ${brief.budget || 'Discussable'}`,
    brief.contentType ? `Format: ${brief.contentType}` : '',
    `Campaign Timeline: ${brief.campaignTimeline || brief.deadline || '5 Days'}`,
    `Payment / Exchange Timeline: ${
      brief.paymentTimeline ||
      (isBarter ? 'Barter Exchange — Product shipped free' : '100% Within 7 Days of Live Reel Link')
    }`,
  ].filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''));

  if (notes.length > 0) {
    lines.push('', 'Please Note:', ...notes.map((n) => `• ${n}`));
  }

  if (Array.isArray(brief.reelExpectations) && brief.reelExpectations.length > 0) {
    lines.push(
      '',
      'In-Depth Reel Direction:',
      ...brief.reelExpectations.map((step) => `• ${step}`)
    );
  }

  return lines.join('\n').trim();
}
