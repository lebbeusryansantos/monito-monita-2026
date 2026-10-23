import type { Metadata } from 'next';
import { Outfit } from 'next/font/google';
import './globals.css';

const outfit = Outfit({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-outfit',
});

export const metadata: Metadata = {
  title: 'Monito Monita 2026 | Family Gift Exchange',
  description:
    'Official wishlist management platform for the annual family Christmas Monito Monita. Verified PIN submissions, organizer approval, and ₱500 budget tracking.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${outfit.variable} h-full`}>
      <body className="min-h-full flex flex-col font-sans antialiased text-stone-800 bg-[#FAF7F2]">
        {children}
      </body>
    </html>
  );
}
