import type { Metadata, Viewport } from 'next';
import { Outfit } from 'next/font/google';
import './globals.css';

const outfit = Outfit({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-outfit',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#0f4c3a',
};

export const metadata: Metadata = {
  title: 'Monito Monita 2026 | Family Gift Exchange',
  description:
    'Official wishlist management platform for the annual family Christmas Monito Monita. Single-choice wishlists, ₱500 budget tracking, and December 20, 2026 submission deadline.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${outfit.variable} h-full`}>
      <body className="min-h-full flex flex-col font-sans antialiased text-stone-800 bg-[#FAF7F2] overflow-x-hidden selection:bg-amber-200 selection:text-stone-900">
        {children}
      </body>
    </html>
  );
}
