import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../lib/mongodb';
import { CreatorModel } from '../../../../lib/models/Creator';
import { UserModel } from '../../../../lib/models/User';
import { BriefModel } from '../../../../lib/models/Brief';
import { MOCK_CREATORS } from '../../../../data/mockData';
import { getAuthenticatedUser } from '../../../../lib/serverAuth';
import { isValidEmailFormat, normalizeEmail } from '../../../../lib/userStore';
import { checkAgentRateLimit } from '../../../../lib/agent/security';

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required to send collaboration emails.' } },
        { status: 401 }
      );
    }
    if (authUser.role !== 'brand') {
      return NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Only verified Brand accounts can dispatch outreach emails.' } },
        { status: 403 }
      );
    }

    const rl = checkAgentRateLimit(`outreach-email:${authUser.id}`);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: { code: 'RATE_LIMITED', message: `Too many outreach requests. Retry in ${rl.retryAfterSeconds}s.` } },
        { status: 429 }
      );
    }

    const body = await req.json();

    const {
      creatorId,
      creatorName,
      recipientEmail,
      briefId,
      subject,
      message,
      brandName: bodyBrandName,
      brandEmail: bodyBrandEmail,
      dryRun,
    } = body;

    if (!subject || typeof subject !== 'string' || !subject.trim()) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Email subject is required.' } },
        { status: 400 }
      );
    }

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Email message is required.' } },
        { status: 400 }
      );
    }

    const conn = await connectToDatabase();

    // Enforce campaign brief ownership & duplicate prevention when briefId is supplied
    let existingBriefDoc: any = null;
    if (briefId && conn) {
      existingBriefDoc = await BriefModel.findOne({ id: briefId }).lean();
      if (existingBriefDoc) {
        const briefOwnerId = existingBriefDoc.brandId;
        const ownerNames = [authUser.name, authUser.companyName].filter(Boolean).map((s) => s!.trim().toLowerCase());
        const matchesBrandId = briefOwnerId && briefOwnerId === authUser.id;
        const matchesBrandName =
          !briefOwnerId && existingBriefDoc.brandName && ownerNames.includes(String(existingBriefDoc.brandName).trim().toLowerCase());
        if (!matchesBrandId && !matchesBrandName) {
          return NextResponse.json(
            { success: false, error: { code: 'FORBIDDEN', message: 'You do not have permission to send outreach for this brief.' } },
            { status: 403 }
          );
        }

        // Prevent accidental duplicate outreach to the same creator/subject within 10 minutes
        const sentHistory = Array.isArray(existingBriefDoc.emailedOutreach) ? existingBriefDoc.emailedOutreach : [];
        const tenMinAgo = Date.now() - 10 * 60 * 1000;
        const duplicate = sentHistory.find((entry: any) => {
          const sameTarget = (creatorId && entry.creatorId === creatorId) || (!creatorId && entry.creatorName === (creatorName || '').trim());
          const sameSubject = String(entry.subject || '').trim() === subject.trim();
          const recent = entry.sentAt ? new Date(entry.sentAt).getTime() >= tenMinAgo : false;
          return sameTarget && sameSubject && recent;
        });
        if (duplicate) {
          return NextResponse.json({
            success: true,
            duplicatePrevented: true,
            emailDelivered: false,
            deliveredVia: duplicate.deliveredVia || 'logged',
            maskedRecipient: duplicate.recipientEmail || '***',
            creatorName: duplicate.creatorName || creatorName || 'Creator',
            sentAt: duplicate.sentAt,
            brief: existingBriefDoc,
            message: `Duplicate outreach skipped (already logged for ${duplicate.creatorName || 'creator'}).`,
          });
        }
      }
    }

    // 1. Resolve target creator email server-side
    let targetEmail: string | undefined;
    let resolvedCreatorName: string = (creatorName || '').trim() || 'Creator';
    let isPublicContactEmail = false;

    if (recipientEmail && typeof recipientEmail === 'string' && recipientEmail.trim()) {
      if (!isValidEmailFormat(recipientEmail)) {
        return NextResponse.json(
          { success: false, error: { code: 'VALIDATION_ERROR', message: 'Please enter a valid recipient email address.' } },
          { status: 400 }
        );
      }
      targetEmail = normalizeEmail(recipientEmail);
      isPublicContactEmail = true;
    } else if (creatorId) {
      if (conn) {
        const dbCreator: any = await CreatorModel.findOne({ id: creatorId }).lean();
        if (dbCreator) {
          resolvedCreatorName = dbCreator.name || resolvedCreatorName;
          if (dbCreator.contactEmail && isValidEmailFormat(dbCreator.contactEmail)) {
            targetEmail = normalizeEmail(dbCreator.contactEmail);
            isPublicContactEmail = true;
          }
        }

        if (!targetEmail) {
          const dbUser: any = await UserModel.findOne({ id: creatorId }).lean();
          if (dbUser?.email && isValidEmailFormat(dbUser.email)) {
            targetEmail = normalizeEmail(dbUser.email);
          }
        }
      }

      if (!targetEmail) {
        const mockCreator = MOCK_CREATORS.find((c) => c.id === creatorId);
        if (mockCreator) {
          resolvedCreatorName = mockCreator.name || resolvedCreatorName;
          if (mockCreator.contactEmail && isValidEmailFormat(mockCreator.contactEmail)) {
            targetEmail = normalizeEmail(mockCreator.contactEmail);
            isPublicContactEmail = true;
          } else if (mockCreator.handle) {
            const cleanHandle = mockCreator.handle.replace(/[^a-z0-9.]/gi, '').toLowerCase() || mockCreator.id;
            targetEmail = `${cleanHandle}@creators.gencraft.in`;
          }
        }
      }
    }

    if (!targetEmail) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'NO_EMAIL_FOUND',
            message: 'No registered email found for this creator. Enter a recipient email address to send.',
          },
        },
        { status: 400 }
      );
    }

    const senderBrandName =
      authUser?.companyName || authUser?.name || (bodyBrandName ? String(bodyBrandName).trim() : 'GenCraft Brand Partner');
    const senderReplyTo =
      (authUser?.email && isValidEmailFormat(authUser.email) ? authUser.email : undefined) ||
      (bodyBrandEmail && isValidEmailFormat(bodyBrandEmail) ? String(bodyBrandEmail).trim() : undefined);

    const resendApiKey = process.env.RESEND_API_KEY;
    const liveEmailAllowed =
      process.env.NODE_ENV === 'production' &&
      process.env.ENABLE_LIVE_AGENT_EMAIL === 'true' &&
      dryRun !== true;
    const fromEmail = process.env.OUTREACH_FROM_EMAIL || process.env.VERIFICATION_FROM_EMAIL || 'GenCraft Collaborations <collaborations@gencraft.ai>';

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e4e4e7; background: #ffffff; color: #18181b; border-radius: 14px;">
        <div style="font-size: 12px; font-weight: 700; color: #e11d48; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 6px;">
          Instagram Collaboration Brief · GenCraft
        </div>
        <h2 style="margin: 0 0 12px 0; font-size: 20px; color: #09090b;">${escapeHtml(subject.trim())}</h2>
        <p style="font-size: 14px; color: #3f3f46; margin: 0 0 14px 0;">
          Hi ${escapeHtml(resolvedCreatorName)}, <strong>${escapeHtml(senderBrandName)}</strong> sent you this collaboration brief directly to your email in case you missed their Instagram DM.
        </p>
        <div style="background: #fafafa; border: 1px solid #e4e4e7; border-radius: 10px; padding: 16px; font-size: 14px; line-height: 1.65; color: #18181b; white-space: pre-line;">
          ${escapeHtml(message.trim())}
        </div>
        <p style="font-size: 12px; color: #71717a; border-top: 1px solid #f4f4f5; padding-top: 12px; margin-top: 16px;">
          ${senderReplyTo ? `Reply directly to ${escapeHtml(senderBrandName)} at ${escapeHtml(senderReplyTo)} or respond in GenCraft Campaign Briefs.` : 'Respond directly inside your GenCraft Campaign Briefs dashboard.'}
        </p>
      </div>
    `;

    let emailDelivered = false;
    let deliveredVia: 'resend' | 'logged' = 'logged';
    let deliveryStatus: 'EMAIL_SUBMITTED' | 'DRY_RUN_COMPLETED' | 'DELIVERY_FAILED' = 'DRY_RUN_COMPLETED';

    if (resendApiKey && liveEmailAllowed) {
      try {
        const payload: Record<string, any> = {
          from: fromEmail,
          to: [targetEmail],
          subject: subject.trim(),
          html: htmlBody,
        };
        if (senderReplyTo) {
          payload.reply_to = senderReplyTo;
        }

        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendApiKey}`,
          },
          body: JSON.stringify(payload),
        });

        if (resendRes.ok) {
          emailDelivered = true;
          deliveredVia = 'resend';
          deliveryStatus = 'EMAIL_SUBMITTED';
        } else {
          deliveryStatus = 'DELIVERY_FAILED';
          console.warn('Resend outreach API returned error:', await resendRes.text());
        }
      } catch (emailErr) {
        deliveryStatus = 'DELIVERY_FAILED';
        console.warn('Failed to dispatch collaboration email via Resend:', emailErr);
      }
    }

    const sentAt = new Date().toISOString();
    const maskedRecipient = maskEmail(targetEmail);

    console.log(
      `[OUTREACH_EMAIL] Brand="${senderBrandName}" -> Creator="${resolvedCreatorName}" (${maskedRecipient}) Subject="${subject.trim()}" DeliveredVia=${deliveredVia}`
    );

    let updatedBrief: any = undefined;
    if (briefId && conn) {
      try {
        updatedBrief = await BriefModel.findOneAndUpdate(
          { id: briefId },
          {
            $push: {
              emailedOutreach: {
                creatorId: creatorId || undefined,
                creatorName: resolvedCreatorName,
                recipientEmail: maskedRecipient,
                subject: subject.trim(),
                sentAt,
                deliveredVia,
              },
            },
          },
          { new: true }
        ).lean();
      } catch (dbErr) {
        console.warn('Could not append emailedOutreach audit to BriefModel:', dbErr);
      }
    }

    const plainBody = `Hi ${resolvedCreatorName},\n\n${message.trim()}`;

    const mailtoTo = isPublicContactEmail ? encodeURIComponent(targetEmail) : '';
    const mailtoFallback = `mailto:${mailtoTo}?subject=${encodeURIComponent(subject.trim())}&body=${encodeURIComponent(plainBody)}`;

    return NextResponse.json({
      success: true,
      emailDelivered,
      deliveredVia,
      deliveryStatus,
      maskedRecipient,
      creatorName: resolvedCreatorName,
      sentAt,
      mailtoFallback,
      brief: updatedBrief,
      message: emailDelivered
        ? `Collaboration email submitted to ${resolvedCreatorName} (${maskedRecipient}).`
        : deliveryStatus === 'DELIVERY_FAILED'
          ? `Email delivery failed for ${resolvedCreatorName}; fallback audit recorded.`
          : `Collaboration email dry-run logged for ${resolvedCreatorName} (${maskedRecipient}).`,
    });
  } catch (err: any) {
    console.error('Error in POST /api/outreach/email:', err);
    return NextResponse.json(
      { success: false, error: { code: 'INTERNAL_ERROR', message: err.message || 'Failed to send collaboration email.' } },
      { status: 500 }
    );
  }
}
