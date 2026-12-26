import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Gift,
  History,
  Info,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import {
  FestiveDivider,
  ParolStarIcon,
  PineCornerSprig,
} from '../../components/FestiveDecor';
import { Footer } from '../../components/Footer';
import { BackToTopButton } from '../../components/BackToTopButton';
import { ChristmasExhibitPdfButton } from '../../components/ChristmasExhibitPdfButton';
import { POST_CHRISTMAS_EVALUATION_URL } from '../../lib/constants/links';
import { loadPublicChristmasExhibitData } from '../../lib/exhibit/christmasExhibitServer';
import type { ExhibitGrantedKey } from '../../lib/exhibit/christmasExhibit';

export const instant = false;

export const metadata: Metadata = {
  title: 'Christmas 2026 Exhibit | Monito Monita 2026',
  description:
    "Monito Monita 2026 — The Gifts, The People, The Memories. A look back at our family's Christmas gift exchange in 2026.",
};

function getGrantedBadgeStyle(key: ExhibitGrantedKey): string {
  switch (key) {
    case 'granted':
      return 'bg-emerald-50 text-[#0f4c3a] border-emerald-200';
    case 'partially_granted':
    case 'in_progress':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'not_granted':
      return 'bg-rose-50 text-[#991b1b] border-rose-200';
    case 'not_applicable':
      return 'bg-stone-100 text-stone-700 border-stone-200';
    case 'pending':
    default:
      return 'bg-stone-100 text-stone-700 border-stone-200';
  }
}

function GrantedBadgeIcon({ statusKey }: { statusKey: ExhibitGrantedKey }) {
  if (statusKey === 'granted') {
    return <CheckCircle2 className="w-3.5 h-3.5 text-[#0f4c3a] shrink-0" aria-hidden="true" />;
  }
  if (statusKey === 'not_granted') {
    return <AlertCircle className="w-3.5 h-3.5 text-[#991b1b] shrink-0" aria-hidden="true" />;
  }
  return <Clock className="w-3.5 h-3.5 text-stone-500 shrink-0" aria-hidden="true" />;
}

