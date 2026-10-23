'use client';

import React, { useState, useEffect } from 'react';
import {
  Gift,
  Sparkles,
  Calculator,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Tag,
  ArrowLeft,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { Participant, WishlistItem } from '../types';

interface WishlistFormProps {
  participant: Participant;
  onSaveWishlist: (updatedItem: WishlistItem) => void;
  onBackToCatalog: () => void;
  onLogout: () => void;
}

export const WishlistForm: React.FC<WishlistFormProps> = ({
  participant,
  onSaveWishlist,
  onBackToCatalog,
  onLogout,
}) => {
  const existing = participant.activeWishlist;

  const [isSurprise, setIsSurprise] = useState<boolean>(existing?.isSurprise ?? false);
  const [giftName, setGiftName] = useState<string>(existing?.giftName ?? '');
  const [unitPrice, setUnitPrice] = useState<string>(
    existing ? existing.unitPrice.toString() : '500'
  );
  const [quantity, setQuantity] = useState<number>(existing?.quantity ?? 1);
  const [specifications, setSpecifications] = useState<string>(
    existing?.specifications ?? ''
  );
  const [procurementSource, setProcurementSource] = useState<string>(
    existing?.procurementSource ?? ''
  );
  const [imageUrl, setImageUrl] = useState<string>(existing?.imageUrl ?? '');
  const [notes, setNotes] = useState<string>(existing?.notes ?? '');

  // UI state
  const [submittedFeedback, setSubmittedFeedback] = useState<boolean>(false);
  const [validationErrors, setValidationErrors] = useState<{ [key: string]: string }>({});

  // Calculations per README formula:
  // Total cost = unit price * quantity
  // Excess = max(0, total cost - ₱500)
  const parsedPrice = parseFloat(unitPrice);
  const isValidPrice = !isNaN(parsedPrice) && parsedPrice >= 0;
  const totalCost = isValidPrice ? parsedPrice * quantity : 0;
  const excess = isValidPrice ? Math.max(0, totalCost - 500) : 0;

  // Handle Surprise Clause Toggle
  const handleToggleSurprise = (checked: boolean) => {
    setIsSurprise(checked);
    if (checked && (!giftName || giftName.trim() === '')) {
      setGiftName('Surprise / Kahit Ano');
      if (!unitPrice || unitPrice === '0') setUnitPrice('500');
    }
  };

  // Validation
  const validateForm = () => {
    const errors: { [key: string]: string } = {};

    if (!giftName.trim()) {
      errors.giftName = 'Gift name is required. (Or select Surprise / Kahit Ano)';
    }

    if (!unitPrice || isNaN(parsedPrice) || parsedPrice < 0) {
      errors.unitPrice = 'Valid price is required per README fiscal rules. Cannot be empty or negative.';
    }

    if (quantity < 1) {
      errors.quantity = 'Quantity must be at least 1.';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    // Preserve previous approved snapshot if this is an edit to an already approved wishlist
    let previousApproved = existing?.previousApprovedVersion;
    if (existing?.status === 'approved') {
      previousApproved = {
        id: existing.id,
        participantId: existing.participantId,
        giftName: existing.giftName,
        unitPrice: existing.unitPrice,
        quantity: existing.quantity,
        totalCost: existing.totalCost,
        excess: existing.excess,
        isSurprise: existing.isSurprise,
        notes: existing.notes,
        specifications: existing.specifications,
        procurementSource: existing.procurementSource,
        imageUrl: existing.imageUrl,
        status: 'approved',
        submittedAt: existing.submittedAt,
      };
    }

    const updatedItem: WishlistItem = {
      id: existing?.id ?? `w-${participant.id}-${Date.now()}`,
      participantId: participant.id,
      giftName: giftName.trim(),
      unitPrice: parsedPrice,
      quantity,
      totalCost,
      excess,
      isSurprise,
      specifications: specifications.trim() || undefined,
      procurementSource: procurementSource.trim() || undefined,
      imageUrl: imageUrl.trim() || undefined,
      notes: notes.trim() || undefined,
      status: 'pending', // Submissions/edits go to pending review
      submittedAt: new Date().toISOString(),
      previousApprovedVersion: previousApproved,
    };

    onSaveWishlist(updatedItem);
    setSubmittedFeedback(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Top Participant Navigation Strip */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBackToCatalog}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-white px-3 py-1.5 rounded-lg border border-stone-200 transition-colors shadow-2xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Family Catalog</span>
        </button>

        <button
          onClick={onLogout}
          className="text-xs text-stone-500 hover:text-rose-700 underline"
        >
          Switch Participant (Sign Out)
        </button>
      </div>

      {/* Participant Identity Card */}
      <div className="bg-white rounded-2xl p-5 border border-[#e5ded3] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
            {participant.groupName}
          </span>
          <h1 className="text-2xl font-black text-stone-900 mt-1">
            {participant.name}'s Wishlist Request
          </h1>
          <p className="text-xs text-stone-500">
            Single active request allocated. Subsidized limit: ₱500.00.
          </p>
        </div>

        {/* Current Approval Status Badge */}
        <div className="sm:text-right">
          <span className="text-[11px] text-stone-400 font-medium block">Current Status</span>
          {existing?.status === 'approved' && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" /> Approved & Public
            </span>
          )}
          {existing?.status === 'pending' && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
              <Clock className="w-3.5 h-3.5" /> Pending Organizer Approval
            </span>
          )}
          {existing?.status === 'rejected' && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
              <AlertTriangle className="w-3.5 h-3.5" /> Action Required (Rejected)
            </span>
          )}
          {!existing && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-stone-100 text-stone-700 border border-stone-300">
              Not Yet Submitted
            </span>
          )}
        </div>
      </div>

      {/* Version Continuity Banner (If an edit has a previous approved version) */}
      {existing?.status === 'pending' && existing?.previousApprovedVersion && (
        <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 text-xs text-sky-900 flex items-start gap-3">
          <RotateCcw className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-sky-950 block">
              Version Continuity Active:
            </span>
            <p className="leading-relaxed">
              You submitted a revision for "<strong>{existing.giftName}</strong>". While under organizer review, your previous approved wishlist ("<strong>{existing.previousApprovedVersion.giftName}</strong>") remains publicly visible in the family catalog so your secret donor is never left without a valid wishlist!
            </p>
          </div>
        </div>
      )}

      {/* Rejection Notice Banner */}
      {existing?.status === 'rejected' && existing?.rejectionReason && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-rose-950 block">Organizer Rejection Note:</span>
            <p className="leading-relaxed">{existing.rejectionReason}</p>
            <p className="text-[11px] text-rose-700 font-medium pt-1">
              Please revise the details below and re-submit for review.
            </p>
          </div>
        </div>
      )}

      {/* Success Feedback Banner after prototype submit */}
      {submittedFeedback && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 text-xs text-emerald-900 flex items-start gap-3 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-emerald-950 block">
              Submission Sent for Organizer Approval!
            </span>
            <p className="leading-relaxed">
              Your wishlist request has been forwarded to the Head Organizer review queue. Per Rule #3, it will appear in the official family catalog once verified.
            </p>
          </div>
        </div>
      )}

      {/* Main Wishlist Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 sm:p-8 border border-[#e5ded3] shadow-md space-y-6">
        {/* Surprise Clause Switch */}
        <div className="bg-[#FAF7F2] p-4 rounded-xl border border-[#E7E0D5] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-100 flex items-center justify-center text-amber-800">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold text-stone-900 block">
                The "Surprise / Kahit Ano" Clause
              </span>
              <span className="text-[11px] text-stone-500">
                Check this if you have no specific item and prefer a surprise gift category.
              </span>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={isSurprise}
              onChange={(e) => handleToggleSurprise(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-stone-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0f4c3a]"></div>
          </label>
        </div>

        {/* Gift Name */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
            Gift Item Name <span className="text-rose-600">* Required</span>
          </label>
          <input
            type="text"
            value={giftName}
            onChange={(e) => {
              setGiftName(e.target.value);
              if (validationErrors.giftName) {
                setValidationErrors((prev) => ({ ...prev, giftName: '' }));
              }
            }}
            placeholder={
              isSurprise
                ? 'e.g. Surprise (Coffee items / Cute socks / Desk gadgets)'
                : 'e.g. Uniqlo Crew Neck T-Shirt, Asahi Wall Clock, etc.'
            }
            className={`w-full px-4 py-2.5 rounded-xl border text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] ${
              validationErrors.giftName
                ? 'border-rose-400 bg-rose-50/30'
                : 'border-stone-300 bg-white'
            }`}
          />
          {validationErrors.giftName && (
            <span className="text-xs text-rose-600 block">{validationErrors.giftName}</span>
          )}
        </div>

        {/* Price & Quantity Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Unit Price */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                Unit Price (₱ PHP) <span className="text-rose-600">* Required</span>
              </label>
              <span className="text-[10px] text-stone-400">Current listed price</span>
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-stone-400">
                ₱
              </span>
              <input
                type="number"
                min="0"
                step="any"
                value={unitPrice}
                onChange={(e) => {
                  setUnitPrice(e.target.value);
                  if (validationErrors.unitPrice) {
                    setValidationErrors((prev) => ({ ...prev, unitPrice: '' }));
                  }
                }}
                placeholder="500"
                className={`w-full pl-8 pr-4 py-2.5 rounded-xl border text-sm text-stone-900 font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] ${
                  validationErrors.unitPrice
                    ? 'border-rose-400 bg-rose-50/30'
                    : 'border-stone-300 bg-white'
                }`}
              />
            </div>
            {validationErrors.unitPrice && (
              <span className="text-xs text-rose-600 block">{validationErrors.unitPrice}</span>
            )}
          </div>

          {/* Quantity */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
              Quantity (Default: 1)
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-10 h-10 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold flex items-center justify-center transition-colors"
              >
                -
              </button>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full text-center py-2 rounded-xl border border-stone-300 font-bold text-sm text-stone-900"
              />
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                className="w-10 h-10 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold flex items-center justify-center transition-colors"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Live Calculation Callout Box */}
        <div className="bg-[#FAF7F2] rounded-2xl p-4 sm:p-5 border border-[#E7E0D5] space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-stone-600 uppercase tracking-wider">
            <Calculator className="w-4 h-4 text-amber-600" />
            <span>Automatic Cost & Overage Calculation</span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center py-2 bg-white rounded-xl border border-stone-200">
            <div className="p-2 border-r border-stone-100">
              <span className="text-[10px] uppercase font-bold text-stone-400 block">
                Total Cost
              </span>
              <span className="text-base sm:text-lg font-black text-stone-900">
                ₱{totalCost.toLocaleString()}
              </span>
            </div>
            <div className="p-2 border-r border-stone-100">
              <span className="text-[10px] uppercase font-bold text-stone-400 block">
                Subsidized Budget
              </span>
              <span className="text-base sm:text-lg font-black text-emerald-700">
                ₱500.00
              </span>
            </div>
            <div className="p-2">
              <span className="text-[10px] uppercase font-bold text-stone-400 block">
                Excess to Shoulder
              </span>
              <span
                className={`text-base sm:text-lg font-black ${
                  excess > 0 ? 'text-amber-700' : 'text-stone-400'
                }`}
              >
                ₱{excess.toLocaleString()}
              </span>
            </div>
          </div>

          {excess > 0 ? (
            <p className="text-[11px] text-amber-800 leading-relaxed bg-amber-50 p-2.5 rounded-lg border border-amber-200">
              ⚠️ <strong>Overage Obligation:</strong> Your total requested cost exceeds ₱500. You agree to reimburse <strong>₱{excess.toLocaleString()}</strong> to your donor on Revelation Day upon presentation of receipt.
            </p>
          ) : (
            <p className="text-[11px] text-emerald-800 leading-relaxed bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">
              ✓ This gift request fits completely within the ₱500.00 subsidized budget.
            </p>
          )}
        </div>

        {/* Specifications */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
            Technical Specifications (Color, Size, Dimensions, Material)
          </label>
          <input
            type="text"
            value={specifications}
            onChange={(e) => setSpecifications(e.target.value)}
            placeholder="e.g. Color: Navy Blue, Size: XL, 100% Cotton"
            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]"
          />
          <span className="text-[11px] text-stone-400 block">
            Be precise. If you receive the wrong size/color because you failed to specify it, that is on you!
          </span>
        </div>

        {/* Store / Link */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
            Procurement Source (Online Link or Physical Store)
          </label>
          <input
            type="text"
            value={procurementSource}
            onChange={(e) => setProcurementSource(e.target.value)}
            placeholder="e.g. https://shopee.ph/... or SM Megamall / Watsons"
            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]"
          />
        </div>

        {/* Product Photo URL */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
            Visual Reference Image (URL)
          </label>
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Paste direct image link (e.g. from Shopee/Lazada or Unsplash)"
            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]"
          />
          {imageUrl && (
            <div className="mt-2 w-32 h-32 rounded-xl overflow-hidden border border-stone-200 bg-stone-100">
              <img
                src={imageUrl}
                alt="Preview"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=600&q=80';
                }}
              />
            </div>
          )}
        </div>

        {/* Notes */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
            Additional Notes for Buyer
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Any color except yellow is fine, please don't wrap in plastic, etc."
            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]"
          />
        </div>

        {/* Submit Actions */}
        <div className="pt-4 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs text-stone-500 text-center sm:text-left">
            Submitting will flag your request as <strong>Pending Organizer Review</strong>.
          </span>
          <button
            type="submit"
            className="w-full sm:w-auto px-6 py-3 bg-[#0f4c3a] hover:bg-[#0a3528] text-white font-bold text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2"
          >
            <Gift className="w-4 h-4 text-amber-300" />
            <span>Submit for Organizer Approval</span>
          </button>
        </div>
      </form>
    </div>
  );
};
