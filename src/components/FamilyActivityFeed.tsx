'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileEdit, Gift, Clock } from 'lucide-react';
import {
  DEFAULT_ACTIVITY_LIMIT,
  FAMILY_ACTIVITY_CHANNEL_NAME,
  FamilyActivityEvent,
  formatActivityPhilippineDateTime,
  formatEditCountBadge,
  formatRelativeActivityTime,
  getActivityActionDescription,
  mergeFamilyActivityEvents,
} from '../lib/activity/familyActivity';
import { ParolStarIcon } from './FestiveDecor';

interface FamilyActivityFeedProps {
  initialEvents: FamilyActivityEvent[];
  enableLivePolling?: boolean;
}

const POLL_INTERVAL_MS = 8_000;
const MIN_FOCUS_REFETCH_GAP_MS = 2_000;
const RELATIVE_TICK_MS = 15_000;
const NEW_ITEM_HIGHLIGHT_MS = 3_500;

export const FamilyActivityFeed: React.FC<FamilyActivityFeedProps> = ({
  initialEvents,
  enableLivePolling = true,
}) => {
  const [liveEvents, setLiveEvents] = useState<FamilyActivityEvent[]>([]);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [highlightedIds, setHighlightedIds] = useState<string[]>([]);

  const seenIdsRef = useRef<Set<string>>(new Set(initialEvents.map((e) => e.id)));
  const inFlightRef = useRef<boolean>(false);
  const lastFetchedAtRef = useRef<number>(0);

  const events = useMemo(
    () => mergeFamilyActivityEvents(initialEvents, liveEvents, DEFAULT_ACTIVITY_LIMIT),
    [initialEvents, liveEvents]
  );

  // Client-only relative timestamp ticker (avoids SSR hydration mismatches)
  useEffect(() => {
    const updateClock = () => setNowMs(Date.now());
    const initTimer = window.setTimeout(updateClock, 0);
    const interval = window.setInterval(updateClock, RELATIVE_TICK_MS);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, []);

  // Detect genuinely new activity entries arriving after initial mount and apply a gentle highlight
  useEffect(() => {
    const newlyArrived: string[] = [];
    for (const evt of events) {
      if (!seenIdsRef.current.has(evt.id)) {
        seenIdsRef.current.add(evt.id);
        newlyArrived.push(evt.id);
      }
    }

    if (newlyArrived.length === 0) return;

    const addTimer = window.setTimeout(() => {
      setHighlightedIds((prev) => Array.from(new Set([...prev, ...newlyArrived])));
    }, 0);

    const clearTimer = window.setTimeout(() => {
      setHighlightedIds((prev) => prev.filter((id) => !newlyArrived.includes(id)));
    }, NEW_ITEM_HIGHLIGHT_MS);

    return () => {
      window.clearTimeout(addTimer);
      window.clearTimeout(clearTimer);
    };
  }, [events]);

  // Real-time updates: immediate mount sync + visibility-aware polling + cross-tab BroadcastChannel
  useEffect(() => {
    let cancelled = false;
    let activeController: AbortController | null = null;
    let channel: BroadcastChannel | null = null;

    const fetchLatestActivity = async () => {
      if (!enableLivePolling || cancelled || inFlightRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

      inFlightRef.current = true;
      activeController = new AbortController();

      try {
        const res = await fetch('/api/family-activity', {
          method: 'GET',
          cache: 'no-store',
          signal: activeController.signal,
        });

        if (!res.ok || cancelled) return;
        const payload = (await res.json()) as {
          events?: FamilyActivityEvent[];
          live?: boolean;
        };

        lastFetchedAtRef.current = Date.now();
        if (!cancelled && Array.isArray(payload.events) && payload.live) {
          setLiveEvents((prev) =>
            mergeFamilyActivityEvents(payload.events!, prev, DEFAULT_ACTIVITY_LIMIT)
          );
          setNowMs(Date.now());
        }
      } catch {
        // Silently ignore aborted or transient network errors; existing events remain visible
      } finally {
        inFlightRef.current = false;
      }
    };

    // Instant cross-tab sync within the same browser session
    if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(FAMILY_ACTIVITY_CHANNEL_NAME);
        channel.onmessage = (msg: MessageEvent<FamilyActivityEvent>) => {
          const incoming = msg.data;
          if (!cancelled && incoming && incoming.participantName && incoming.occurredAt) {
            setLiveEvents((prev) =>
              mergeFamilyActivityEvents([incoming], prev, DEFAULT_ACTIVITY_LIMIT)
            );
            setNowMs(Date.now());
            void fetchLatestActivity();
          }
        };
      } catch {
        channel = null;
      }
    }

    // Immediate fresh check on mount (recovers cleanly from cached back/forward navigation)
    const initialSyncTimer = window.setTimeout(() => {
      void fetchLatestActivity();
    }, 300);

    const interval = window.setInterval(fetchLatestActivity, POLL_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastFetchedAtRef.current >= MIN_FOCUS_REFETCH_GAP_MS) {
        void fetchLatestActivity();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      cancelled = true;
      activeController?.abort();
      window.clearTimeout(initialSyncTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      channel?.close();
    };
  }, [enableLivePolling]);

  return (
    <section
      aria-label="Family Activity"
      data-testid="family-activity-feed"
      className="rounded-2xl sm:rounded-3xl bg-[#FFFDF9] border border-[#e6dac6] shadow-2xs overflow-hidden"
    >
      {/* Compact Header */}
      <div className="px-4 sm:px-6 py-3.5 bg-[#FAF5EA]/85 border-b border-[#ece2d0] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ParolStarIcon className="w-4 h-4 text-amber-600 shrink-0" />
          <h2 className="text-sm sm:text-base font-extrabold text-stone-900 tracking-tight">
            Family Activity
          </h2>
          <span
            aria-label="Live updates enabled"
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-[#0f4c3a] border border-emerald-200/90 text-[11px] font-bold"
          >
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-full bg-emerald-600 motion-safe:animate-pulse"
            />
            <span>Live</span>
          </span>
        </div>

        <span className="text-xs font-medium text-stone-500">Recent updates</span>
      </div>

      {/* Activity Items (max 5, newest first) */}
      {events.length > 0 ? (
        <ul
          role="list"
          aria-live="polite"
          aria-relevant="additions"
          className="divide-y divide-[#efe6d6]"
        >
          {events.map((event) => {
            const isHighlighted = highlightedIds.includes(event.id);
            const isEdited = event.action === 'edited';
            const editCountBadge = isEdited ? formatEditCountBadge(event.editNumber) : null;
            const relativeLabel =
              nowMs !== null ? formatRelativeActivityTime(event.occurredAt, nowMs) : '';

            return (
              <li
                key={event.id}
                data-testid="family-activity-item"
                className={`px-4 sm:px-6 py-3.5 flex items-start sm:items-center justify-between gap-3 transition-colors duration-700 motion-reduce:transition-none ${
                  isHighlighted ? 'bg-amber-50/75 motion-reduce:bg-transparent' : 'bg-transparent'
                }`}
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div
                    aria-hidden="true"
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 ${
                      isEdited
                        ? 'bg-amber-50 text-[#991b1b] border-amber-200/80'
                        : 'bg-emerald-50 text-[#0f4c3a] border-emerald-200/80'
                    }`}
                  >
                    {isEdited ? (
                      <FileEdit className="w-4 h-4 shrink-0" />
                    ) : (
                      <Gift className="w-4 h-4 shrink-0" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs sm:text-sm text-stone-800 leading-snug break-words">
                        <strong className="font-bold text-stone-950">{event.participantName}</strong>{' '}
                        <span>{getActivityActionDescription(event.action)}</span>
                      </p>
                      {editCountBadge && (
                        <span
                          data-testid="family-activity-edit-count"
                          className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200/90 text-[10px] font-bold whitespace-nowrap"
                        >
                          {editCountBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs text-stone-500 mt-0.5 tabular-nums">
                      {formatActivityPhilippineDateTime(event.occurredAt)}
                    </p>
                  </div>
                </div>

                {relativeLabel && (
                  <span className="shrink-0 inline-flex items-center px-2.5 py-1 rounded-full bg-[#FAF6EE] text-stone-600 border border-[#e9dfd0] text-[11px] font-semibold whitespace-nowrap">
                    {relativeLabel}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        /* Friendly Empty State */
        <div
          data-testid="family-activity-empty"
          className="px-5 py-7 text-center space-y-2"
        >
          <div className="w-10 h-10 rounded-2xl bg-[#FAF5EA] border border-[#e6dac6] text-amber-700 flex items-center justify-center mx-auto">
            <Clock className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-stone-700">
            No family activity yet
          </p>
          <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
            As family members submit or edit their wishlists, the latest updates will appear here.
          </p>
        </div>
      )}

      {/* Subtle Footer Note */}
      <div className="px-4 sm:px-6 py-2.5 bg-[#FAF6EE]/60 border-t border-[#efe6d6] text-[11px] text-stone-500 flex items-center justify-between gap-2">
        <span>Showing the latest family activity</span>
        <span className="text-stone-400">Philippine Time</span>
      </div>
    </section>
  );
};
