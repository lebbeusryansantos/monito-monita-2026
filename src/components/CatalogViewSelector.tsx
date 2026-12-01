'use client';

import React, { useSyncExternalStore } from 'react';
import { LayoutGrid, List, Table2 } from 'lucide-react';

export type CatalogViewMode = 'grid' | 'list' | 'table';

const VIEW_MODE_STORAGE_KEY = 'mm_catalog_view_mode';
const VALID_VIEW_MODES: readonly CatalogViewMode[] = ['grid', 'list', 'table'];

let memoryViewMode: CatalogViewMode = 'grid';
const listeners = new Set<() => void>();

function isCatalogViewMode(value: unknown): value is CatalogViewMode {
  return typeof value === 'string' && (VALID_VIEW_MODES as readonly string[]).includes(value);
}

function readStoredViewMode(): CatalogViewMode {
  if (typeof window === 'undefined') return 'grid';
  try {
    const raw = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (isCatalogViewMode(raw)) {
      memoryViewMode = raw;
      return raw;
    }
  } catch {
    // Fallback to in-memory preference when localStorage is unavailable
  }
  return memoryViewMode;
}

export function setStoredCatalogViewMode(mode: CatalogViewMode): void {
  if (!isCatalogViewMode(mode)) return;
  memoryViewMode = mode;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Safe fallback in restricted/private browser sessions
    }
  }
  listeners.forEach((listener) => listener());
}

function subscribeViewMode(callback: () => void): () => void {
  listeners.add(callback);
  if (typeof window === 'undefined') {
    return () => {
      listeners.delete(callback);
    };
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key === VIEW_MODE_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', handleStorage);
  };
}

const getServerViewMode = (): CatalogViewMode => 'grid';

/**
 * Hydration-safe hook for the Family Catalog view mode.
 * Defaults to 'grid' on SSR and first visit; safely remembers user choice in localStorage.
 */
export function useCatalogViewMode(): [CatalogViewMode, (mode: CatalogViewMode) => void] {
  const mode = useSyncExternalStore(subscribeViewMode, readStoredViewMode, getServerViewMode);
  return [mode, setStoredCatalogViewMode];
}

interface CatalogViewSelectorProps {
  viewMode: CatalogViewMode;
  onChange: (mode: CatalogViewMode) => void;
}

const VIEW_OPTIONS: {
  mode: CatalogViewMode;
  label: string;
  ariaLabel: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { mode: 'grid', label: 'Grid', ariaLabel: 'Grid view (cards)', Icon: LayoutGrid },
  { mode: 'list', label: 'List', ariaLabel: 'List view (compact rows)', Icon: List },
  { mode: 'table', label: 'Table', ariaLabel: 'Table view (overview)', Icon: Table2 },
];

export const CatalogViewSelector: React.FC<CatalogViewSelectorProps> = ({ viewMode, onChange }) => {
  return (
    <div
      role="group"
      aria-label="Catalog display view"
      className="inline-flex items-center bg-stone-100 p-1 rounded-xl border border-stone-200 shrink-0"
    >
      {VIEW_OPTIONS.map(({ mode, label, ariaLabel, Icon }) => {
        const isActive = viewMode === mode;
        return (
          <button
            key={mode}
            type="button"
            onClick={() => onChange(mode)}
            aria-pressed={isActive}
            aria-label={ariaLabel}
            title={ariaLabel}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a] focus-visible:ring-offset-1 ${
              isActive
                ? 'bg-[#0f4c3a] text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900 hover:bg-white/80'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
};
