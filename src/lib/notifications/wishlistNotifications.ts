import 'server-only';
import { after } from 'next/server';
import {
  buildWishlistNotificationEmail,
  WishlistNotificationEvent,
} from './emailTemplate';

/**
 * Monito Monita 2026 — Server-Only Automated Wishlist Email Notification Service
 *
 * Provider: Resend REST API (https://api.resend.com/emails)
 * Required server-side environment variables (NEVER prefix with NEXT_PUBLIC_):
 *   - RESEND_API_KEY
 *   - NOTIFICATION_FROM_EMAIL
 *   - NOTIFICATION_RECIPIENTS (comma-separated recipient email addresses)
 *
 * Reliability & Safety Guarantees:
 * - Strictly server-only (`import 'server-only'`).
 * - Safely stays disabled when credentials, verified sender, or recipients are missing or placeholders.
 * - Uses both an in-process deduplication cache and Resend's native `Idempotency-Key` header
 *   so retries or repeated requests never send duplicate notifications for the same event.
 * - Retries transient network / 429 / 5xx failures with bounded exponential backoff.
 * - Never throws or causes a successful wishlist database mutation to fail or roll back.
 */

const RESEND_EMAILS_ENDPOINT = 'https://api.resend.com/emails';
const REQUEST_TIMEOUT_MS = 8000;
const MAX_DELIVERY_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [300, 900];
const DEDUPE_TTL_MS = 10 * 60 * 1000; // 10 minutes in-process deduplication window
const DEDUPE_MAX_ENTRIES = 500;

