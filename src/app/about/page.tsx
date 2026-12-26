import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  ExternalLink,
  FileDown,
  FileEdit,
  Gift,
  GraduationCap,
  Heart,
  History,
  Layers,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
  Activity,
} from 'lucide-react';
import {
  FestiveDivider,
  ParolStarIcon,
  PineCornerSprig,
} from '../../components/FestiveDecor';
import { Footer } from '../../components/Footer';
import { BackToTopButton } from '../../components/BackToTopButton';
import { SUBMISSION_DEADLINE_MONTH_DAY } from '../../lib/constants/deadline';

export const metadata: Metadata = {
  title: 'About Monito Monita 2026 | The Story Behind the Project',
  description:
    'The personal story behind Monito Monita 2026 — how a family Christmas spreadsheet evolved into a full-stack web application built to support a cherished tradition.',
};

interface FeatureItem {
  title: string;
  audience: 'Public' | 'Participants' | 'Automated' | 'Organizer-Only';
  description: string;
  highlights: string[];
  icon: React.ReactNode;
  accentClass: string;
  badgeClass: string;
}

const FEATURES: FeatureItem[] = [
  {
    title: 'Public Wishlist Catalog',
    audience: 'Public',
    description:
      'A central place for family members to browse everyone’s approved wishlists without digging through spreadsheet rows.',
    highlights: [
      'Search, filter by family group, and sort wishlists cleanly',
      'Switch between card, list, and table viewing layouts',
      'Inspect gift details, preferred variants, and shopping links',
    ],
    icon: <Gift className="w-5 h-5" />,
    accentClass: 'bg-emerald-50 text-[#0f4c3a] border-emerald-200/80',
    badgeClass: 'bg-emerald-50 text-[#0f4c3a] border-emerald-200',
  },
  {
    title: 'Wishlist Submission & Management',
    audience: 'Participants',
    description:
      'A guided form built so family members of different ages can share clear, accurate gift requests on any device.',
    highlights: [
      'Submit a new wishlist or update an existing one when editing is open',
      'Save drafts privately and resume later without losing progress',
      'Upload optional gift reference images alongside clear ₱500 budget calculations',
    ],
    icon: <FileEdit className="w-5 h-5" />,
    accentClass: 'bg-rose-50 text-[#991b1b] border-rose-200/80',
    badgeClass: 'bg-rose-50 text-[#991b1b] border-rose-200',
  },
  {
    title: 'Public Complete Wishlist PDF',
    audience: 'Public',
    description:
      'A printable, consolidated list of approved wishlists for family members who prefer an offline reference while shopping.',
    highlights: [
      'View or download a formatted summary of approved family wishlists',
      'Organized cleanly for phone viewing or printed reference',
      'Keeps private organizer notes and internal fields strictly excluded',
    ],
    icon: <FileDown className="w-5 h-5" />,
    accentClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
    badgeClass: 'bg-emerald-50 text-[#0f4c3a] border-emerald-200',
  },
  {
    title: 'Family Activity',
    audience: 'Public',
    description:
      'A lightweight, public log that keeps the excitement alive by showing recent wishlist activity.',
    highlights: [
      'Displays a simple timeline of recent wishlist submissions and edits',
      'Helps family members notice updates at a glance',
      'Designed to stay privacy-conscious without exposing private data',
    ],
    icon: <Activity className="w-5 h-5" />,
    accentClass: 'bg-emerald-50 text-[#0f4c3a] border-emerald-200/80',
    badgeClass: 'bg-emerald-50 text-[#0f4c3a] border-emerald-200',
  },
  {
    title: 'Email Notifications',
    audience: 'Automated',
    description:
      'Automated updates sent to selected family members whenever relevant wishlist changes happen.',
    highlights: [
      'Reduces manual follow-ups when wishlists are submitted or updated',
      'Sent server-side through Nodemailer and Gmail SMTP',
      'Privacy-conscious messages that avoid exposing private gift details',
    ],
    icon: <Mail className="w-5 h-5" />,
    accentClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  {
    title: 'Organizer Dashboard',
    audience: 'Organizer-Only',
    description:
      'A protected workspace reserved for family organizers to oversee submissions and keep records tidy.',
    highlights: [
      'Review submitted wishlists with filtering and participant sorting',
      'Maintain private organizer-only notes separate from public views',
      'Export structured summary reports in PDF and Excel formats',
    ],
    icon: <ShieldCheck className="w-5 h-5" />,
    accentClass: 'bg-stone-100 text-stone-800 border-stone-200',
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-300',
  },
  {
    title: 'Christmas Day Gift Tracker',
    audience: 'Organizer-Only',
    description:
      'A protected organizer tool created to support the actual Christmas Day gift exchange smoothly.',
    highlights: [
      'Tracks gift purchasing progress and fulfillment status privately',
      'Records picking, granting, and event-day notes in one structured view',
      'Keeps administrative coordination behind organizer access controls',
    ],
    icon: <ClipboardCheck className="w-5 h-5" />,
    accentClass: 'bg-stone-100 text-stone-800 border-stone-200',
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-300',
  },
];

interface TechItem {
  name: string;
  category: string;
  role: string;
}

const TECH_STACK: TechItem[] = [
  {
    name: 'Next.js',
    category: 'Full-Stack Framework',
    role: 'Powers App Router pages, server-side rendering, Server Actions, and API routes for exports and activity feeds.',
  },
  {
    name: 'React',
    category: 'UI Library',
    role: 'Drives interactive catalog views, responsive wishlist forms, modals, and stateful organizer tools.',
  },
  {
    name: 'TypeScript',
    category: 'Language',
    role: 'Enforces strong typing across participant records, wishlist payloads, and business logic to prevent subtle bugs.',
  },
  {
    name: 'Supabase',
    category: 'Backend Platform',
    role: 'Provides managed database connectivity and cloud storage for optional gift reference images.',
  },
  {
    name: 'PostgreSQL',
    category: 'Relational Database',
    role: 'Stores family groups, participant rosters, active wishlists, drafts, activity history, and protected organizer data.',
  },
  {
    name: 'Vercel',
    category: 'Hosting & Deployment',
    role: 'Hosts the live application with automatic builds and deployments triggered directly from repository updates.',
  },
  {
    name: 'GitHub',
    category: 'Version Control',
    role: 'Tracks source history, iterative fixes, and feature milestones across the full development lifecycle.',
  },
  {
    name: 'Nodemailer',
    category: 'Email Integration',
    role: 'Handles server-side email composition and delivery for wishlist submission and update notifications.',
  },
  {
    name: 'Gmail SMTP',
    category: 'Mail Transport',
    role: 'Delivers privacy-conscious automated notifications to designated family members without exposing gift details.',
  },
  {
    name: 'Antigravity',
    category: 'AI-Assisted Development',
    role: 'Used as a collaborative coding assistant alongside hands-on planning, debugging, testing, and manual review.',
  },
];

interface CourseConnection {
  course: string;
  focus: string;
  application: string;
}

const CS_COURSES: CourseConnection[] = [
  {
    course: 'Web Systems and Technologies 1',
    focus: 'HTML, CSS, JavaScript, and web fundamentals',
    application:
      'Gave me the foundation for semantic page structure, responsive layouts, accessible forms, and interactive behavior that works across phones and desktops.',
  },
  {
    course: 'Web Systems and Technologies 2',
    focus: 'Security, UI/UX, database integration, and practical web apps',
    application:
      'Sparked the confidence to start this project. Its project defense and lessons directly shaped how I handled organizer access boundaries, usability for non-technical relatives, and database-backed workflows.',
  },
  {
    course: 'Software Engineering 1 & 2',
    focus: 'Requirements, planning, software design, and development practices',
    application:
      'Helped me translate our family’s informal gift-exchange rules into clear requirements, phased features, version-controlled iterations, and maintainable modules.',
  },
  {
    course: 'Information Management',
    focus: 'Database design, SQL, and relational data',
    application:
      'Guided how I modeled participants, family groups, wishlists, drafts, and activity logs cleanly in PostgreSQL instead of flat, error-prone spreadsheet rows.',
  },
];

const BEYOND_CODE_LESSONS: string[] = [
  'Designing for actual users instead of assumptions — especially family members with different comfort levels around technology.',
  'Balancing usability and security so the site stays easy for relatives to open while keeping organizer tools and private notes protected.',
  'Handling real-world data and business rules, from the ₱500 budget cap and quantity totals to submission deadlines and temporary event closures.',
  'Testing on different devices, viewports, and browsers because most family members open links on their phones.',
  'Prioritizing reliability over unnecessary features — making sure browsing, saving drafts, and exporting PDFs work smoothly every time.',
  'Understanding that a good application does not need to be complicated to be genuinely useful.',
];

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2]">
      {/* Top Festive Announcement Bar — matches existing public pages */}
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
          <span>Physical Draw Preserved</span>
          <span>•</span>
          <span className="text-amber-300 font-semibold">About the Project</span>
        </div>
      </div>

      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#e5ded3] shadow-xs">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-3">
            {/* Brand Logo */}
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
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f4c3a] hover:text-white bg-emerald-50 hover:bg-[#0f4c3a] px-3 py-2 rounded-xl border border-emerald-200 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>2026 Exhibit</span>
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
                <span className="hidden sm:inline">Back to Catalog</span>
                <span className="sm:hidden">Catalog</span>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 sm:space-y-12">
        {/* 1. Opening Hook / Hero Section */}
        <section
          aria-labelledby="about-hero-heading"
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#0f4c3a] via-[#135643] to-[#0a3528] text-white p-6 sm:p-10 lg:p-12 shadow-xl border border-emerald-900/40"
        >
          {/* Subtle top gold-burgundy accent bar */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-amber-400 via-[#d97706] to-[#991b1b]"
          />

          <div className="relative z-10 space-y-5 max-w-3xl">
            <div className="inline-flex items-center gap-2 bg-white/10 text-amber-200 text-xs font-semibold px-3.5 py-1.5 rounded-full border border-amber-300/30">
              <ParolStarIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Personal Project Story · Monito Monita 2026</span>
            </div>

            <h1
              id="about-hero-heading"
              className="text-2xl sm:text-4xl lg:text-[42px] font-black tracking-tight leading-[1.15] text-white"
            >
              A family Christmas tradition, reimagined through technology.
            </h1>

            <p className="text-emerald-50/95 text-sm sm:text-base lg:text-lg leading-relaxed">
              What started as a simple idea to make our family&apos;s annual Monito Monita more
              organized became a months-long personal project and one of my most meaningful
              experiences as a Computer Science student.
            </p>

            <div className="pt-2 border-t border-emerald-800/70 space-y-3 text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
              <p>
                Monito Monita 2026 is a dedicated family gift-exchange platform I built to make
                submitting wishlists, browsing gift ideas, and preparing for Christmas Day simpler
                for everyone in our family.
              </p>
              <div className="flex items-start gap-2.5 bg-emerald-950/55 border border-emerald-800/80 rounded-xl p-3.5 sm:p-4 text-emerald-50">
                <Gift className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm leading-relaxed">
                  <strong className="text-amber-200">Keeping the heart of the tradition intact:</strong>{' '}
                  Our traditional physical <em>bunutan</em> (in-person name draw) remains part of
                  the celebration. This website was built to support the tradition behind the
                  scenes—never to replace it.
                </p>
              </div>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -bottom-12 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl"
          />
        </section>

        {/* 2. The Story Behind the Project */}
        <section
          aria-labelledby="the-story-heading"
          className="relative overflow-hidden bg-[#FFFDF9] rounded-2xl sm:rounded-3xl p-6 sm:p-9 border border-[#e6dac6] shadow-xs space-y-6"
        >
          <PineCornerSprig
            flip
            className="pointer-events-none hidden sm:block absolute -top-1 -right-1 w-24 h-16 opacity-75"
          />

          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#991b1b]">
              The Story
            </p>
            <h2
              id="the-story-heading"
              className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-stone-900"
            >
              Why I moved our family beyond Google Sheets
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-7 space-y-4 text-sm sm:text-[15px] text-stone-700 leading-relaxed">
              <p>
                Since <strong>2022</strong>, my family had been managing our annual Monito Monita
                through Google Sheets. At first, a shared spreadsheet got the job done—everyone
                could type in what they wanted and check the list before shopping.
              </p>
              <p>
                Over time, though, the spreadsheet became harder to manage. Entries could easily
                get disorganized, rows were occasionally overwritten by accident, and instructions
                around budgets or gift details were not always easy for everyone to follow—especially
                when viewed on a phone.
              </p>
              <p>
                I wanted to build something calmer, clearer, and more welcoming—something organized
                enough to prevent accidental mistakes, visually warm for the holidays, and simple
                enough for family members of different ages to navigate comfortably.
              </p>
              <p>
                That idea became much more concrete after I took{' '}
                <strong className="text-stone-900">Web Systems and Technologies 2</strong>. Going
                through our project defense and studying website development, security, UI/UX, and
                database integration made me curious about what I could design and ship on my own.
                So I decided to turn that curiosity into a real working application for my family.
              </p>
            </div>

            <aside className="lg:col-span-5 space-y-3.5">
              <div className="rounded-2xl bg-[#FAF6EE] border border-[#e5d9c5] p-5 space-y-3">
                <div className="flex items-center gap-2 text-[#0f4c3a] font-extrabold text-sm">
                  <Heart className="w-4 h-4 text-[#991b1b] shrink-0" />
                  <span>A Personal Project, Not an Assignment</span>
                </div>
                <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                  Monito Monita 2026 was not a school requirement, a client commission, or a graded
                  academic submission. It started purely from a real problem inside my own family,
                  personal curiosity, and the desire to put what I was learning into practice.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-[#e5ded3] p-5 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  From Spreadsheet to Platform
                </p>
                <ul className="space-y-2 text-xs sm:text-sm text-stone-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#0f4c3a] shrink-0 mt-0.5" />
                    <span>Guided forms instead of fragile spreadsheet rows</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#0f4c3a] shrink-0 mt-0.5" />
                    <span>Clear budget feedback instead of manual calculations</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#0f4c3a] shrink-0 mt-0.5" />
                    <span>Mobile-friendly browsing for relatives of all ages</span>
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        </section>

        {/* 3. The Project in Numbers */}
        <section aria-labelledby="by-the-numbers-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0f4c3a]">
                By the Numbers
              </p>
              <h2
                id="by-the-numbers-heading"
                className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-stone-900"
              >
                Built for our actual family exchange
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-stone-500">
              Real figures from Monito Monita 2026
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#e5ded3] shadow-xs flex flex-col justify-between space-y-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 text-[#0f4c3a] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-black tracking-tight text-stone-900 tabular-nums">
                  31
                </p>
                <p className="text-xs sm:text-sm font-semibold text-stone-600 mt-0.5">
                  Participants
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#e5ded3] shadow-xs flex flex-col justify-between space-y-2">
              <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200/80 text-[#991b1b] flex items-center justify-center">
                <Heart className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-black tracking-tight text-stone-900 tabular-nums">
                  11
                </p>
                <p className="text-xs sm:text-sm font-semibold text-stone-600 mt-0.5">
                  Family groups
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#e5ded3] shadow-xs flex flex-col justify-between space-y-2">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-700 flex items-center justify-center">
                <Gift className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-black tracking-tight text-stone-900 tabular-nums">
                  ₱500
                </p>
                <p className="text-xs sm:text-sm font-semibold text-stone-600 mt-0.5">
                  Gift budget
                </p>
              </div>
            </div>

            <div className="bg-gradient-to-br from-[#0f4c3a] to-[#0a3528] rounded-2xl p-5 sm:p-6 border border-emerald-900/50 shadow-xs text-white flex flex-col justify-between space-y-2">
              <div className="w-9 h-9 rounded-xl bg-white/10 border border-amber-300/30 text-amber-300 flex items-center justify-center">
                <ParolStarIcon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-black tracking-tight text-amber-200">
                  One
                </p>
                <p className="text-xs sm:text-sm font-semibold text-emerald-100 mt-0.5 leading-snug">
                  Shared family Christmas tradition
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. What the Website Offers */}
        <section aria-labelledby="inside-project-heading" className="space-y-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#991b1b]">
              Inside the Project
            </p>
            <h2
              id="inside-project-heading"
              className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-stone-900"
            >
              What the website offers
            </h2>
            <p className="text-sm sm:text-[15px] text-stone-600 leading-relaxed">
              Every part of the platform was built around how our family actually prepares for
              Christmas—separating public browsing from protected organizer workflows.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {FEATURES.map((feature) => (
              <article
                key={feature.title}
                className="bg-white rounded-2xl p-5 sm:p-6 border border-[#e5ded3] shadow-xs flex flex-col justify-between gap-4 hover:border-[#d5c8b5] transition-colors"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${feature.accentClass}`}
                    >
                      {feature.icon}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border whitespace-nowrap ${feature.badgeClass}`}
                    >
                      {feature.audience === 'Organizer-Only' && (
                        <Lock className="w-3 h-3 shrink-0" />
                      )}
                      <span>{feature.audience}</span>
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-base sm:text-lg font-extrabold text-stone-900 tracking-tight">
                      {feature.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>

                  <ul className="space-y-1.5 pt-1 text-xs sm:text-sm text-stone-700">
                    {feature.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0 mt-1.5"
                        />
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>

          <div className="rounded-2xl bg-[#FAF6EE] border border-[#e5d9c5] px-4 py-3.5 sm:px-5 sm:py-4 flex items-start gap-3 text-xs sm:text-sm text-stone-700">
            <Lock className="w-4 h-4 text-[#0f4c3a] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-stone-900">Privacy &amp; access separation:</strong> The
              Organizer Dashboard and Christmas Day Gift Tracker are protected, organizer-only
              tools. Public pages only display approved wishlist details and sanitized activity
              updates, keeping private notes and fulfillment records out of public view.
            </p>
          </div>
        </section>

        {/* 5. Technology and Development */}
        <section
          aria-labelledby="built-with-heading"
          className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-9 border border-[#e5ded3] shadow-xs space-y-6"
        >
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0f4c3a]">
              Built With
            </p>
            <h2
              id="built-with-heading"
              className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-stone-900"
            >
              Technology and development workflow
            </h2>
            <p className="text-sm sm:text-[15px] text-stone-600 leading-relaxed">
              I chose a modern, practical stack so the site stays fast on mobile connections, easy
              to deploy as improvements come up, and dependable when the whole family is using it.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {TECH_STACK.map((tech) => (
              <div
                key={tech.name}
                className="rounded-xl bg-[#FAF7F2]/80 border border-[#ebe3d6] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm sm:text-base font-extrabold text-stone-900">
                    {tech.name}
                  </h3>
                  <span className="text-[11px] font-semibold text-[#0f4c3a] bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full whitespace-nowrap">
                    {tech.category}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">{tech.role}</p>
              </div>
            ))}
          </div>

          {/* Honest note on AI-assisted workflow */}
          <div className="rounded-2xl bg-[#FFFDF9] border border-amber-200/90 p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-stone-900 font-extrabold text-sm">
              <Code2 className="w-4 h-4 text-amber-700 shrink-0" />
              <span>How AI-Assisted Development Fit Into the Workflow</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
              AI-assisted development with <strong>Antigravity</strong> was part of how I built
              this project—especially for accelerating implementation, exploring cleaner patterns,
              and troubleshooting tricky edge cases. Still, the application was not automatically
              generated or handed off to AI to decide everything on its own. Every stage required
              planning around our family&apos;s real rules, making design and security decisions,
              debugging issues, testing across devices, reviewing changes carefully, and shipping
              continuous improvements as needs evolved.
            </p>
          </div>
        </section>

        {/* 6. What I Learned */}
        <section aria-labelledby="what-i-learned-heading" className="space-y-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#991b1b]">
              What I Learned
            </p>
            <h2
              id="what-i-learned-heading"
              className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-stone-900"
            >
              Connecting Computer Science classes to a real family app
            </h2>
            <p className="text-sm sm:text-[15px] text-stone-600 leading-relaxed">
              Building something for real people changed how I look at what we study in class.
              Concepts that once felt theoretical suddenly mattered the moment relatives started
              opening the link on their phones.
            </p>
          </div>

          {/* CS Course Connections */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CS_COURSES.map((item) => (
              <div
                key={item.course}
                className="bg-white rounded-2xl p-5 sm:p-6 border border-[#e5ded3] shadow-xs space-y-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 text-[#0f4c3a] flex items-center justify-center shrink-0 mt-0.5">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-extrabold text-stone-900 leading-snug">
                      {item.course}
                    </h3>
                    <p className="text-xs font-semibold text-amber-800 mt-0.5">{item.focus}</p>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  {item.application}
                </p>
              </div>
            ))}
          </div>

          {/* Lessons Beyond Programming */}
          <div className="bg-[#FFFDF9] rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-[#e6dac6] shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200/80 text-[#991b1b] flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-stone-900">
                  Lessons beyond writing code
                </h3>
                <p className="text-xs text-stone-500">
                  What shipping for real users taught me along the way
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {BEYOND_CODE_LESSONS.map((lesson) => (
                <div
                  key={lesson}
                  className="flex items-start gap-2.5 bg-white rounded-xl p-3.5 sm:p-4 border border-[#ebe3d6]"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#0f4c3a] shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">{lesson}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. A Personal Reflection & Looking Ahead */}
        <section
          aria-labelledby="reflection-heading"
          className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-9 border border-[#e5ded3] shadow-xs space-y-5"
        >
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0f4c3a]">
              Looking Ahead
            </p>
            <h2
              id="reflection-heading"
              className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-stone-900"
            >
              A personal reflection
            </h2>
          </div>

          <blockquote className="rounded-2xl bg-gradient-to-r from-[#FAF6EE] via-[#FDF9F0] to-emerald-50/60 border-l-4 border-[#0f4c3a] px-5 py-4 sm:px-6 sm:py-5">
            <p className="text-base sm:text-lg font-extrabold text-stone-900 leading-snug">
              &ldquo;The most meaningful part of this project is knowing that it is actually being
              used by the people I built it for.&rdquo;
            </p>
          </blockquote>

          <div className="space-y-4 text-sm sm:text-[15px] text-stone-700 leading-relaxed">
            <p>
              Working on Monito Monita 2026 gave me the chance to take concepts from my Computer
              Science classes, solve a practical problem inside my own family, and experience the
              real responsibility of maintaining a live application—where small bugs, unclear
              wording, or broken layouts affect real people trying to get something done.
            </p>
            <p>
              It is still an evolving project rather than a finished product. There is always room
              to refine the experience, polish details, and learn from how our family uses it each
              season.
            </p>
            <p>
              Looking ahead, I hope to keep improving it for future Christmas celebrations—and
              potentially adapt the same core ideas for student clubs, organizations, friend
              groups, and other communities that run their own gift exchanges. It began with my
              family, but the lessons and ideas behind it can help other groups too.
            </p>
          </div>
        </section>

        {/* 8. Closing Section & Verified Links */}
        <section
          aria-labelledby="closing-heading"
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-b from-[#FFFDF8] via-[#FDF9F0] to-[#FAF4E8] border border-[#e6dac6] p-6 sm:p-10 text-center shadow-xs space-y-5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#0f4c3a] via-[#d97706] to-[#991b1b]"
          />

          <div className="space-y-3 max-w-2xl mx-auto">
            <FestiveDivider />
            <h2
              id="closing-heading"
              className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-stone-900 leading-snug"
            >
              Built for family. Inspired by learning. Made to make a tradition a little easier.
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Explore the rest of the platform to see the family wishlist catalog, read how our
              annual gift exchange works, follow the project&apos;s development milestones, or view
              the source repository.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
            >
              <Gift className="w-4 h-4 text-amber-200 shrink-0" />
              <span>Wishlist Catalog</span>
            </Link>

            <Link
              href="/rules"
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-[#dfd5c5] text-xs sm:text-sm font-bold shadow-2xs transition-colors"
            >
              <BookOpen className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Official Rulebook</span>
            </Link>

            <Link
              href="/updates"
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-[#dfd5c5] text-xs sm:text-sm font-bold shadow-2xs transition-colors"
            >
              <History className="w-4 h-4 text-[#0f4c3a] shrink-0" />
              <span>Updates &amp; Change History</span>
            </Link>

            <a
              href="https://github.com/lebbeusryansantos/monito-monita-2026"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-bold shadow-2xs transition-colors"
            >
              <Code2 className="w-4 h-4 text-amber-300 shrink-0" />
              <span>GitHub Repository</span>
              <ArrowUpRight className="w-4 h-4 text-amber-300 shrink-0" />
            </a>
          </div>

          <p className="text-[11px] text-stone-500 pt-1">
            Source code is publicly available on{' '}
            <a
              href="https://github.com/lebbeusryansantos/monito-monita-2026"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-[#0f4c3a] hover:underline underline-offset-2"
            >
              <span>github.com/lebbeusryansantos/monito-monita-2026</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </p>
        </section>

        {/* Bottom Back-to-Main & Back-to-Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Wishlist Catalog</span>
          </Link>
          <BackToTopButton variant="inline" />
        </div>
      </main>

      <BackToTopButton variant="floating" />
      <Footer />
    </div>
  );
}