export default async function ChristmasExhibitPage() {
  // Always read fresh live outcomes from the server without caching private state
  await connection();
  const exhibit = await loadPublicChristmasExhibitData();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2]">
      {/* Top Festive Announcement Bar */}
      <div className="bg-[#0f4c3a] text-amber-200 text-[11px] sm:text-xs py-1.5 px-3 sm:px-4 font-medium tracking-wide flex items-center justify-between overflow-hidden">
        <div className="flex items-center gap-1.5 sm:gap-2 mx-auto sm:mx-0 truncate">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">
            <strong>Monito Monita 2026</strong> • <strong>Christmas 2026 Exhibit</strong> •{' '}
            Family Gift Exchange Results
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-emerald-100 text-xs shrink-0">
          <span>Physical Draw Preserved</span>
          <span>•</span>
          <span className="text-amber-300 font-semibold">Pamilya Edition</span>
        </div>
      </div>

      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e5ded3] shadow-xs">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-3">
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

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/about"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-100 px-3 py-2 rounded-xl border border-stone-200 transition-colors whitespace-nowrap"
              >
                <Info className="w-3.5 h-3.5 text-[#0f4c3a]" />
                <span>About</span>
              </Link>
              <Link
                href="/rules"
                className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-100 px-3 py-2 rounded-xl border border-stone-200 transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-600" />
                <span>Rulebook</span>
              </Link>
              <Link
                href="/updates"
                className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-100 px-3 py-2 rounded-xl border border-stone-200 transition-colors whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5 text-[#0f4c3a]" />
                <span>Updates</span>
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 px-2.5 sm:px-3 py-2 rounded-xl border border-stone-200 transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Back to Main Menu</span>
                <span className="sm:hidden">Main Menu</span>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Exhibit Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
        {/* Celebratory, Restrained Exhibit Hero */}
        <section
          aria-labelledby="exhibit-heading"
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#0f4c3a] via-[#135643] to-[#0a3528] text-white p-6 sm:p-10 shadow-xl border border-emerald-900/40"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-amber-400 via-[#d97706] to-[#991b1b]"
          />

          <div className="relative z-10 space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-white/10 text-amber-200 text-xs font-semibold px-3.5 py-1.5 rounded-full border border-amber-300/30">
              <ParolStarIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Christmas 2026 Exhibit · Family Gift Exchange</span>
            </div>

            <div className="space-y-1.5">
              <h1
                id="exhibit-heading"
                className="text-3xl sm:text-4xl lg:text-[42px] font-black tracking-tight leading-tight text-white"
              >
                Monito Monita 2026
              </h1>
              <p className="text-base sm:text-xl font-semibold italic text-amber-200/95">
                The Gifts, The People, The Memories.
              </p>
            </div>

            <p className="text-emerald-50/90 text-sm sm:text-base leading-relaxed">
              A look back at our family&apos;s Christmas gift exchange in 2026.
            </p>

            <div className="pt-2">
              <ChristmasExhibitPdfButton variant="hero" />
              <p className="text-[11px] text-emerald-100/80 mt-2">
                Black-and-white US Letter portrait PDF designed to fit all {exhibit.totalParticipants}{' '}
                participants cleanly on a single page.
              </p>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -bottom-12 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl"
          />
        </section>

        {/* Concise Status Legend */}
        <section
          aria-label="Exhibit Status Legend"
          className="rounded-2xl bg-[#FFFDF9] border border-[#e6dac6] px-4 py-3.5 sm:px-6 sm:py-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-stone-700"
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-[#0f4c3a] border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Granted</span>
              </span>
              <span className="text-xs text-stone-600">The gift was successfully given.</span>
            </div>

            <div className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-[#0f4c3a] border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Paid</span>
              </span>
              <span className="text-xs text-stone-600">The excess amount was settled.</span>
            </div>
          </div>

          <span className="text-xs font-semibold text-stone-500 whitespace-nowrap tabular-nums">
            {exhibit.totalParticipants} Participants
          </span>
        </section>

        {/* Completed Gift Exchange Outcome Table (Desktop/Tablet) & Stacked Cards (Mobile) */}
        <section
          aria-labelledby="exhibit-roster-heading"
          className="relative overflow-hidden bg-white rounded-2xl sm:rounded-3xl border border-[#e5ded3] shadow-xs"
        >
          <PineCornerSprig
            flip
            className="pointer-events-none hidden sm:block absolute -top-1 -right-1 w-24 h-16 opacity-60"
          />

          <div className="px-5 py-4 sm:px-7 sm:py-5 border-b border-[#ebe3d6] bg-[#FFFDF9]/80">
            <h2
              id="exhibit-roster-heading"
              className="text-lg sm:text-xl font-black tracking-tight text-stone-900"
            >
              2026 Gift Exchange Outcomes
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              Every participant, who picked their gift, whether the gift was granted, and settled excess payment status.
            </p>
          </div>

          {/* Desktop & Tablet Table View (sm and above) */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse" data-testid="christmas-exhibit-table">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#e5ded3] text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-stone-600">
                  <th scope="col" className="py-3.5 pl-6 pr-3">
                    Recipient
                  </th>
                  <th scope="col" className="py-3.5 px-3">
                    Gift Picked By
                  </th>
                  <th scope="col" className="py-3.5 px-3">
                    Gift Granted
                  </th>
                  <th scope="col" className="py-3.5 pl-3 pr-6 text-right">
                    Excess Payment
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0eae0] text-sm">
                {exhibit.entries.map((entry, idx) => (
                  <tr
                    key={`${entry.recipientName}-${idx}`}
                    className={idx % 2 === 1 ? 'bg-[#FAF7F2]/45' : 'bg-white'}
                  >
                    <td className="py-3.5 pl-6 pr-3 font-extrabold text-stone-900">
                      {entry.recipientName}
                    </td>
                    <td className="py-3.5 px-3 font-semibold text-stone-700">
                      {entry.hasRecordedPicker ? (
                        entry.pickedByName
                      ) : (
                        <span className="text-stone-400 italic font-normal">
                          {entry.pickedByName}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border whitespace-nowrap ${getGrantedBadgeStyle(
                          entry.giftGrantedKey
                        )}`}
                      >
                        <GrantedBadgeIcon statusKey={entry.giftGrantedKey} />
                        <span>{entry.giftGrantedLabel}</span>
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-[#0f4c3a] border border-emerald-200 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0f4c3a] shrink-0" aria-hidden="true" />
                        <span>{entry.excessPaymentLabel}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List View (< 640px) — Zero horizontal scroll */}
          <div
            className="sm:hidden divide-y divide-[#ebe3d6]"
            data-testid="christmas-exhibit-mobile-list"
          >
            {exhibit.entries.map((entry, idx) => (
              <article
                key={`${entry.recipientName}-mobile-${idx}`}
                className={`p-4 space-y-2.5 ${idx % 2 === 1 ? 'bg-[#FAF7F2]/55' : 'bg-white'}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-extrabold text-stone-900 leading-snug">
                    {entry.recipientName}
                  </h3>
                  <span className="text-[11px] font-medium text-stone-500 shrink-0">
                    Recipient
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-stone-600">
                  <span className="text-stone-500">Gift Picked By</span>
                  <span
                    className={
                      entry.hasRecordedPicker
                        ? 'font-bold text-stone-900'
                        : 'italic text-stone-400'
                    }
                  >
                    {entry.pickedByName}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[11px] text-stone-500">Gift:</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${getGrantedBadgeStyle(
                        entry.giftGrantedKey
                      )}`}
                    >
                      <GrantedBadgeIcon statusKey={entry.giftGrantedKey} />
                      <span>{entry.giftGrantedLabel}</span>
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[11px] text-stone-500">Excess:</span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-[#0f4c3a] border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#0f4c3a] shrink-0" aria-hidden="true" />
                      <span>{entry.excessPaymentLabel}</span>
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Closing Keepsake Note, PDF Download & Evaluation */}
        <section className="rounded-2xl bg-[#FFFDF9] border border-[#e6dac6] p-5 sm:p-7 text-center space-y-4 shadow-2xs">
          <FestiveDivider />
          <p className="text-xs sm:text-sm text-stone-700 max-w-xl mx-auto leading-relaxed">
            Thank you to everyone who took part in Monito Monita 2026. This exhibit brings together
            our family&apos;s 2026 gift exchange results as a shared keepsake.
          </p>
          <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 pt-1">
            <ChristmasExhibitPdfButton variant="card" />
            <a
              href={POST_CHRISTMAS_EVALUATION_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs sm:text-sm font-bold shadow-2xs transition-colors"
            >
              <ClipboardList className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Post-Christmas Evaluation</span>
              <ArrowUpRight className="w-4 h-4 text-amber-700 shrink-0" />
            </a>
            <Link
              href="/?tab=catalog"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-[#dfd5c5] text-xs sm:text-sm font-bold shadow-2xs transition-colors"
            >
              <Gift className="w-4 h-4 text-[#0f4c3a] shrink-0" />
              <span>View Wishlists</span>
            </Link>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Main Menu</span>
          </Link>
          <BackToTopButton variant="inline" />
        </div>
      </main>

      <BackToTopButton variant="floating" />
      <Footer />
    </div>
  );
}
