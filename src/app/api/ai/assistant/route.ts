import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { message, geminiApiKey } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Valid query message is required' }, { status: 400 });
    }

    const lower = message.toLowerCase();

    // 1. If Gemini API Key is provided, call Google AI Studio Gemini 1.5 Flash
    if (geminiApiKey) {
      try {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`;
        const systemPrompt = `You are the official GenCraft System Assistant.
GenCraft is an Instagram Brand & Creator Collaboration Platform connecting regional brands and agencies with Instagram creators across India.
Features of GenCraft:
1. Creator Discovery: Search creators by name, niche (Beauty & Skincare, Automotive & Tech, Fashion, Food & Wellness), city/state, language, or Instagram format (Instagram Reels, Carousels, Stories, UGC).
2. Guided Campaign Agent & Brief Builder: Describe a campaign goal in natural language to get constraint-checked creator recommendations, budget optimization, and human-approved briefs/outreach, or draft Paid/Barter briefs manually.
3. Direct Collaborations & Reply Tracking: Track sent briefs, creator replies, quotes, and deliverable drafts in Indian Rupees (₹).
4. Creator Profile Studio: Creators showcase portfolio Reels/Carousels, supported languages, rates, and collaboration preferences.

Answer the user's question clearly, politely, and concisely using bullet points where appropriate.`;

        const geminiRes = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: `${systemPrompt}\n\nUser Question: "${message}"\n\nAssistant Answer:` }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 600,
            }
          })
        });

        if (geminiRes.ok) {
          const geminiData = await geminiRes.json();
          const replyText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
          if (replyText) {
            return NextResponse.json({
              success: true,
              provider: 'gemini-live',
              reply: replyText
            });
          }
        }
      } catch (geminiErr) {
        console.warn('Gemini live call error, falling back to local knowledge engine:', geminiErr);
      }
    }

    // 2. Built-in Knowledge Engine for GenCraft
    let reply = '';

    if (lower.includes('how to use') || lower.includes('website') || lower.includes('overview') || lower.includes('getting started')) {
      reply = `**Welcome to GenCraft! Here is how to navigate and use the platform:**

1. **Discover Creators**: Browse Instagram creators across India by sector, state/city, language, and format (*Reels, Carousels, Stories, UGC*).
2. **Campaigns (Guided Planner or Manual Brief)**: Describe your campaign objective in plain language to receive matched creators, budget optimization, and draft outreach awaiting your approval—or create a Paid/Barter brief manually.
3. **Collaborations**: Track sent briefs, creator applications, counter-quotes, and deliverable draft reviews in Indian Rupees (₹).`;
    } else if (lower.includes('brief') || lower.includes('post') || lower.includes('campaign') || lower.includes('assist')) {
      reply = `**How Campaign Planning & Briefs Work:**

• **Campaigns Tab**: Enter your target creator count, niche, language/region, budget (or barter offer), deliverables, and usage rights.
• **Review & Approve**: Inspect matched creators, verify usage rights compatibility, and approve briefs/emails before anything is sent.
• **Manual Brief Builder**: Switch to Manual Brief anytime to fill Paid or Barter details directly and publish to creators.`;
    } else if (lower.includes('hire') || lower.includes('creator') || lower.includes('employee') || lower.includes('commission')) {
      reply = `**How to Collaborate with an Instagram Creator:**

1. Go to **Discover** and inspect creator profiles and portfolio Reels/Carousels.
2. Check their rates in ₹ INR, languages, turnaround, and licensing/usage terms.
3. Send a direct collaboration brief or run a guided multi-creator campaign from the **Campaigns** tab.`;
    } else if (lower.includes('tool') || lower.includes('format') || lower.includes('reel') || lower.includes('ugc')) {
      reply = `**Supported Instagram Collaboration Formats on GenCraft:**

• **Instagram Reels (9:16)**: Vertical short-form product reviews, tutorials, and launch hooks.
• **Instagram Carousels (4:5)**: Multi-slide editorial storytelling and routine breakdowns.
• **Instagram Stories (9:16)**: Day-in-the-life frames with link stickers and promo tags.
• **UGC Video**: Brand-ready product demos licensed for organic or paid usage.`;
    } else if (lower.includes('escrow') || lower.includes('payment') || lower.includes('rupee') || lower.includes('inr') || lower.includes('money')) {
      reply = `**Indian Rupee (₹) Budgets, Barter & Usage Terms:**

• Campaign budgets and creator quotes are tracked in **Indian Rupees (INR)**—with separate support for **Paid** and **Barter** collaborations.
• Brands review deliverable checks (aspect ratio, format, duration) and usage/exclusivity terms clearly before approving completion.`;
    } else if (lower.includes('chat') || lower.includes('message')) {
      reply = `**How Direct Brand & Creator Communication Works:**

• Creators respond to briefs directly with interest, acceptance, or custom quotes in **Collaborations** and **Explore Campaigns**.
• Brands can also prepare and send structured collaboration emails via **Send Email** on creator profiles or sent briefs.`;
    } else {
      reply = `**GenCraft Assistant:**

I can help you navigate GenCraft:
• **Finding Creators**: Filter Instagram creators by sector, city/state, language, and content format.
• **Campaigns**: Plan multi-creator Paid or Barter campaigns with budget checks and human approval.
• **Collaborations**: Track creator replies, quotes, and deliverable drafts in one workspace.`;
    }

    return NextResponse.json({
      success: true,
      provider: 'gencraft-gemini-engine',
      reply: reply
    });

  } catch (err: any) {
    console.error('Error in assistant API:', err);
    return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 });
  }
}
