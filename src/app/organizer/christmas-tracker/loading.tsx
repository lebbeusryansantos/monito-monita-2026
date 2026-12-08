import React from 'react';
import { Loader2, Gift } from 'lucide-react';

/**
 * Route-level instant loading shell for /organizer/christmas-tracker.
 * Allows Next.js to transition immediately on the first click while the
 * server-side organizer authentication check and tracking snapshot load.
 * Contains zero private/organizer data.
 */
export default function ChristmasTrackerLoading() {
  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col">
      <header className="bg-stone-900 text-white border-b border-stone-800 px-4 py-3">
        <div className="max-w-[1440px] mx-auto flex items-center gap-2">
          <Gift className="w-5 h-5 text-amber-300 shrink-0" />
          <span className="font-extrabold text-sm sm:text-base tracking-tight">
            Christmas Day Gift Tracker
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div
          role="status"
          aria-live="polite"
          className="bg-white rounded-2xl border border-[#e5ded3] shadow-xs px-6 py-8 max-w-sm w-full text-center space-y-3"
        >
          <Loader2 className="w-8 h-8 text-[#0f4c3a] animate-spin mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-stone-900">
              Opening Christmas Day Gift Tracker...
            </p>
            <p className="text-xs text-stone-500">
              Verifying organizer session and loading gift tracking records.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
