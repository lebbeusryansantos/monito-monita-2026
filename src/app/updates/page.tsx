import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Gift,
  History,
  Info,
  Sparkles,
} from 'lucide-react';
import { Footer } from '../../components/Footer';
import { BackToTopButton } from '../../components/BackToTopButton';
import { UpdatesTimelineClient } from '../../components/UpdatesTimelineClient';
import {
  CHANGELOG_ENTRIES,
  getChangelogSummaryStats,
} from '../../data/changelog';
import { SUBMISSION_DEADLINE_MONTH_DAY } from '../../lib/constants/deadline';

export const metadata: Metadata = {
  title: 'Updates & Change History | Monito Monita 2026',
  description:
    'A record of the development, improvements, and changes made to Monito Monita 2026.',
};

export default function UpdatesPage() {
  const stats = getChangelogSummaryStats(CHANGELOG_ENTRIES);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2]">
      {/* Top Festive Announcement Bar — scrolls away so sticky header stays compact */}
      <div className="bg-[#0f4c3a] text-amber-200 text-[11px] sm:text-xs py-1.5 px-3 sm:px-4 font-medium tracking-wide flex items-center justify-between overflow-hidden">
        <div className="flex items-center gap-1.5 sm:gap-2 mx-auto sm:mx-0 truncate">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">
            <strong>Monito Monita 2026</strong> • Cap: <strong>₱500</strong> •{' '}
            <span className="hidden sm:inline">
              Deadline: <strong>{SUBMISSION_DEADLINE_MONTH_DAY}</strong> •{' '}
            </span>
            Revelation: <strong>Dec 25</strong>
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-emerald-100 text-xs shrink-0">
          <span>Public Development Record</span>
          <span>•</span>
          <span className="text-amber-300 font-semibold">Change History</span>
        </div>
      </div>

      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e5ded3] shadow-xs">
        {/* Navigation Bar */}
        <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-3">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-[#991b1b] to-[#7f1d1d] flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform shrink-0">
                <Gift className="w-4 h-4 sm:w-5 sm:h-5 text-amber-200" />
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-[15px] sm:text-base lg:text-lg text-stone-900 tracking-tight whitespace-nowrap">
                    Monito Monita
                  </span>
                  <span className="bg-amber-100 text-amber-800 text-[10px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full border border-amber-300 shrink-0 leading-none">
                    2026
                  </span>
                </div>
                <p className="text-[11px] text-stone-500 font-medium whitespace-nowrap hidden sm:block mt-0.5">
                  Pamilya Christmas Gift Exchange
                </p>
              </div>
            </Link>

            {/* Quick Navigation Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/christmas-exhibit"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f4c3a] hover:text-white bg-emerald-50 hover:bg-[#0f4c3a] px-3 py-2 rounded-xl border border-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>2026 Exhibit</span>
              </Link>
              <Link
                href="/about"
                className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-100 px-3 py-2 rounded-xl border border-stone-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Info className="w-3.5 h-3.5 text-[#0f4c3a]" />
                <span>About</span>
              </Link>
              <Link
                href="/rules"
                className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-100 px-3 py-2 rounded-xl border border-stone-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-600" />
                <span>Rulebook</span>
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 px-2.5 sm:px-3 py-2 rounded-xl border border-stone-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Back to Wishlists</span>
                <span className="sm:hidden">Wishlists</span>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
        {/* Hero Section */}
        <section className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-[#0f4c3a] via-[#145a46] to-[#0a3528] text-white p-6 sm:p-10 shadow-xl border border-emerald-900/40 space-y-4">
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 bg-amber-400/20 text-amber-200 text-xs font-bold px-3 py-1 rounded-full border border-amber-400/30">
              <History className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Public Changelog • October – December 2026</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight font-sans">
              Updates &amp; Change History
            </h1>
            <p className="text-emerald-100/95 text-sm sm:text-base leading-relaxed max-w-2xl">
              A record of the development, improvements, and changes made to Monito Monita 2026.
            </p>
          </div>

          {/* Verifiable Summary Strip */}
          <div className="relative z-10 pt-3 border-t border-emerald-800/60 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="bg-emerald-950/60 p-2.5 rounded-xl border border-emerald-800">
              <span className="text-[10px] text-amber-300 font-bold block uppercase tracking-wider">
                Milestones
              </span>
              <strong className="text-white text-sm">{stats.totalMilestones} Documented</strong>
              <span className="text-[10px] text-emerald-200 block">
                {stats.totalChangeItems} logged changes
              </span>
            </div>
            <div className="bg-emerald-950/60 p-2.5 rounded-xl border border-emerald-800">
              <span className="text-[10px] text-amber-300 font-bold block uppercase tracking-wider">
                Verified Releases
              </span>
              <strong className="text-white text-sm">{stats.releasedCount} Released</strong>
              <span className="text-[10px] text-emerald-200 block">
                Confirmed live deployments
              </span>
            </div>
            <div className="bg-emerald-950/60 p-2.5 rounded-xl border border-emerald-800">
              <span className="text-[10px] text-amber-300 font-bold block uppercase tracking-wider">
                Early Builds
              </span>
              <strong className="text-white text-sm">
                {stats.developmentMilestoneCount} Milestones
              </strong>
              <span className="text-[10px] text-emerald-200 block">
                Oct – Nov 2026 development
              </span>
            </div>
            <div className="bg-emerald-950/60 p-2.5 rounded-xl border border-emerald-800">
              <span className="text-[10px] text-amber-300 font-bold block uppercase tracking-wider">
                Latest Verified
              </span>
              <strong className="text-white text-sm">{CHANGELOG_ENTRIES[0]?.dateLabel}</strong>
              <span className="text-[10px] text-emerald-200 block">Newest first below</span>
            </div>
          </div>

          <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        </section>

        {/* Intro Note Distinguishing Rulebook vs Change History */}
        <section className="bg-white rounded-2xl p-4 sm:p-6 border border-[#e5ded3] shadow-xs text-xs sm:text-sm text-stone-700 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p>
            This page preserves how our family gift-exchange website grew from our first October 2026
            prototype into today&apos;s platform. Looking for how the gift exchange works instead?
          </p>
          <Link
            href="/rules"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold transition-colors shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-700" />
            <span>Read Official Rulebook</span>
          </Link>
        </section>

        {/* Interactive Filterable & Expandable Timeline */}
        <UpdatesTimelineClient entries={CHANGELOG_ENTRIES} />

        {/* Transparency & Date Accuracy Footnote */}
        <section
          aria-label="About this historical record"
          className="bg-white rounded-2xl p-5 sm:p-6 border border-[#e5ded3] shadow-xs space-y-2.5 text-xs text-stone-600 leading-relaxed"
        >
          <div className="flex items-center gap-2 text-stone-900 font-extrabold text-sm">
            <Info className="w-4 h-4 text-[#0f4c3a] shrink-0" />
            <span>About the Dates in This Record</span>
          </div>
          <p>
            Entries labeled <strong className="text-emerald-900">Released</strong> reflect verified
            public updates deployed to the live website on that date. Entries labeled{' '}
            <strong className="text-stone-800">Development milestone</strong> reflect recorded
            development dates from October and November 2026 when exact public sharing or deployment
            timestamps were not separately logged.
          </p>
          <p>
            The exact date the website link was first shared with the family is not recorded in our
            project history, so early entries are preserved as development milestones rather than
            estimated release dates. Future updates will be added to the top of this page as they are
            deployed, keeping all prior history intact.
          </p>
        </section>

        {/* Bottom Back-to-Main Link */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Main Page</span>
          </Link>
          <BackToTopButton variant="inline" />
        </div>
      </main>

      <BackToTopButton variant="floating" />
      <Footer />
    </div>
  );
}
