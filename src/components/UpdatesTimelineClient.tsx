'use client';

import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  PlusCircle,
  RefreshCw,
  Wrench,
  ArrowUpCircle,
  MinusCircle,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Hammer,
  Search,
  X,
} from 'lucide-react';
import {
  CHANGELOG_CATEGORY_META,
  ChangelogCategory,
  ChangelogEntry,
} from '../data/changelog';

interface UpdatesTimelineClientProps {
  entries: ChangelogEntry[];
}

const ALL_CATEGORIES: ChangelogCategory[] = ['added', 'changed', 'improved', 'fixed', 'removed'];

function CategoryIcon({ category }: { category: ChangelogCategory }) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (category) {
    case 'added':
      return <PlusCircle className={`${cls} text-emerald-700`} />;
    case 'changed':
      return <RefreshCw className={`${cls} text-amber-700`} />;
    case 'improved':
      return <ArrowUpCircle className={`${cls} text-sky-700`} />;
    case 'fixed':
      return <Wrench className={`${cls} text-rose-700`} />;
    case 'removed':
      return <MinusCircle className={`${cls} text-stone-600`} />;
  }
}

export const UpdatesTimelineClient: React.FC<UpdatesTimelineClientProps> = ({ entries }) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | ChangelogCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  // Expand the 4 most recent milestones by default; older detailed entries can be expanded anytime
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    entries.forEach((entry, idx) => {
      initial[entry.id] = idx < 4;
    });
    return initial;
  });

  const latestEntryId = entries[0]?.id;

  const categoryItemCounts = useMemo(() => {
    const counts: Record<ChangelogCategory, number> = {
      added: 0,
      changed: 0,
      improved: 0,
      fixed: 0,
      removed: 0,
    };
    entries.forEach((entry) => {
      entry.changes.forEach((c) => {
        counts[c.category] += 1;
      });
    });
    return counts;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return entries
      .map((entry) => {
        const matchingChanges = entry.changes.filter((item) => {
          const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
          const matchesQuery =
            !q ||
            entry.title.toLowerCase().includes(q) ||
            entry.summary.toLowerCase().includes(q) ||
            entry.dateLabel.toLowerCase().includes(q) ||
            (entry.phaseLabel && entry.phaseLabel.toLowerCase().includes(q)) ||
            item.title.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q);
          return matchesCat && matchesQuery;
        });

        if (matchingChanges.length === 0) return null;
        return {
          ...entry,
          changes: matchingChanges,
        };
      })
      .filter((entry): entry is ChangelogEntry => entry !== null);
  }, [entries, selectedCategory, searchQuery]);

  // Group filtered entries by month while preserving newest-first order
  const groupedByMonth = useMemo(() => {
    const groups: { month: string; items: ChangelogEntry[] }[] = [];
    for (const entry of filteredEntries) {
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.month === entry.monthGroup) {
        lastGroup.items.push(entry);
      } else {
        groups.push({ month: entry.monthGroup, items: [entry] });
      }
    }
    return groups;
  }, [filteredEntries]);

  const isFiltering = selectedCategory !== 'all' || searchQuery.trim().length > 0;

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setAllExpanded = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    entries.forEach((entry) => {
      next[entry.id] = expand;
    });
    setExpandedIds(next);
  };

  const allCurrentlyExpanded =
    filteredEntries.length > 0 &&
    filteredEntries.every((entry) => isFiltering || expandedIds[entry.id]);

  return (
    <div className="space-y-6">
      {/* Filter & Search Bar */}
      <section
        aria-label="Filter updates"
        className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e5ded3] shadow-xs space-y-3.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Search input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search updates (e.g. deadline, Kahit Ano, photos, PDF, Leah)..."
              aria-label="Search updates and change history"
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-stone-200 bg-[#FAF7F2] text-xs sm:text-sm text-stone-800 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]/30 focus:border-[#0f4c3a] focus:bg-white transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Expand / Collapse all toggle */}
          {!isFiltering && (
            <button
              type="button"
              onClick={() => setAllExpanded(!allCurrentlyExpanded)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 transition-colors cursor-pointer shrink-0"
            >
              {allCurrentlyExpanded ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Collapse Details</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Expand All Details</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#0f4c3a] text-white border-[#0f4c3a] shadow-2xs'
                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
          >
            All Updates ({entries.length})
          </button>

          {ALL_CATEGORIES.map((category) => {
            const meta = CHANGELOG_CATEGORY_META[category];
            const isActive = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                    : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${isActive ? 'bg-amber-300' : meta.dotClass}`}
                />
                <span>{meta.label}</span>
                <span className={`text-[11px] ${isActive ? 'text-stone-300' : 'text-stone-400'}`}>
                  ({categoryItemCounts[category]})
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Timeline Content */}
      {groupedByMonth.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center border border-[#e5ded3] space-y-2">
          <p className="text-sm font-bold text-stone-800">No matching updates found</p>
          <p className="text-xs text-stone-500">
            Try clearing your search or selecting &ldquo;All Updates&rdquo; to view the full timeline.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
            }}
            className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0f4c3a] text-white text-xs font-bold hover:bg-[#0a3528] transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByMonth.map((group) => (
            <section key={group.month} aria-label={group.month} className="space-y-4">
              {/* Month Heading Divider */}
              <div className="flex items-center gap-3">
                <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-[#0f4c3a] whitespace-nowrap">
                  {group.month}
                </h2>
                <div className="h-px flex-1 bg-[#e5ded3]" />
                <span className="text-[11px] font-semibold text-stone-500 whitespace-nowrap">
                  {group.items.length} {group.items.length === 1 ? 'milestone' : 'milestones'}
                </span>
              </div>

              {/* Vertical Timeline List */}
              <div className="relative pl-5 sm:pl-7 space-y-4 before:content-[''] before:absolute before:left-[7px] sm:before:left-[11px] before:top-3 before:bottom-3 before:w-0.5 before:bg-[#e5ded3]">
                {group.items.map((entry) => {
                  const isLatest = entry.id === latestEntryId;
                  const isExpanded = isFiltering || Boolean(expandedIds[entry.id]);

                  // Unique categories present in this milestone for compact header pills
                  const uniqueCategories = Array.from(
                    new Set(entry.changes.map((c) => c.category))
                  );

                  return (
                    <article
                      key={entry.id}
                      className={`relative bg-white rounded-2xl border shadow-xs transition-shadow hover:shadow-sm ${
                        isLatest
                          ? 'border-emerald-300 ring-1 ring-emerald-200/70'
                          : 'border-[#e5ded3]'
                      }`}
                    >
                      {/* Timeline Node Dot */}
                      <span
                        aria-hidden="true"
                        className={`absolute -left-[19px] sm:-left-[23px] top-6 w-3.5 h-3.5 rounded-full border-2 border-[#FAF7F2] ${
                          isLatest
                            ? 'bg-[#0f4c3a] ring-4 ring-emerald-100'
                            : entry.dateStatus === 'released'
                              ? 'bg-emerald-600'
                              : 'bg-amber-500'
                        }`}
                      />

                      <div className="p-4 sm:p-6 space-y-3">
                        {/* Meta Row: Date + Released/Development Badge + Latest Badge + Phase */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <time className="text-xs font-extrabold text-stone-900">
                              {entry.dateLabel}
                            </time>

                            {entry.dateStatus === 'released' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                                <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />
                                <span>Released</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-stone-100 text-stone-700 border border-stone-300">
                                <Hammer className="w-3 h-3 text-stone-500 shrink-0" />
                                <span>Development milestone</span>
                              </span>
                            )}

                            {isLatest && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                <Sparkles className="w-3 h-3 text-amber-700 shrink-0" />
                                <span>Latest Update</span>
                              </span>
                            )}

                            {entry.phaseLabel && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-[#FAF7F2] text-stone-600 border border-[#e5ded3]">
                                {entry.phaseLabel}
                              </span>
                            )}
                          </div>

                          {/* Expand/Collapse trigger */}
                          {!isFiltering && (
                            <button
                              type="button"
                              onClick={() => toggleExpand(entry.id)}
                              aria-expanded={isExpanded}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0f4c3a] hover:text-[#0a3528] px-2 py-1 rounded-lg hover:bg-emerald-50 transition-colors cursor-pointer"
                            >
                              <span>{isExpanded ? 'Hide details' : `Show details (${entry.changes.length})`}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>

                        {/* Title & Summary */}
                        <div className="space-y-1">
                          <h3 className="text-base sm:text-lg font-extrabold text-stone-900 tracking-tight">
                            {entry.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                            {entry.summary}
                          </p>
                        </div>

                        {/* Compact category summary pills when collapsed */}
                        {!isExpanded && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {uniqueCategories.map((cat) => {
                              const meta = CHANGELOG_CATEGORY_META[cat];
                              return (
                                <span
                                  key={cat}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${meta.badgeClass}`}
                                >
                                  {meta.label}
                                </span>
                              );
                            })}
                          </div>
                        )}

                        {/* Detailed Categorized Items */}
                        {isExpanded && (
                          <ul className="pt-2 border-t border-stone-100 space-y-2.5">
                            {entry.changes.map((item, idx) => {
                              const meta = CHANGELOG_CATEGORY_META[item.category];
                              return (
                                <li
                                  key={`${entry.id}-${idx}`}
                                  className="flex flex-col sm:flex-row sm:items-start gap-2 bg-[#FAF7F2]/80 rounded-xl p-3 border border-[#e5ded3]/80"
                                >
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border self-start shrink-0 sm:mt-0.5 ${meta.badgeClass}`}
                                  >
                                    <CategoryIcon category={item.category} />
                                    <span>{meta.label}</span>
                                  </span>
                                  <div className="space-y-0.5 min-w-0">
                                    <p className="text-xs sm:text-sm font-bold text-stone-900">
                                      {item.title}
                                    </p>
                                    <p className="text-xs text-stone-600 leading-relaxed">
                                      {item.description}
                                    </p>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
