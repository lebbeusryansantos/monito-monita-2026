'use client';

import React, { useState } from 'react';
import { Printer, Loader2, X } from 'lucide-react';

interface ChristmasExhibitPdfButtonProps {
  variant?: 'hero' | 'card';
}

export const ChristmasExhibitPdfButton: React.FC<ChristmasExhibitPdfButtonProps> = ({
  variant = 'hero',
}) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/christmas-exhibit/pdf', {
        method: 'GET',
        cache: 'no-store',
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(
          payload?.message ||
            'Could not generate the Christmas 2026 Exhibit PDF right now. Please try again.'
        );
      }

      let filename = 'Monito_Monita_2026_Christmas_Exhibit.pdf';
      const disposition = res.headers.get('Content-Disposition');
      if (disposition) {
        const match = disposition.match(/filename="?([^"]+)"?/);
        if (match && match[1]) {
          filename = match[1];
        }
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not generate the Christmas 2026 Exhibit PDF right now. Please try again.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const buttonClasses =
    variant === 'hero'
      ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-white hover:bg-amber-50 disabled:bg-stone-300 text-stone-900 font-bold text-xs sm:text-sm shadow-sm border border-amber-200/80 transition-colors cursor-pointer disabled:cursor-not-allowed'
      : 'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:bg-stone-300 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors cursor-pointer disabled:cursor-not-allowed';

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleDownload}
        disabled={isDownloading}
        data-testid="download-christmas-exhibit-pdf-btn"
        className={buttonClasses}
      >
        {isDownloading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>Preparing One-Page Exhibit PDF...</span>
          </>
        ) : (
          <>
            <Printer className="w-4 h-4 shrink-0" />
            <span>Download Christmas 2026 Exhibit (One-Page PDF)</span>
          </>
        )}
      </button>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs text-amber-950 flex items-center justify-between gap-2 max-w-md"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss PDF error"
            className="text-amber-800 hover:text-amber-950 font-bold cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
