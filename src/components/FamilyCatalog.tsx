'use client';

import React, { useState, useMemo } from 'react';
import { Search, Filter, Sparkles, Gift, Users, AlertCircle } from 'lucide-react';
import { Participant, FamilyGroup, WishlistItem } from '../types';
import { GiftCard } from './GiftCard';
import { GiftDetailModal } from './GiftDetailModal';

interface FamilyCatalogProps {
  participants: Participant[];
  groups: FamilyGroup[];
  onOpenSubmitWishlist: () => void;
}

export const FamilyCatalog: React.FC<FamilyCatalogProps> = ({
  participants,
  groups,
  onOpenSubmitWishlist,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [activeModalData, setActiveModalData] = useState<{
    participant: Participant;
    item: WishlistItem;
  } | null>(null);

  // Extract catalog items: An item is visible if it is approved, OR if it is an edit with a previousApprovedVersion
  const catalogEntries = useMemo(() => {
    const list: { participant: Participant; item: WishlistItem }[] = [];

    participants.forEach((p) => {
      if (!p.activeWishlist) return;

      if (p.activeWishlist.status === 'approved') {
        list.push({ participant: p, item: p.activeWishlist });
      } else if (p.activeWishlist.previousApprovedVersion) {
        // Version continuity guarantee: Family sees previously approved version while edit is pending
        list.push({
          participant: p,
          item: p.activeWishlist.previousApprovedVersion as WishlistItem,
        });
      }
    });

    return list;
  }, [participants]);

  // Filtering by search & family group
  const filteredEntries = useMemo(() => {
    return catalogEntries.filter(({ participant, item }) => {
      const matchesGroup =
        selectedGroup === 'all' || participant.groupId === selectedGroup;

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        participant.name.toLowerCase().includes(q) ||
        participant.groupName.toLowerCase().includes(q) ||
        item.giftName.toLowerCase().includes(q) ||
        (item.specifications && item.specifications.toLowerCase().includes(q));

      return matchesGroup && matchesSearch;
    });
  }, [catalogEntries, selectedGroup, searchQuery]);

  // Quick stats
  const totalApproved = catalogEntries.length;
  const itemsWithExcess = catalogEntries.filter((e) => e.item.excess > 0).length;

  return (
    <div className="space-y-6">
      {/* Festive Hero Greeting */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#0f4c3a] via-[#145a46] to-[#0a3528] text-white p-6 sm:p-10 shadow-xl border border-emerald-900/40">
        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 bg-amber-400/20 text-amber-200 text-xs font-bold px-3 py-1 rounded-full border border-amber-400/30">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Maligayang Pasko! Official 2026 Gift Gallery</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight font-sans">
            Family Wishlist Catalog
          </h1>
          <p className="text-emerald-100/90 text-sm sm:text-base leading-relaxed">
            Browse approved gift requests across all {groups.length} family groups. Each gift has a subsidized budget of <strong>₱500.00</strong>. Any excess is shouldered by the recipient on Revelation Day!
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-medium text-emerald-200">
            <span className="flex items-center gap-1.5 bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-800">
              <Gift className="w-4 h-4 text-amber-300" />
              <strong>{totalApproved}</strong> Wishlists Approved & Live
            </span>
            <span className="flex items-center gap-1.5 bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-800">
              <Users className="w-4 h-4 text-amber-300" />
              <strong>{itemsWithExcess}</strong> Items have excess to be shouldered
            </span>
          </div>
        </div>

        {/* Decorative background glow */}
        <div className="absolute -right-10 -bottom-10 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Search & Group Filters Bar */}
      <div className="bg-white rounded-2xl p-4 shadow-xs border border-[#e8e2d8] space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          {/* Search Input */}
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by participant, gift name, or specs..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-200 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] focus:border-transparent text-sm bg-stone-50/50"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-600"
              >
                Clear
              </button>
            )}
          </div>

          <button
            onClick={onOpenSubmitWishlist}
            className="w-full sm:w-auto px-4 py-2.5 bg-[#991b1b] hover:bg-[#7f1d1d] text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
          >
            <Gift className="w-4 h-4" />
            <span>Submit or Edit My Wishlist</span>
          </button>
        </div>

        {/* Family Group Filter Pills */}
        <div className="border-t border-stone-100 pt-3">
          <div className="flex items-center gap-2 mb-2 text-xs font-bold text-stone-500 uppercase tracking-wider">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter by Family Group ({groups.length} Groups):</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setSelectedGroup('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                selectedGroup === 'all'
                  ? 'bg-[#0f4c3a] text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              All Groups ({catalogEntries.length})
            </button>
            {groups.map((group) => {
              const countInGroup = catalogEntries.filter(
                (e) => e.participant.groupId === group.id
              ).length;
              return (
                <button
                  key={group.id}
                  onClick={() => setSelectedGroup(group.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    selectedGroup === group.id
                      ? 'bg-[#0f4c3a] text-white shadow-xs'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {group.name} ({countInGroup})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Grid of Wishlist Cards */}
      {filteredEntries.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredEntries.map(({ participant, item }) => (
            <GiftCard
              key={`${participant.id}-${item.id}`}
              participant={participant}
              item={item}
              onClick={() => setActiveModalData({ participant, item })}
            />
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-stone-300 space-y-4 max-w-md mx-auto">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
            {catalogEntries.length === 0 ? <Gift className="w-8 h-8" /> : <AlertCircle className="w-8 h-8" />}
          </div>
          <div>
            <h3 className="text-lg font-bold text-stone-800">
              {catalogEntries.length === 0 ? 'The 2026 Gift Exchange is Ready!' : 'No Wishlists Found'}
            </h3>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              {catalogEntries.length === 0
                ? 'No family wishlists have been submitted and approved yet. If you are a registered participant, click "Submit or Edit My Wishlist" above to make your request!'
                : 'No approved wishlists matched your current search or group filter. Try adjusting your query.'}
            </p>
          </div>
          {catalogEntries.length > 0 ? (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedGroup('all');
              }}
              className="px-4 py-2 bg-stone-800 text-white rounded-lg text-xs font-semibold hover:bg-stone-900 transition-colors"
            >
              Reset Filters
            </button>
          ) : (
            <button
              onClick={onOpenSubmitWishlist}
              className="px-5 py-2.5 bg-[#991b1b] hover:bg-[#7f1d1d] text-white rounded-xl text-xs font-bold transition-all shadow-sm inline-flex items-center gap-2"
            >
              <Gift className="w-4 h-4" />
              <span>Submit My Wishlist</span>
            </button>
          )}
        </div>
      )}

      {/* Modal Dialog */}
      {activeModalData && (
        <GiftDetailModal
          isOpen={!!activeModalData}
          onClose={() => setActiveModalData(null)}
          participant={activeModalData.participant}
          item={activeModalData.item}
        />
      )}
    </div>
  );
};
