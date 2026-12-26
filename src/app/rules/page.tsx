import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  Gift,
  Sparkles,
  Clock,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ShieldCheck,
  Receipt,
  Tag,
  Users,
  Heart,
  History,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { Footer } from '../../components/Footer';
import { BackToTopButton } from '../../components/BackToTopButton';
import {
  SUBMISSION_DEADLINE_SHORT_DATE,
} from '../../lib/constants/deadline';

export const metadata: Metadata = {
  title: 'Monito Monita 2026 Rulebook | Official Rules & Guidelines',
  description:
    'Official rules and guidelines for Monito Monita 2026 Christmas Gift Exchange. ₱500 budget, single-choice wishlist, Kahit Ano rules, and December 11 deadline.',
};

export default function RulesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2]">
      {/* Top Festive Announcement Bar — scrolls away so sticky header stays compact */}
      <div className="bg-[#0f4c3a] text-amber-200 text-[11px] sm:text-xs py-1.5 px-3 sm:px-4 font-medium tracking-wide flex items-center justify-between overflow-hidden">
        <div className="flex items-center gap-1.5 sm:gap-2 mx-auto sm:mx-0 truncate">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">
            <strong>Monito Monita 2026</strong> • Cap: <strong>₱500</strong> • Revelation: <strong>Dec 25</strong>
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-emerald-100 text-xs shrink-0">
          <span>Physical Draw Preserved</span>
          <span>•</span>
          <span className="text-amber-300 font-semibold">Official Rulebook</span>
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

            {/* Quick Actions */}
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
                <Sparkles className="w-3.5 h-3.5 text-[#0f4c3a]" />
                <span>About</span>
              </Link>
              <Link
                href="/updates"
                className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-white hover:bg-stone-100 px-3 py-2 rounded-xl border border-stone-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5 text-[#0f4c3a]" />
                <span>Updates</span>
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 px-3 py-2 rounded-xl border border-stone-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Catalog</span>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 sm:space-y-10">
        {/* Hero Section */}
        <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-[#0f4c3a] via-[#145a46] to-[#0a3528] text-white p-6 sm:p-10 shadow-xl border border-emerald-900/40 space-y-4">
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 bg-amber-400/20 text-amber-200 text-xs font-bold px-3 py-1 rounded-full border border-amber-400/30">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Official 2026 Family Guide</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight font-sans">
              Monito Monita 2026 Rulebook
            </h1>
            <p className="text-emerald-100/90 text-sm sm:text-base leading-relaxed italic max-w-2xl">
              &ldquo;The same family traditions and gift-exchange rules continue. The website is simply our new way of organizing everyone&apos;s wishes.&rdquo;
            </p>
          </div>

          {/* Quick Highlight Anchors */}
          <div className="relative z-10 pt-3 border-t border-emerald-800/60 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="bg-emerald-950/60 p-2.5 rounded-xl border border-emerald-800">
              <span className="text-[10px] text-amber-300 font-bold block uppercase tracking-wider">Budget</span>
              <strong className="text-white text-sm">₱500.00</strong>
              <span className="text-[10px] text-emerald-200 block">Subsidized Cap</span>
            </div>
            <div className="bg-emerald-950/60 p-2.5 rounded-xl border border-emerald-800">
              <span className="text-[10px] text-amber-300 font-bold block uppercase tracking-wider">Format</span>
              <strong className="text-white text-sm">1 Gift Option</strong>
              <span className="text-[10px] text-emerald-200 block">No 3 choices</span>
            </div>
            <div className="bg-emerald-950/60 p-2.5 rounded-xl border border-emerald-800">
              <span className="text-[10px] text-amber-300 font-bold block uppercase tracking-wider">Deadline</span>
              <strong className="text-white text-sm">{SUBMISSION_DEADLINE_SHORT_DATE}</strong>
              <span className="text-[10px] text-emerald-200 block">11:59 PM PHT</span>
            </div>
            <div className="bg-emerald-950/60 p-2.5 rounded-xl border border-emerald-800">
              <span className="text-[10px] text-amber-300 font-bold block uppercase tracking-wider">Step 6 Rule</span>
              <strong className="text-white text-sm">Required</strong>
              <span className="text-[10px] text-emerald-200 block">Enter N/A if none</span>
            </div>
          </div>

          <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        </div>

        {/* Intro Message */}
        <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#e5ded3] shadow-xs space-y-3 leading-relaxed text-sm sm:text-base text-stone-700">
          <p>
            Welcome to <strong>Monito Monita 2026</strong>! This year, we will be using a dedicated website instead of our previous Google Sheets system. The goal is to make submitting, viewing, and managing everyone&apos;s wishlists easier, more organized, and less prone to accidental changes.
          </p>
          <p>
            Please read these guidelines carefully. Everyone is expected to understand and follow them, whether you are submitting your own wishlist or helping another family member.
          </p>
        </section>

        {/* Section 1: Introducing the Website */}
        <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#e5ded3] shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0f4c3a] flex items-center justify-center font-bold text-sm shrink-0">
              1
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
              Introducing the Website
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            Starting in 2026, the official Monito Monita website will replace Google Sheets as our main platform for submitting and viewing gift requests.
          </p>
          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            Upon visiting the website, you will see the family gift catalog, where submitted wishlists can be viewed. You can also submit a new wishlist or edit an existing one, subject to the rules below.
          </p>
          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            The website includes safeguards such as participant selection, agreement checkboxes, and an edit-confirmation dialog. These measures are intended to help prevent mistakes and unauthorized changes. However, they do not eliminate every possibility of human error.
          </p>

          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-2">
            <span className="text-xs font-bold text-amber-900 block uppercase tracking-wide">
              Please Remember:
            </span>
            <ul className="space-y-1.5 text-xs text-amber-950 leading-relaxed pl-1">
              <li className="flex items-start gap-2">
                <span className="text-amber-700 font-bold">•</span>
                <span>Always select the correct participant before submitting or editing a wishlist.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-amber-700 font-bold">•</span>
                <span>Do not edit another person&apos;s wishlist without their knowledge and permission.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-amber-700 font-bold">•</span>
                <span>If you are submitting or editing on behalf of someone else, make sure the information reflects what that person actually wants.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-amber-700 font-bold">•</span>
                <span>You are responsible for checking the information before submitting it.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-amber-700 font-bold">•</span>
                <span>Report any technical problems, incorrect information, or suspicious changes to the organizers immediately.</span>
              </li>
            </ul>
          </div>

          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            The website currently does not have an email notification feature. Announcements and important reminders will continue to be communicated through our usual family channels.
          </p>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            The website is designed to be simple and easy to use. Please avoid experimenting with other participants&apos; entries or making changes just to see what happens.
          </p>
        </section>

        {/* Section 2: Submitting Your Wishlist */}
        <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#e5ded3] shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0f4c3a] flex items-center justify-center font-bold text-sm shrink-0">
              2
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
              Submitting Your Wishlist
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            A wishlist may be submitted by the receiver or by a family representative assisting them.
          </p>
          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            Please provide accurate and complete information. Before submitting, review the gift name, specifications, price, quantity, and additional requests.
          </p>

          {/* One gift request only */}
          <div className="bg-[#FAF7F2] p-4 rounded-xl border border-[#E7E0D5] space-y-2">
            <h3 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-[#991b1b]" />
              <span>One Gift Request Only</span>
            </h3>
            <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
              As agreed since 2024, each participant is allowed <strong>ONE GIFT OPTION ONLY</strong>, instead of three.
            </p>
            <ul className="space-y-1 text-xs text-stone-600 leading-relaxed pl-1">
              <li className="flex items-start gap-2">
                <span className="text-[#0f4c3a] font-bold">•</span>
                <span>Submit only one desired gift.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#0f4c3a] font-bold">•</span>
                <span>Do not list alternative gifts as additional options.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#0f4c3a] font-bold">•</span>
                <span>Choose something you genuinely want and that is reasonably available within the event&apos;s budget.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-[#0f4c3a] font-bold">•</span>
                <span>If you change your mind, use the website&apos;s editing feature instead of submitting another wishlist.</span>
              </li>
            </ul>
          </div>

          {/* Required Information */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-stone-900">Required Information</h3>
            <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
              For a regular gift request, the website will ask for the following:
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-stone-700">
              <li className="bg-stone-50 p-2.5 rounded-lg border border-stone-200">
                <strong>Gift Name:</strong> The specific item you want.
              </li>
              <li className="bg-stone-50 p-2.5 rounded-lg border border-stone-200">
                <strong>Specifications:</strong> Preferred color, size, model, or brand.
              </li>
              <li className="bg-stone-50 p-2.5 rounded-lg border border-stone-200">
                <strong>Procurement:</strong> Shop, mall, or web link when applicable.
              </li>
              <li className="bg-stone-50 p-2.5 rounded-lg border border-stone-200">
                <strong>Price &amp; Quantity:</strong> Estimated unit price in PHP and count.
              </li>
            </ul>
          </div>

          {/* Step 6 Callout */}
          <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 text-xs text-amber-950 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Step 6: Any other requests? is required for everyone.</span>
            </div>
            <p className="leading-relaxed">
              If you have nothing else to add, enter <strong>N/A</strong>. Do not leave this field blank or bypass this requirement.
            </p>
          </div>

          <div className="pt-2">
            <h3 className="text-sm font-bold text-stone-900">Agreement Before Submission</h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed mt-1">
              Before submitting, you must agree that the information is correct and that you understand the event rules. This agreement is not just a formality; it reminds everyone that the person submitting the wishlist is responsible for the accuracy of the entries.
            </p>
          </div>
        </section>

        {/* Section 3: Editing Your Wishlist */}
        <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#e5ded3] shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0f4c3a] flex items-center justify-center font-bold text-sm shrink-0">
              3
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
              Editing Your Wishlist
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            After submitting, you may still edit your wishlist if you made a mistake or changed your mind. However, please consider your decision carefully:
          </p>
          <ul className="space-y-1.5 text-xs text-stone-600 leading-relaxed pl-1">
            <li className="flex items-start gap-2">
              <span className="text-[#0f4c3a] font-bold">•</span>
              <span>Editing replaces your previous gift request with the newly submitted version.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#0f4c3a] font-bold">•</span>
              <span>Your previous gift request will no longer be the active wishlist.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#0f4c3a] font-bold">•</span>
              <span>If you want to return to your original choice, you must manually enter it again.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#0f4c3a] font-bold">•</span>
              <span>Changes to the gift, specifications, price, quantity, or other details will be visible to the family as an <strong>EDITED</strong> wishlist.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#0f4c3a] font-bold">•</span>
              <span>The website records edit acknowledgments for organizer reference.</span>
            </li>
          </ul>

          <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 space-y-2 text-xs text-stone-700">
            <strong className="text-stone-900 block">Edit Confirmation Dialog:</strong>
            <p className="leading-relaxed">
              Before editing, the website asks you to confirm whether you are the participant editing your own wishlist, or editing on that participant&apos;s behalf. This is an acknowledgment, not a substitute for permission. If you are assisting another person, obtain their approval first.
            </p>
            <p className="leading-relaxed font-semibold text-stone-900">
              Please avoid unnecessary edits. Once a buyer has started purchasing a gift, changing your wishlist may cause confusion, additional expenses, or delays.
            </p>
          </div>
        </section>

        {/* Section 4: The "Kahit Ano" Option */}
        <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#e5ded3] shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0f4c3a] flex items-center justify-center font-bold text-sm shrink-0">
              4
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
              The &ldquo;Kahit Ano&rdquo; Option
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            Not everyone has a specific gift in mind. If you are happy to receive any suitable gift, you may select <strong>Kahit Ano</strong>. This option leaves the gift selection to your buyer, subject to the event&apos;s budget and general guidelines.
          </p>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2 text-xs text-emerald-950">
            <span className="font-bold text-emerald-900 block uppercase tracking-wide">
              When Kahit Ano Is Selected:
            </span>
            <ul className="space-y-1.5 leading-relaxed pl-1">
              <li className="flex items-start gap-2">
                <span className="text-emerald-700 font-bold">•</span>
                <span>The gift request is automatically set to <strong>Kahit ano</strong>.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-700 font-bold">•</span>
                <span>The budget is fixed at <strong>₱500.00</strong> (fully subsidized, ₱0.00 excess).</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-700 font-bold">•</span>
                <span>The quantity is automatically fixed at <strong>1</strong>.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-700 font-bold">•</span>
                <span>Price and quantity inputs are disabled because these values are already established.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-700 font-bold">•</span>
                <span>You do not need to provide a specific product, store, or purchase link.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-700 font-bold">•</span>
                <span>You must still complete <strong>Step 6: Any other requests?</strong> (e.g. preferences like &ldquo;something blue&rdquo;, &ldquo;practical for kitchen&rdquo;, or &ldquo;N/A&rdquo;).</span>
              </li>
            </ul>
          </div>

          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            Kahit Ano does not mean the buyer is required to purchase something expensive or extravagant. The buyer should choose a reasonable, appropriate gift within the ₱500 budget and is not expected to exceed it.
          </p>
        </section>

        {/* Section 5: Budget, Total Cost, and Excess Payment */}
        <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#e5ded3] shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0f4c3a] flex items-center justify-center font-bold text-sm shrink-0">
              5
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
              Budget, Total Cost, and Excess Payment
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            The subsidized gift budget is <strong>₱500 per participant</strong>. For regular gift requests, the website automatically calculates:
          </p>

          <div className="bg-stone-50 p-3.5 rounded-xl border border-stone-200 text-xs font-mono text-stone-800 space-y-1 text-center sm:text-left">
            <div>Total Cost = Unit Price × Quantity</div>
            <div>Estimated Excess = Amount exceeding ₱500</div>
          </div>

          {/* Table Example */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border border-stone-200 rounded-xl overflow-hidden">
              <thead className="bg-stone-100 text-stone-700 uppercase font-bold text-[10px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                <tr>
                  <td className="py-2 px-3 text-stone-700">Unit Price</td>
                  <td className="py-2 px-3 text-right font-medium">₱600.00</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-stone-700">Quantity</td>
                  <td className="py-2 px-3 text-right font-medium">1</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-stone-700">Estimated Total Cost</td>
                  <td className="py-2 px-3 text-right font-bold text-stone-900">₱600.00</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-stone-700">Subsidized Budget</td>
                  <td className="py-2 px-3 text-right font-medium text-emerald-800">₱500.00</td>
                </tr>
                <tr className="bg-amber-50/60 font-bold">
                  <td className="py-2 px-3 text-amber-950">Estimated Excess</td>
                  <td className="py-2 px-3 text-right text-amber-900">₱100.00</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Vouchers and Discounts Clause */}
          <div className="bg-emerald-50/80 border border-emerald-300 rounded-xl p-4 space-y-2 text-xs text-emerald-950">
            <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
              <Receipt className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Vouchers, Discounts, and the Final Purchase Receipt:</span>
            </div>
            <p className="leading-relaxed">
              Buyers are encouraged to take advantage of legitimate vouchers, discounts, and promotions. For example, a gift listed at ₱600 may be purchased for ₱300 after a valid voucher. In this case, the receiver does not need to pay an excess because the actual purchase price is below the ₱500 budget.
            </p>
            <p className="leading-relaxed font-bold text-emerald-950">
              The final purchase receipt is the official reference for excess payment.
            </p>
            <ul className="space-y-1 text-[11px] leading-relaxed pl-1 text-emerald-900">
              <li>• The receiver&apos;s excess is based on the actual amount paid, not simply the listed price.</li>
              <li>• If the final purchase price is ₱500 or less, there is no excess to pay.</li>
              <li>• If the final purchase price exceeds ₱500, the receiver pays the actual difference.</li>
              <li>• Buyers should keep the receipt or proof of purchase and communicate the final amount.</li>
            </ul>
          </div>
        </section>

        {/* Section 6: Submission Deadline and Late Entries */}
        <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#e5ded3] shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0f4c3a] flex items-center justify-center font-bold text-sm shrink-0">
              6
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
              Submission Deadline and Late Entries
            </h2>
          </div>

          <div className="bg-amber-100/70 border border-amber-300 rounded-xl p-4 text-xs text-amber-950 space-y-1 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1.5 font-black text-amber-950 text-sm">
              <Clock className="w-4 h-4 text-amber-800 shrink-0" />
              <span>Official Deadline: Friday, December 11, 2026, at 11:59 PM (Philippine Time)</span>
            </div>
            <p className="leading-relaxed">
              A live countdown is displayed on the website to help everyone keep track of the remaining time.
            </p>
          </div>

          <div className="space-y-2 text-xs sm:text-sm text-stone-700 leading-relaxed">
            <h3 className="font-bold text-stone-900">What Happens After the Deadline?</h3>
            <p>
              The website will remain accessible, and late submissions will still be accepted. However, they will be visibly marked as <strong>LATE</strong> using an understated, considerate badge.
            </p>
            <ul className="space-y-1 text-xs text-stone-600 pl-1">
              <li>• Submitting late does not excuse you from participating in the exchange.</li>
              <li>• Late submissions make it harder for your buyer to purchase and prepare your gift on time.</li>
              <li>• The organizers cannot guarantee that late requests will be fulfilled exactly as desired.</li>
            </ul>
          </div>

          <div className="space-y-2 text-xs sm:text-sm text-stone-700 leading-relaxed pt-1">
            <h3 className="font-bold text-stone-900">Editing After the Deadline</h3>
            <p>
              An edit to an already submitted, on-time wishlist does <strong>not</strong> rewrite its submission date or make its original submission late. It will be marked as <strong>EDITED</strong> while preserving its on-time status. If a wishlist was submitted late and subsequently edited, both <strong>LATE</strong> and <strong>EDITED</strong> will appear.
            </p>
          </div>
        </section>

        {/* Section 7: On Christmas Day */}
        <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#e5ded3] shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0f4c3a] flex items-center justify-center font-bold text-sm shrink-0">
              7
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
              On Christmas Day
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            On the day of the gift exchange (Revelation Day, December 25), participants must give <strong>three (3) clues</strong> before revealing the person they picked.
          </p>
          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            Please make the clues fun, thoughtful, and appropriate. Avoid giving away the person&apos;s identity immediately!
          </p>

          <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 space-y-2 text-xs text-stone-700">
            <strong className="text-stone-900 block">Gifts That Cannot Be Delivered on Time:</strong>
            <p className="leading-relaxed">
              If unexpected shipping delays or inventory issues occur and your gift cannot arrive on Christmas Day:
            </p>
            <ul className="space-y-1 text-stone-600 pl-1">
              <li>• Inform your receiver as soon as possible.</li>
              <li>• Explain the situation honestly and provide an estimated delivery date when available.</li>
              <li>• Make sure the gift is delivered as soon as reasonably possible. Please do not leave your recipient wondering!</li>
            </ul>
          </div>

          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            The organizers will prepare official PDF and Excel reference copies of the family wishlists for coordination and gift preparation.
          </p>
        </section>

        {/* Section 8: Excess Payment and Settlement */}
        <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#e5ded3] shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0f4c3a] flex items-center justify-center font-bold text-sm shrink-0">
              8
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
              Excess Payment and Settlement
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            If the final purchase price exceeds the ₱500 subsidized budget, the receiver must pay the applicable excess to the buyer.
          </p>

          <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 space-y-2 text-xs text-stone-700">
            <strong className="text-stone-900 block">Examples of Receipt Settlement:</strong>
            <ul className="space-y-1.5 leading-relaxed pl-1 text-stone-600">
              <li>• If the gift costs <strong>₱650</strong> and no discount is applied, the receiver pays <strong>₱150</strong>.</li>
              <li>• If the same gift is purchased for <strong>₱450</strong> after a discount, there is <strong>₱0 excess</strong> to pay.</li>
              <li>• If a gift originally listed at <strong>₱700</strong> is purchased for <strong>₱550</strong> after a voucher, the receiver pays only <strong>₱50</strong>.</li>
            </ul>
          </div>

          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            Receivers are expected to settle their excess promptly upon handover. Handle payments respectfully—the purpose is simply to settle the actual difference, not create friction.
          </p>
        </section>

        {/* Section 9: General Conduct and Responsibilities */}
        <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#e5ded3] shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0f4c3a] flex items-center justify-center font-bold text-sm shrink-0">
              9
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
              General Conduct and Responsibilities
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            Everyone is expected to cooperate and help make the event enjoyable. Please observe these eight core guidelines:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <strong className="text-stone-900 block mb-0.5">1. Be Honest</strong>
              <span className="text-stone-600">Provide accurate wishlist information and honest pricing.</span>
            </div>
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <strong className="text-stone-900 block mb-0.5">2. Be Considerate</strong>
              <span className="text-stone-600">Remember someone is spending time and effort to prepare your gift.</span>
            </div>
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <strong className="text-stone-900 block mb-0.5">3. Be Realistic</strong>
              <span className="text-stone-600">Choose gifts that are reasonably available within the ₱500 budget.</span>
            </div>
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <strong className="text-stone-900 block mb-0.5">4. Be Responsible</strong>
              <span className="text-stone-600">Review your wishlist before submitting; avoid unnecessary edits.</span>
            </div>
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <strong className="text-stone-900 block mb-0.5">5. Respect Privacy</strong>
              <span className="text-stone-600">Do not edit another participant&apos;s wishlist without proper permission.</span>
            </div>
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <strong className="text-stone-900 block mb-0.5">6. Communicate</strong>
              <span className="text-stone-600">Inform your buyer or the organizers about important delays or changes.</span>
            </div>
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <strong className="text-stone-900 block mb-0.5">7. Follow the Deadline</strong>
              <span className="text-stone-600">Submit on or before Friday, Dec 11, 2026, 11:59 PM PHT.</span>
            </div>
            <div className="bg-stone-50 p-3 rounded-xl border border-stone-200">
              <strong className="text-stone-900 block mb-0.5">8. Cooperate with Organizers</strong>
              <span className="text-stone-600">Follow reasonable instructions to keep the exchange smooth and fun.</span>
            </div>
          </div>
        </section>

        {/* Section 10: Future Website Improvements */}
        <section className="bg-white rounded-2xl p-5 sm:p-7 border border-[#e5ded3] shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-stone-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#0f4c3a] flex items-center justify-center font-bold text-sm shrink-0">
              10
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
              Future Website Improvements
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
            The website will continue to be improved as needed. Some additional features may be introduced after the initial release.
          </p>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            Please remember that proposed improvements (such as automatic email notifications) are not guaranteed to be available immediately. Until an official announcement is made, follow the rules and instructions currently displayed on the website and communicated by the organizers.
          </p>
        </section>

        {/* Final Reminder Banner */}
        <section className="bg-gradient-to-r from-amber-100 via-amber-50 to-emerald-50 rounded-2xl p-6 sm:p-8 border border-amber-200 text-center space-y-3 shadow-xs">
          <Heart className="w-8 h-8 text-[#991b1b] mx-auto animate-pulse" />
          <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
            Final Reminder
          </h2>
          <p className="text-xs sm:text-sm text-stone-700 max-w-xl mx-auto leading-relaxed">
            Monito Monita is a cherished family tradition. The website is simply a tool to help us organize it better. Everyone is expected to do their part: submit on time, provide accurate information, respect the budget, communicate properly, and be considerate of the person preparing their gift.
          </p>
          <div className="pt-2">
            <span className="text-sm sm:text-base font-black text-[#0f4c3a] block">
              Happy Monito Monita 2026! 🎄
            </span>
          </div>
        </section>

        {/* Back to Top Section Button */}
        <BackToTopButton variant="section" className="!pt-2 !pb-2" />

        {/* Bottom Navigation Buttons */}
        <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 pt-2 pb-6">
          <Link
            href="/"
            className="w-full sm:w-auto px-6 py-3 bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs sm:text-sm font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer text-center"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Main Menu</span>
          </Link>
          <Link
            href="/?tab=submit"
            className="w-full sm:w-auto px-6 py-3 bg-white hover:bg-stone-50 text-stone-800 text-xs sm:text-sm font-bold rounded-xl transition-all border border-stone-300 shadow-xs flex items-center justify-center gap-2 cursor-pointer text-center"
          >
            <Gift className="w-4 h-4 text-[#991b1b]" />
            <span>Submit or Edit My Wishlist</span>
          </Link>
          <Link
            href="/christmas-exhibit"
            className="w-full sm:w-auto px-6 py-3 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs sm:text-sm font-bold rounded-xl transition-all border border-amber-300 shadow-xs flex items-center justify-center gap-2 cursor-pointer text-center"
          >
            <Sparkles className="w-4 h-4 text-amber-700" />
            <span>Christmas 2026 Exhibit</span>
          </Link>
        </div>
      </main>

      {/* Floating Back to Top Button */}
      <BackToTopButton variant="floating" />

      {/* Reusable Footer */}
      <Footer />
    </div>
  );
}

