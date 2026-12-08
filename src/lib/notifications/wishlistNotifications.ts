import 'server-only';
import nodemailer from 'nodemailer';
import { after } from 'next/server';
import {
  buildWishlistNotificationEmail,
  WishlistNotificationEvent,
} from './emailTemplate';

/**
 * Monito Monita 2026 — Server-Only Automated Wishlist Email Notification Service
 *
 * Provider: Gmail SMTP via Nodemailer (smtp.gmail.com:465, SSL/TLS)
 * Required server-side environment variables (NEVER prefix with NEXT_PUBLIC_):
 *   - GMAIL_SMTP_USER           (authenticated Gmail sender address)
 *   - GMAIL_SMTP_APP_PASSWORD   (16-character Google App Password)
 *   - NOTIFICATION_RECIPIENTS   (comma-separated recipient email addresses)
 *
 * Reliability & Safety Guarantees:
 * - Strictly server-only (`import 'server-only'`).
 * - Safely stays disabled when SMTP credentials or recipients are missing or placeholders.
 * - Uses an in-process deduplication cache keyed by deterministic `eventId` so repeated
 *   requests for the same event do not send duplicate emails.
 * - Intentionally performs a single delivery attempt (no automatic retries) to prevent
 *   unintentional duplicate emails over SMTP.
 * - Never logs SMTP credentials and never throws or impacts successful wishlist saves/deletes.
 */

export const GMAIL_SMTP_HOST = 'smtp.gmail.com';
export const GMAIL_SMTP_PORT = 465;
export const GMAIL_SMTP_SECURE = true;

const SMTP_CONNECTION_TIMEOUT_MS = 8000;
const SMTP_GREETING_TIMEOUT_MS = 8000;
const SMTP_SOCKET_TIMEOUT_MS = 10000;
const DEDUPE_TTL_MS = 10 * 60 * 1000; // 10 minutes in-process deduplication window
const DEDUPE_MAX_ENTRIES = 500;

const EMAIL_ADDRESS_REGEX = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

const PLACEHOLDER_MARKERS = [
  'your-gmail',
  'your_gmail',
  'your-email',
  'your_email',
  'your-app-password',
  'your_app_password',
  'xxxx',
  'example.com',
  'changeme',
];

export interface GmailSmtpTransportOptions {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
  connectionTimeout: number;
  greetingTimeout: number;
  socketTimeout: number;
}

export interface SmtpMailMessage {
  from: {
    name: string;
    address: string;
  };
  to: string[];
  subject: string;
  html: string;
  text: string;
}

export interface MinimalSmtpTransporter {
  sendMail: (message: SmtpMailMessage) => Promise<{ messageId?: string }>;
  close?: () => void;
}

