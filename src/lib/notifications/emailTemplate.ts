/**
 * Monito Monita 2026 — Privacy-Safe Wishlist Notification Email Templates
 *
 * Strictly includes ONLY:
 * - Participant name
 * - Family group
 * - Action performed (ADDED, EDITED, or DELETED)
 * - Date and time (Philippine Time, Asia/Manila)
 * - Link to the public website
 *
 * Intentionally excludes all wishlist gift details, specifications, prices,
 * excess amounts, images, organizer notes, credentials, and internal IDs.
 */

export type WishlistNotificationAction = 'ADDED' | 'EDITED' | 'DELETED';

export interface WishlistNotificationEvent {
  action: WishlistNotificationAction;
  participantName: string;
  familyGroupName: string;
  occurredAtIso: string;
  /** Deterministic idempotency identifier used strictly for deduplication (never rendered in email body). */
  eventId: string;
}

export interface RenderedNotificationEmail {
  subject: string;
  html: string;
  text: string;
  formattedDateTimePht: string;
}

export const PUBLIC_WEBSITE_URL = 'https://monito-monita-2026.vercel.app';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formats an ISO timestamp in Philippine Standard Time (Asia/Manila, UTC+8).
 */
export function formatNotificationTimestampPht(iso: string): string {
  const parsed = new Date(iso);
  const safeDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;

  return (
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(safeDate) + ' PHT'
  );
}

interface ActionCopy {
  subjectPrefix: string;
  leadSentence: (participantUpper: string) => string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  accentBar: string;
}

const ACTION_COPY: Record<WishlistNotificationAction, ActionCopy> = {
  ADDED: {
    subjectPrefix: 'New Wishlist Added',
    leadSentence: (name) => `${name} has successfully submitted a wishlist.`,
    badgeBg: '#ecfdf5',
    badgeBorder: '#6ee7b7',
    badgeText: '#065f46',
    accentBar: '#0f4c3a',
  },
  EDITED: {
    subjectPrefix: 'Wishlist Edited',
    leadSentence: (name) => `${name} has successfully updated an existing wishlist.`,
    badgeBg: '#fffbeb',
    badgeBorder: '#fcd34d',
    badgeText: '#92400e',
    accentBar: '#b45309',
  },
  DELETED: {
    subjectPrefix: 'Wishlist Deleted',
    leadSentence: (name) => `${name}'s wishlist has been successfully deleted.`,
    badgeBg: '#fff1f2',
    badgeBorder: '#fda4af',
    badgeText: '#9f1239',
    accentBar: '#991b1b',
  },
};

/**
 * Renders both the mobile-responsive HTML email and plain-text fallback for a
 * qualifying wishlist event.
 */
export function buildWishlistNotificationEmail(
  event: WishlistNotificationEvent
): RenderedNotificationEmail {
  const cleanName = event.participantName.trim() || 'Participant';
  const participantDisplay = cleanName.toUpperCase();
  const cleanGroup = event.familyGroupName.trim() || 'Monito Monita 2026 Family';
  const formattedDateTimePht = formatNotificationTimestampPht(event.occurredAtIso);
  const copy = ACTION_COPY[event.action];

  const subject = `[Monito Monita 2026] ${copy.subjectPrefix} - ${participantDisplay}`;
  const leadSentence = copy.leadSentence(participantDisplay);

  const text = [
    'Monito Monita 2026 — Wishlist Notification',
    '==========================================',
    '',
    leadSentence,
    '',
    `Action: ${event.action}`,
    `Participant: ${participantDisplay}`,
    `Family Group: ${cleanGroup}`,
    `Date and Time: ${formattedDateTimePht}`,
    '',
    `View Family Catalog: ${PUBLIC_WEBSITE_URL}`,
    '',
    'For privacy, gift details and pricing are not included in notification emails.',
  ].join('\n');

  const safeParticipant = escapeHtml(participantDisplay);
  const safeGroup = escapeHtml(cleanGroup);
  const safeDateTime = escapeHtml(formattedDateTimePht);
  const safeLead = escapeHtml(leadSentence);
  const safeAction = escapeHtml(event.action);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FAF7F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1c1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF7F2;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e5ded3;border-radius:16px;overflow:hidden;">
          <!-- Header Banner -->
          <tr>
            <td style="background-color:#0f4c3a;padding:22px 24px;border-bottom:4px solid ${copy.accentBar};">
              <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#fde68a;margin-bottom:4px;">
                Pamilya Christmas Gift Exchange
              </div>
              <div style="font-size:20px;font-weight:800;color:#ffffff;line-height:1.25;">
                Monito Monita 2026
              </div>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:24px;">
              <!-- Action Pill -->
              <div style="margin-bottom:14px;">
                <span style="display:inline-block;padding:5px 12px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;background-color:${copy.badgeBg};color:${copy.badgeText};border:1px solid ${copy.badgeBorder};">
                  Action: ${safeAction}
                </span>
              </div>

              <!-- Lead Message -->
              <p style="margin:0 0 18px 0;font-size:16px;line-height:1.5;font-weight:700;color:#1c1917;">
                ${safeLead}
              </p>

              <!-- Summary Details Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF7F2;border:1px solid #e5ded3;border-radius:12px;margin-bottom:22px;">
                <tr>
                  <td style="padding:12px 16px;border-bottom:1px solid #e5ded3;font-size:12px;font-weight:700;color:#78716c;width:36%;">
                    Action
                  </td>
                  <td style="padding:12px 16px;border-bottom:1px solid #e5ded3;font-size:13px;font-weight:800;color:${copy.badgeText};">
                    ${safeAction}
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;border-bottom:1px solid #e5ded3;font-size:12px;font-weight:700;color:#78716c;">
                    Participant
                  </td>
                  <td style="padding:12px 16px;border-bottom:1px solid #e5ded3;font-size:14px;font-weight:700;color:#1c1917;">
                    ${safeParticipant}
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;border-bottom:1px solid #e5ded3;font-size:12px;font-weight:700;color:#78716c;">
                    Family Group
                  </td>
                  <td style="padding:12px 16px;border-bottom:1px solid #e5ded3;font-size:13px;font-weight:600;color:#292524;">
                    ${safeGroup}
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;font-size:12px;font-weight:700;color:#78716c;">
                    Date and Time
                  </td>
                  <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#292524;">
                    ${safeDateTime}
                  </td>
                </tr>
              </table>

              <!-- Website Link Button -->
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:20px;">
                <tr>
                  <td align="center" style="border-radius:10px;background-color:#0f4c3a;">
                    <a href="${PUBLIC_WEBSITE_URL}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;font-size:13px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">
                      Open Monito Monita 2026 Website
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:12px;line-height:1.5;color:#78716c;">
                Direct link: <a href="${PUBLIC_WEBSITE_URL}" style="color:#0f4c3a;text-decoration:underline;">${PUBLIC_WEBSITE_URL}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:14px 24px;background-color:#f5f0e6;border-top:1px solid #e5ded3;font-size:11px;line-height:1.5;color:#78716c;">
              Automated notification from Monito Monita 2026. For family privacy, gift details, pricing, photos, and notes are intentionally omitted from email alerts.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    html,
    text,
    formattedDateTimePht,
  };
}