const EMAIL_ADDRESS_REGEX = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const NAMED_SENDER_REGEX = /^[^<>]+<\s*([^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)\s*>$/;

const PLACEHOLDER_MARKERS = [
  'your-resend-api-key',
  'your_resend_api_key',
  'your-verified-domain',
  'your_verified_domain',
  'example.com',
  'changeme',
];

export interface NotificationEnvConfig {
  configured: boolean;
  apiKey?: string;
  fromEmail?: string;
  recipients: string[];
  issues: string[];
}

export interface NotificationDeliveryResult {
  sent: boolean;
  status: 'sent' | 'unconfigured' | 'duplicate' | 'failed';
  attempts: number;
  recipientsCount: number;
  messageId?: string;
  reason?: string;
}

export interface NotificationDispatchDeps {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  dedupeStore?: Map<string, number>;
}

// Global in-process deduplication store (survives Next.js dev HMR reloads cleanly)
const globalForNotifications = globalThis as typeof globalThis & {
  __mm2026NotificationDedupe?: Map<string, number>;
};

function getDefaultDedupeStore(): Map<string, number> {
  if (!globalForNotifications.__mm2026NotificationDedupe) {
    globalForNotifications.__mm2026NotificationDedupe = new Map<string, number>();
  }
  return globalForNotifications.__mm2026NotificationDedupe;
}

function containsPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

function isValidSenderAddress(sender: string): boolean {
  const trimmed = sender.trim();
  if (!trimmed || containsPlaceholder(trimmed)) return false;
  if (EMAIL_ADDRESS_REGEX.test(trimmed)) return true;
  const namedMatch = trimmed.match(NAMED_SENDER_REGEX);
  return Boolean(namedMatch && EMAIL_ADDRESS_REGEX.test(namedMatch[1]));
}

/**
 * Parses and deduplicates comma-, semicolon-, or newline-separated recipient emails.
 * Rejects malformed addresses and placeholder example.com addresses.
 */
export function parseNotificationRecipients(raw?: string): {
  validRecipients: string[];
  invalidEntries: string[];
} {
  if (!raw || typeof raw !== 'string') {
    return { validRecipients: [], invalidEntries: [] };
  }

  const seenLower = new Set<string>();
  const validRecipients: string[] = [];
  const invalidEntries: string[] = [];

  const tokens = raw
    .split(/[,;\n\r]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  for (const token of tokens) {
    if (!EMAIL_ADDRESS_REGEX.test(token) || containsPlaceholder(token)) {
      invalidEntries.push(token);
      continue;
    }
    const lower = token.toLowerCase();
    if (!seenLower.has(lower)) {
      seenLower.add(lower);
      validRecipients.push(token);
    }
  }

  return { validRecipients, invalidEntries };
}

/**
 * Inspects and validates the server-side Resend notification environment variables.
 * Never returns or logs raw secrets in `issues`.
 */
export function getNotificationConfig(
  env: Record<string, string | undefined> = process.env
): NotificationEnvConfig {
  const issues: string[] = [];

  const rawApiKey = (env.RESEND_API_KEY || '').trim();
  const validApiKey =
    Boolean(rawApiKey) &&
    rawApiKey.startsWith('re_') &&
    rawApiKey.length >= 16 &&
    !containsPlaceholder(rawApiKey);

  if (!rawApiKey) {
    issues.push('RESEND_API_KEY is not set');
  } else if (!validApiKey) {
    issues.push('RESEND_API_KEY appears to be invalid or a placeholder');
  }

  const rawFrom = (env.NOTIFICATION_FROM_EMAIL || '').trim();
  const validFrom = isValidSenderAddress(rawFrom);
  if (!rawFrom) {
    issues.push('NOTIFICATION_FROM_EMAIL is not set');
  } else if (!validFrom) {
    issues.push('NOTIFICATION_FROM_EMAIL is invalid or uses a placeholder domain');
  }

  const { validRecipients, invalidEntries } = parseNotificationRecipients(
    env.NOTIFICATION_RECIPIENTS
  );
  if (validRecipients.length === 0) {
    issues.push('NOTIFICATION_RECIPIENTS has no valid recipient email addresses');
  } else if (invalidEntries.length > 0) {
    issues.push(`NOTIFICATION_RECIPIENTS ignored ${invalidEntries.length} invalid address(es)`);
  }

  const configured = validApiKey && validFrom && validRecipients.length > 0;

  return {
    configured,
    apiKey: configured ? rawApiKey : undefined,
    fromEmail: configured ? rawFrom : undefined,
    recipients: validRecipients,
    issues,
  };
}

function pruneDedupeStore(store: Map<string, number>, nowMs: number): void {
  for (const [key, timestamp] of store.entries()) {
    if (nowMs - timestamp > DEDUPE_TTL_MS) {
      store.delete(key);
    }
  }
  while (store.size > DEDUPE_MAX_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (!oldestKey) break;
    store.delete(oldestKey);
  }
}

function sanitizeIdempotencyKey(eventId: string): string {
  return eventId
    .trim()
    .replace(/[^a-zA-Z0-9:._-]/g, '_')
    .slice(0, 250);
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

/**
 * Sends a single idempotent wishlist notification email to all configured recipients
 * via the Resend REST API.
 *
 * Guaranteed never to throw — errors are captured, logged safely, and returned cleanly.
 */
export async function sendWishlistNotification(
  event: WishlistNotificationEvent,
  deps: NotificationDispatchDeps = {}
): Promise<NotificationDeliveryResult> {
  const env = deps.env ?? process.env;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const sleepImpl = deps.sleepImpl ?? defaultSleep;
  const dedupeStore = deps.dedupeStore ?? getDefaultDedupeStore();

  const config = getNotificationConfig(env);
  if (!config.configured || !config.apiKey || !config.fromEmail) {
    console.info(
      `[Wishlist Notifications] Skipped (${event.action} for ${event.participantName}): notification delivery is not fully configured (${config.issues.join('; ')}).`
    );
    return {
      sent: false,
      status: 'unconfigured',
      attempts: 0,
      recipientsCount: config.recipients.length,
      reason: config.issues.join('; '),
    };
  }

  const idempotencyKey = sanitizeIdempotencyKey(event.eventId);
  const nowMs = Date.now();
  pruneDedupeStore(dedupeStore, nowMs);

  const existingTimestamp = dedupeStore.get(idempotencyKey);
  if (existingTimestamp && nowMs - existingTimestamp <= DEDUPE_TTL_MS) {
    console.info(
      `[Wishlist Notifications] Suppressed duplicate event (${event.action} for ${event.participantName}).`
    );
    return {
      sent: false,
      status: 'duplicate',
      attempts: 0,
      recipientsCount: config.recipients.length,
      reason: 'Duplicate event suppressed by idempotency guard',
    };
  }

  // Reserve the event key before network dispatch to block concurrent duplicates
  dedupeStore.set(idempotencyKey, nowMs);

  const rendered = buildWishlistNotificationEmail(event);
  let lastErrorReason = 'Unknown delivery error';

  for (let attempt = 1; attempt <= MAX_DELIVERY_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timeoutHandle = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetchImpl(RESEND_EMAILS_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          from: config.fromEmail,
          to: config.recipients,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutHandle);

      if (response.ok) {
        let messageId: string | undefined;
        try {
          const json = (await response.json()) as { id?: string };
          messageId = typeof json?.id === 'string' ? json.id : undefined;
        } catch {
          // Non-fatal if provider response body is empty
        }

        console.info(
          `[Wishlist Notifications] Sent ${event.action} alert for ${event.participantName} to ${config.recipients.length} recipient(s).`
        );
        return {
          sent: true,
          status: 'sent',
          attempts: attempt,
          recipientsCount: config.recipients.length,
          messageId,
        };
      }

      let providerMessage = `HTTP ${response.status}`;
      try {
        const errJson = (await response.json()) as { message?: string; name?: string };
        if (errJson?.message) {
          providerMessage = `HTTP ${response.status}: ${errJson.message}`;
        }
      } catch {
        // Ignore body parse failure
      }

      lastErrorReason = providerMessage;

      if (!isRetryableHttpStatus(response.status) || attempt === MAX_DELIVERY_ATTEMPTS) {
        console.error(
          `[Wishlist Notifications] Delivery failed for ${event.action} (${event.participantName}) on attempt ${attempt}/${MAX_DELIVERY_ATTEMPTS}: ${providerMessage}`
        );
        dedupeStore.delete(idempotencyKey);
        return {
          sent: false,
          status: 'failed',
          attempts: attempt,
          recipientsCount: config.recipients.length,
          reason: lastErrorReason,
        };
      }

      const backoffMs = RETRY_DELAYS_MS[attempt - 1] ?? 900;
      console.warn(
        `[Wishlist Notifications] Transient error (${providerMessage}) on attempt ${attempt}/${MAX_DELIVERY_ATTEMPTS}; retrying in ${backoffMs}ms.`
      );
      await sleepImpl(backoffMs);
    } catch (err: unknown) {
      clearTimeout(timeoutHandle);
      const errMsg = err instanceof Error ? err.message : String(err);
      lastErrorReason = errMsg;

      if (attempt === MAX_DELIVERY_ATTEMPTS) {
        console.error(
          `[Wishlist Notifications] Network/runtime error for ${event.action} (${event.participantName}) after ${attempt} attempts: ${errMsg}`
        );
        dedupeStore.delete(idempotencyKey);
        return {
          sent: false,
          status: 'failed',
          attempts: attempt,
          recipientsCount: config.recipients.length,
          reason: lastErrorReason,
        };
      }

      const backoffMs = RETRY_DELAYS_MS[attempt - 1] ?? 900;
      console.warn(
        `[Wishlist Notifications] Transient network error (${errMsg}) on attempt ${attempt}/${MAX_DELIVERY_ATTEMPTS}; retrying in ${backoffMs}ms.`
      );
      await sleepImpl(backoffMs);
    }
  }

  dedupeStore.delete(idempotencyKey);
  return {
    sent: false,
    status: 'failed',
    attempts: MAX_DELIVERY_ATTEMPTS,
    recipientsCount: config.recipients.length,
    reason: lastErrorReason,
  };
}

/**
 * Schedules a non-blocking post-response wishlist notification using Next.js `after()`
 * (backed by Vercel `waitUntil` in production).
 *
 * Must be called ONLY after the corresponding database operation has succeeded.
 * Failures inside the notification pipeline can never affect or undo the wishlist action.
 */
export function scheduleWishlistNotification(event: WishlistNotificationEvent): void {
  const runDelivery = async () => {
    try {
      await sendWishlistNotification(event);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[Wishlist Notifications] Unexpected post-response error:', msg);
    }
  };

  try {
    after(runDelivery);
  } catch {
    // Fallback when invoked outside a Next.js request scope (e.g., isolated scripts/tests)
    void runDelivery();
  }
}