export interface NotificationEnvConfig {
  configured: boolean;
  smtpUser?: string;
  smtpAppPassword?: string;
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
  createTransportImpl?: (options: GmailSmtpTransportOptions) => MinimalSmtpTransporter;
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

function normalizeAppPassword(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  // Google displays 16-character App Passwords in 4-character groups separated by spaces
  return raw.replace(/\s+/g, '').trim();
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
 * Inspects and validates the server-side Gmail SMTP notification environment variables.
 * Never exposes or logs raw credentials in `issues`.
 */
export function getNotificationConfig(
  env: Record<string, string | undefined> = process.env
): NotificationEnvConfig {
  const issues: string[] = [];

  const rawUser = (env.GMAIL_SMTP_USER || '').trim();
  const validUser =
    Boolean(rawUser) && EMAIL_ADDRESS_REGEX.test(rawUser) && !containsPlaceholder(rawUser);

  if (!rawUser) {
    issues.push('GMAIL_SMTP_USER is not set');
  } else if (!validUser) {
    issues.push('GMAIL_SMTP_USER is invalid or uses a placeholder address');
  }

  const rawPassword = (env.GMAIL_SMTP_APP_PASSWORD || '').trim();
  const normalizedPassword = normalizeAppPassword(rawPassword);
  const validPassword =
    Boolean(normalizedPassword) &&
    normalizedPassword.length >= 8 &&
    !containsPlaceholder(rawPassword);

  if (!rawPassword) {
    issues.push('GMAIL_SMTP_APP_PASSWORD is not set');
  } else if (!validPassword) {
    issues.push('GMAIL_SMTP_APP_PASSWORD appears to be invalid or a placeholder');
  }

  const { validRecipients, invalidEntries } = parseNotificationRecipients(
    env.NOTIFICATION_RECIPIENTS
  );
  if (validRecipients.length === 0) {
    issues.push('NOTIFICATION_RECIPIENTS has no valid recipient email addresses');
  } else if (invalidEntries.length > 0) {
    issues.push(`NOTIFICATION_RECIPIENTS ignored ${invalidEntries.length} invalid address(es)`);
  }

  const configured = validUser && validPassword && validRecipients.length > 0;

  return {
    configured,
    smtpUser: configured ? rawUser : undefined,
    smtpAppPassword: configured ? normalizedPassword : undefined,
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

function normalizeEventKey(eventId: string): string {
  return eventId
    .trim()
    .replace(/[^a-zA-Z0-9:._-]/g, '_')
    .slice(0, 250);
}

function sanitizeErrorMessage(err: unknown, secretToRedact?: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (secretToRedact && secretToRedact.length > 0) {
    return raw.split(secretToRedact).join('[REDACTED]');
  }
  return raw;
}

function defaultCreateTransport(options: GmailSmtpTransportOptions): MinimalSmtpTransporter {
  return nodemailer.createTransport(options) as unknown as MinimalSmtpTransporter;
}

/**
 * Sends a single wishlist notification email to all configured recipients via
 * Gmail SMTP (`smtp.gmail.com:465`, SSL/TLS) using Nodemailer.
 *
 * - Single attempt only (no automatic retries) to avoid duplicate SMTP emails.
 * - Guaranteed never to throw — errors are captured, sanitized, logged, and returned cleanly.
 */
export async function sendWishlistNotification(
  event: WishlistNotificationEvent,
  deps: NotificationDispatchDeps = {}
): Promise<NotificationDeliveryResult> {
  const env = deps.env ?? process.env;
  const createTransportImpl = deps.createTransportImpl ?? defaultCreateTransport;
  const dedupeStore = deps.dedupeStore ?? getDefaultDedupeStore();

  const config = getNotificationConfig(env);
  if (!config.configured || !config.smtpUser || !config.smtpAppPassword) {
    console.info(
      `[Wishlist Notifications] Skipped (${event.action} for ${event.participantName}): Gmail SMTP notification delivery is not fully configured (${config.issues.join('; ')}).`
    );
    return {
      sent: false,
      status: 'unconfigured',
      attempts: 0,
      recipientsCount: config.recipients.length,
      reason: config.issues.join('; '),
    };
  }

  const eventKey = normalizeEventKey(event.eventId);
  const nowMs = Date.now();
  pruneDedupeStore(dedupeStore, nowMs);

  const existingTimestamp = dedupeStore.get(eventKey);
  if (existingTimestamp && nowMs - existingTimestamp <= DEDUPE_TTL_MS) {
    console.info(
      `[Wishlist Notifications] Suppressed duplicate event (${event.action} for ${event.participantName}).`
    );
    return {
      sent: false,
      status: 'duplicate',
      attempts: 0,
      recipientsCount: config.recipients.length,
      reason: 'Duplicate event suppressed by in-process deduplication guard',
    };
  }

  // Reserve the event key before attempting SMTP dispatch to prevent concurrent or repeated sends
  dedupeStore.set(eventKey, nowMs);

  const rendered = buildWishlistNotificationEmail(event);
  let transporter: MinimalSmtpTransporter | null = null;

  try {
    transporter = createTransportImpl({
      host: GMAIL_SMTP_HOST,
      port: GMAIL_SMTP_PORT,
      secure: GMAIL_SMTP_SECURE,
      auth: {
        user: config.smtpUser,
        pass: config.smtpAppPassword,
      },
      connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
      greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
      socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
    });

    const info = await transporter.sendMail({
      from: {
        name: 'Monito Monita 2026',
        address: config.smtpUser,
      },
      to: config.recipients,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });

    const messageId = typeof info?.messageId === 'string' ? info.messageId : undefined;
    console.info(
      `[Wishlist Notifications] Sent ${event.action} alert for ${event.participantName} via Gmail SMTP to ${config.recipients.length} recipient(s).`
    );

    return {
      sent: true,
      status: 'sent',
      attempts: 1,
      recipientsCount: config.recipients.length,
      messageId,
    };
  } catch (err: unknown) {
    const safeError = sanitizeErrorMessage(err, config.smtpAppPassword);
    console.error(
      `[Wishlist Notifications] Gmail SMTP delivery failed for ${event.action} (${event.participantName}): ${safeError}`
    );

    return {
      sent: false,
      status: 'failed',
      attempts: 1,
      recipientsCount: config.recipients.length,
      reason: safeError,
    };
  } finally {
    if (transporter && typeof transporter.close === 'function') {
      try {
        transporter.close();
      } catch {
        // Ignore cleanup close errors
      }
    }
  }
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
