'use client';

import React, { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';

interface BackToTopButtonProps {
  variant?: 'inline' | 'section' | 'floating';
  className?: string;
  label?: string;
  showAfter?: number;
}

export const BackToTopButton: React.FC<BackToTopButtonProps> = ({
  variant = 'section',
  className = '',
  label = 'Back to top',
  showAfter = 400,
}) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (variant !== 'floating') return;
    const handleScroll = () => {
      setIsVisible(window.scrollY > showAfter);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [variant, showAfter]);

  const scrollToTop = () => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  if (variant === 'floating') {
    if (!isVisible) return null;
    return (
      <button
        type="button"
        onClick={scrollToTop}
        className={`fixed bottom-6 right-6 z-40 px-3.5 py-2.5 bg-[#0f4c3a]/95 hover:bg-[#0a3528] text-white rounded-full shadow-lg hover:shadow-2xl transition-all duration-300 flex items-center gap-2 text-xs font-bold active:scale-95 border border-amber-300/40 backdrop-blur-xs cursor-pointer group ${className}`}
        aria-label="Scroll smoothly back to the top of the page"
        title="Scroll back to top"
      >
        <ArrowUp className="w-4 h-4 text-amber-300 group-hover:-translate-y-0.5 transition-transform" />
        <span className="hidden sm:inline text-amber-100 font-semibold">{label}</span>
      </button>
    );
  }

  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={scrollToTop}
        className={`px-4 py-3 font-bold text-xs sm:text-sm rounded-xl transition-all border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 shadow-xs hover:shadow-md flex items-center justify-center gap-1.5 cursor-pointer ${className}`}
        aria-label="Scroll smoothly back to the top of the page"
        title="Scroll back to top"
      >
        <ArrowUp className="w-4 h-4 text-stone-600" />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <div className={`flex justify-center pt-8 pb-4 ${className}`}>
      <button
        type="button"
        onClick={scrollToTop}
        className="px-5 py-2.5 bg-white hover:bg-stone-100 text-stone-700 hover:text-stone-900 border border-stone-300 rounded-full text-xs font-bold transition-all shadow-xs hover:shadow-md flex items-center gap-2 cursor-pointer active:scale-95"
        aria-label="Scroll smoothly back to the top of the page"
        title="Scroll back to top"
      >
        <ArrowUp className="w-4 h-4 text-[#0f4c3a]" />
        <span>{label}</span>
      </button>
    </div>
  );
};
