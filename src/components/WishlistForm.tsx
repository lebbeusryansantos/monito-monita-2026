'use client';

import React, { useState } from 'react';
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
  Loader2,
  Info,
  X,
} from 'lucide-react';
import { Participant, WishlistItem } from '../types';
import {
  submitWishlistAction,
  ExistingWishlistSummary,
  SubmitWishlistInput,
} from '../app/actions/wishlist';
import { isGeneralPreference, normalizeOptionalText } from '../lib/utils/preference';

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
  const [notes, setNotes] = useState<string>(existing?.notes ?? '');

  // UI state
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [agreedToRules, setAgreedToRules] = useState<boolean>(false);
  const [validationErrors, setValidationErrors] = useState<{ [key: string]: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pendingOverwrite, setPendingOverwrite] = useState<ExistingWishlistSummary | null>(null);
  const [confirmedSuccess, setConfirmedSuccess] = useState<{
    item: WishlistItem;
    message: string;
    isMockFallback?: boolean;
  } | null>(null);

  // Calculations per README formula:
  // Total cost = unit price * quantity
  // Excess = max(0, total cost - ₱500)
  const parsedPrice = parseFloat(unitPrice);
  const isValidPrice = !isNaN(parsedPrice) && parsedPrice >= 0;
  const totalCost = isValidPrice ? parsedPrice * quantity : 0;
  const excess = isValidPrice ? Math.max(0, totalCost - 500) : 0;

  // Handle Surprise Clause Toggle with "Kahit ano" stale details clearing
  const handleToggleSurprise = (checked: boolean) => {
    setIsSurprise(checked);
    if (checked) {
      // 1. Enabling Kahit Ano:
      // Clear existing Gift Item Name immediately
      setGiftName('');
      // Set Unit Price to ₱500 default (user can still edit)
      setUnitPrice('500');
      // Reset Quantity to 1
      setQuantity(1);
      // Clear old item-specific Technical Specifications & Procurement Source
      setSpecifications('');
      setProcurementSource('');
      // Preserve custom buyer notes (notes field left untouched)
      setValidationErrors({});
    } else {
      // 2. Disabling Kahit Ano:
      // Keep Gift Item Name blank
      setGiftName('');
      // Keep Unit Price at ₱500 unless user changed it while toggle was enabled (do not touch unitPrice)
      // Keep Quantity at 1 unless user changed it while toggle was enabled (do not touch quantity)
      // Keep Technical Specifications and Procurement Source blank
      setSpecifications('');
      setProcurementSource('');
      // Preserve Additional Notes for Buyer (do not touch notes)
      // Do not restore any stale values from the previously saved specific item
      setValidationErrors({});
    }
  };

  // Handle Gift Name Change with "Kahit ano" detection
  const handleGiftNameChange = (newName: string) => {
    setGiftName(newName);
    if (validationErrors.giftName) {
      setValidationErrors((prev) => ({ ...prev, giftName: '' }));
    }
    // When changing to a general preference (e.g., "Kahit ano") from an existing specific item,
    // clear previous item-specific details so stale info does not remain attached.
    if (
      isGeneralPreference(newName, isSurprise) &&
      existing &&
      !isGeneralPreference(existing.giftName, existing.isSurprise)
    ) {
      if (specifications === (existing.specifications ?? '')) {
        setSpecifications('');
      }
      if (procurementSource === (existing.procurementSource ?? '')) {
        setProcurementSource('');
      }
    }
  };

  // Local Validation before calling server action
  const validateForm = () => {
    const errors: { [key: string]: string } = {};

    if (!giftName.trim() && !isSurprise) {
      errors.giftName = 'Gift item name is required.';
    }

    if (!unitPrice || isNaN(parsedPrice) || parsedPrice < 0) {
      errors.unitPrice = 'Valid price is required per README fiscal rules. Cannot be empty or negative.';
    }

    if (quantity < 1) {
      errors.quantity = 'Quantity must be at least 1.';
    }

    if (!specifications.trim()) {
      errors.specifications =
        'Technical specifications are required. Enter specific details or "N/A" if none.';
    }

    if (!procurementSource.trim()) {
      errors.procurementSource =
        'Procurement source is required. Enter store name, online link, or "N/A" if none.';
    }

    if (!notes.trim()) {
      errors.notes =
        'Additional notes for buyer are required. Enter special instructions or "N/A" if none.';
    }

    if (!agreedToRules) {
      errors.agreement = 'Please read and agree to the family gift exchange rules before submitting.';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const buildPayload = (
    confirmOverwrite = false,
    expectedWishlistId?: string
  ): SubmitWishlistInput => {
    const trimmedGiftName = giftName.trim();
    const effectiveGiftName = trimmedGiftName || (isSurprise ? 'Surprise / Kahit Ano' : '');
    const isNewGeneral = isGeneralPreference(effectiveGiftName, isSurprise);
    const existingWasSpecific =
      existing && !isGeneralPreference(existing.giftName, existing.isSurprise);

    // Stale image clearing: Do not leak previous specific item image if switched to general preference
    // or if a new specific item name was entered
    const isSameSpecificItem =
      !isNewGeneral && existingWasSpecific && trimmedGiftName === existing?.giftName;
    const finalImageUrl = isSameSpecificItem ? existing?.imageUrl : undefined;

    return {
      participantId: participant.id,
      giftName: effectiveGiftName,
      unitPrice: parsedPrice,
      quantity,
      isSurprise,
      specifications: specifications.trim() || undefined,
      procurementSource: procurementSource.trim() || undefined,
      imageUrl: finalImageUrl,
      notes: notes.trim() || undefined,
      agreedToRules,
      confirmOverwrite,
      expectedWishlistId,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return; // Prevent duplicate concurrent submissions
    if (!validateForm()) return;

    setServerError(null);
    setConfirmedSuccess(null);
    setIsSubmitting(true);

    try {
      const payload = buildPayload(false);
      const result = await submitWishlistAction(payload);

      if (!result.success) {
        if (result.code === 'REQUIRES_OVERWRITE_CONFIRMATION') {
          // Open overwrite confirmation modal
          setPendingOverwrite(result.existingWishlist);
          setIsSubmitting(false);
          return;
        }

        if (result.code === 'UNCONFIGURED' && result.isMockFallback) {
          const trimmedGiftName = giftName.trim();
          const effectiveGiftName = trimmedGiftName || (isSurprise ? 'Surprise / Kahit Ano' : '');
          const isNewGeneral = isGeneralPreference(effectiveGiftName, isSurprise);
          const existingWasSpecific =
            existing && !isGeneralPreference(existing.giftName, existing.isSurprise);
          const isSameSpecificItem =
            !isNewGeneral && existingWasSpecific && trimmedGiftName === existing?.giftName;
          const fallbackImageUrl = isSameSpecificItem ? existing?.imageUrl : undefined;

          // Fallback to local in-memory component state update
          const fallbackItem: WishlistItem = {
            id: existing?.id ?? `w-${participant.id}-${Date.now()}`,
            participantId: participant.id,
            giftName: effectiveGiftName,
            unitPrice: parsedPrice,
            quantity,
            totalCost,
            excess,
            isSurprise,
            specifications: normalizeOptionalText(specifications) || undefined,
            procurementSource: normalizeOptionalText(procurementSource) || undefined,
            imageUrl: fallbackImageUrl,
            notes: normalizeOptionalText(notes) || undefined,
            status: 'approved',
            submittedAt: new Date().toISOString(),
          };
          onSaveWishlist(fallbackItem);
          setConfirmedSuccess({
            item: fallbackItem,
            message:
              'Temporary In-Memory Preview: Your submission has been updated in this browser tab\'s local component state. Because Supabase database credentials are not configured in this environment, this entry will disappear if you refresh the page.',
            isMockFallback: true,
          });
          // Reset rules agreement after confirmed save
          setAgreedToRules(false);
          setValidationErrors({});
          setIsSubmitting(false);
          return;
        }

        // Other validation or database error
        setServerError(result.message);
        setIsSubmitting(false);
        return;
      }

      // Success confirmed by Supabase database write
      onSaveWishlist(result.item);
      setConfirmedSuccess({
        item: result.item,
        message: result.message,
      });
      // Synchronize form values with confirmed saved item and reset agreement
      setGiftName(result.item.giftName);
      setUnitPrice(result.item.unitPrice.toString());
      setQuantity(result.item.quantity);
      setIsSurprise(result.item.isSurprise);
      setSpecifications(result.item.specifications ?? '');
      setProcurementSource(result.item.procurementSource ?? '');
      setNotes(result.item.notes ?? '');
      setAgreedToRules(false);
      setValidationErrors({});
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setServerError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // User explicitly confirmed overwrite from the dialog
  const handleConfirmOverwrite = async () => {
    if (!pendingOverwrite) return;
    setServerError(null);
    setIsSubmitting(true);

    try {
      // Optimistic Concurrency Control: pass the exact expectedWishlistId that was confirmed
      const payload = buildPayload(true, pendingOverwrite.id);
      const result = await submitWishlistAction(payload);

      if (!result.success) {
        if (result.code === 'STALE_OVERWRITE_ATTEMPT') {
          setServerError(
            `⚠️ Overwrite Cancelled: ${result.message}`
          );
          setPendingOverwrite(null);
          setIsSubmitting(false);
          return;
        }

        setServerError(result.message);
        setPendingOverwrite(null);
        setIsSubmitting(false);
        return;
      }

      // Overwrite confirmed and successfully written
      onSaveWishlist(result.item);
      setPendingOverwrite(null);
      setConfirmedSuccess({
        item: result.item,
        message: result.message,
      });
      // Synchronize form values with confirmed saved item and reset agreement
      setGiftName(result.item.giftName);
      setUnitPrice(result.item.unitPrice.toString());
      setQuantity(result.item.quantity);
      setIsSurprise(result.item.isSurprise);
      setSpecifications(result.item.specifications ?? '');
      setProcurementSource(result.item.procurementSource ?? '');
      setNotes(result.item.notes ?? '');
      setAgreedToRules(false);
      setValidationErrors({});
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update wishlist.';
      setServerError(msg);
      setPendingOverwrite(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4 sm:space-y-6">
      {/* Top Participant Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={onBackToCatalog}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-white px-3 py-1.5 rounded-lg border border-stone-200 transition-colors shadow-2xs cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Family Catalog</span>
        </button>

        <button
          onClick={onLogout}
          className="text-xs text-stone-500 hover:text-rose-700 underline cursor-pointer py-1"
        >
          Switch Participant (Sign Out)
        </button>
      </div>

      {/* Participant Identity Card */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e5ded3] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
            {participant.groupName}
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-stone-900 mt-1 break-words">
            {participant.name}'s Wishlist Request
          </h1>
          <p className="text-xs text-stone-500">
            Single active request allocated. Subsidized limit: ₱500.00.
          </p>
        </div>

        {/* Current Approval Status Badge */}
        <div className="sm:text-right">
          <span className="text-[11px] text-stone-400 font-medium block">Catalog Status</span>
          {existing ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" /> Live in Family Catalog
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-stone-100 text-stone-700 border border-stone-300">
              Not Yet Submitted
            </span>
          )}
        </div>
      </div>

      {/* Server Error Alert Banner */}
      {serverError && (
        <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 text-xs text-rose-900 flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-rose-950 block">Submission Error</span>
            <p className="leading-relaxed">{serverError}</p>
          </div>
        </div>
      )}

      {/* Main Wishlist Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-8 border border-[#e5ded3] shadow-md space-y-5 sm:space-y-6">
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
            required
            value={giftName}
            maxLength={150}
            onChange={(e) => handleGiftNameChange(e.target.value)}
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
                max="50000"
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
                className="w-10 h-10 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold flex items-center justify-center transition-colors cursor-pointer"
              >
                -
              </button>
              <input
                type="number"
                min="1"
                max="100"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Math.min(100, parseInt(e.target.value) || 1)))}
                className="w-full text-center py-2 rounded-xl border border-stone-300 font-bold text-sm text-stone-900"
              />
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(100, q + 1))}
                className="w-10 h-10 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold flex items-center justify-center transition-colors cursor-pointer"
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
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
              Technical Specifications <span className="text-rose-600 font-bold">* Required</span>
            </label>
            <span className="text-[10px] text-stone-400">Color, Size, Dimensions, Material</span>
          </div>
          <input
            type="text"
            required
            value={specifications}
            maxLength={500}
            onChange={(e) => {
              setSpecifications(e.target.value);
              if (validationErrors.specifications) {
                setValidationErrors((prev) => ({ ...prev, specifications: '' }));
              }
            }}
            placeholder="e.g. Color: Navy Blue, Size: XL, 100% Cotton (or enter N/A)"
            className={`w-full px-4 py-2.5 rounded-xl border text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] ${
              validationErrors.specifications
                ? 'border-rose-400 bg-rose-50/30'
                : 'border-stone-300 bg-white'
            }`}
          />
          {validationErrors.specifications && (
            <span className="text-xs text-rose-600 block">{validationErrors.specifications}</span>
          )}
          <span className="text-[11px] text-stone-500 block">
            Required — Be precise if you have specific preferences. <strong>If you have no details to provide, enter N/A.</strong>
          </span>
        </div>

        {/* Store / Link */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
              Procurement Source <span className="text-rose-600 font-bold">* Required</span>
            </label>
            <span className="text-[10px] text-stone-400">Online Link or Physical Store</span>
          </div>
          <input
            type="text"
            required
            value={procurementSource}
            maxLength={500}
            onChange={(e) => {
              setProcurementSource(e.target.value);
              if (validationErrors.procurementSource) {
                setValidationErrors((prev) => ({ ...prev, procurementSource: '' }));
              }
            }}
            placeholder="e.g. Shopee, Lazada, TikTok Shop, SM Megamall (or enter N/A)"
            className={`w-full px-4 py-2.5 rounded-xl border text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] ${
              validationErrors.procurementSource
                ? 'border-rose-400 bg-rose-50/30'
                : 'border-stone-300 bg-white'
            }`}
          />
          {validationErrors.procurementSource && (
            <span className="text-xs text-rose-600 block">{validationErrors.procurementSource}</span>
          )}
          <span className="text-[11px] text-stone-500 block">
            Required — Where can your Secret Santa find this item? <strong>If you have no details to provide, enter N/A.</strong>
          </span>
        </div>

        {/* Notes */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
              Additional Notes for Buyer <span className="text-rose-600 font-bold">* Required</span>
            </label>
          </div>
          <textarea
            rows={3}
            required
            value={notes}
            maxLength={1000}
            onChange={(e) => {
              setNotes(e.target.value);
              if (validationErrors.notes) {
                setValidationErrors((prev) => ({ ...prev, notes: '' }));
              }
            }}
            placeholder="e.g. Any color except yellow is fine, please don't wrap in plastic, etc. (or enter N/A)"
            className={`w-full px-4 py-2.5 rounded-xl border text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] ${
              validationErrors.notes
                ? 'border-rose-400 bg-rose-50/30'
                : 'border-stone-300 bg-white'
            }`}
          />
          {validationErrors.notes && (
            <span className="text-xs text-rose-600 block">{validationErrors.notes}</span>
          )}
          <span className="text-[11px] text-stone-500 block">
            Required — Any special instructions, funny descriptions, or preferences. <strong>If you have no details to provide, enter N/A.</strong>
          </span>
        </div>

        {/* Family Agreement Card */}
        <div className="bg-[#FAF7F2] p-5 rounded-2xl border border-[#E7E0D5] space-y-3.5">
          <div className="flex items-center gap-2">
            <span className="text-base">🎁</span>
            <h3 className="text-sm font-bold text-stone-900">
              A Little Agreement Before You Submit
            </h3>
          </div>

          <ul className="space-y-1.5 text-xs text-stone-600 leading-relaxed pl-1">
            <li className="flex items-start gap-2">
              <span className="text-amber-700 font-bold">•</span>
              <span>I selected my own name and will submit my own wishlist.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-700 font-bold">•</span>
              <span>My gift requests are appropriate, clear, and within the family&apos;s agreed budget.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-700 font-bold">•</span>
              <span>I understand that wishlist items are preferences, not guarantees.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-700 font-bold">•</span>
              <span>I will update my wishlist if my preferences change and respect everyone&apos;s participation in the exchange.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-700 font-bold">•</span>
              <span>I will keep the gift exchange fun, considerate, and respectful.</span>
            </li>
          </ul>

          <div className="pt-2 border-t border-[#E7E0D5]">
            <label className="flex items-start sm:items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                id="rulesAgreementCheckbox"
                checked={agreedToRules}
                onChange={(e) => {
                  setAgreedToRules(e.target.checked);
                  if (validationErrors.agreement) {
                    setValidationErrors((prev) => ({ ...prev, agreement: '' }));
                  }
                }}
                className="mt-0.5 sm:mt-0 w-4 h-4 text-[#0f4c3a] border-stone-300 rounded focus:ring-[#0f4c3a] cursor-pointer"
              />
              <span className="text-xs font-bold text-stone-800">
                I have read and agree to the family gift exchange rules.
              </span>
            </label>
            {validationErrors.agreement && (
              <span className="text-xs text-rose-600 block mt-1.5 font-medium">
                {validationErrors.agreement}
              </span>
            )}
          </div>
        </div>

        {/* Submit Actions */}
        <div className="pt-4 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs text-stone-500 text-center sm:text-left">
            Your wishlist will appear in the family catalog immediately upon saving.
          </span>
          <button
            type="submit"
            disabled={!agreedToRules || isSubmitting}
            className={`w-full sm:w-auto px-6 py-3 font-bold text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 ${
              agreedToRules && !isSubmitting
                ? 'bg-[#0f4c3a] hover:bg-[#0a3528] text-white cursor-pointer hover:shadow-lg'
                : 'bg-stone-200 text-stone-400 cursor-not-allowed opacity-75'
            }`}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 text-amber-300 animate-spin" />
                <span>Saving to Catalog...</span>
              </>
            ) : (
              <>
                <Gift className="w-4 h-4 text-amber-300" />
                <span>{existing ? 'Update & Save Wishlist' : 'Save & Share My Wishlist'}</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* OVERWRITE CONFIRMATION MODAL (Accidental-Edit Safeguard) */}
      {pendingOverwrite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-amber-200 space-y-4 max-h-[92vh] overflow-y-auto my-auto">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>Wishlist Already Registered</span>
              </div>
              <button
                onClick={() => setPendingOverwrite(null)}
                className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-amber-50 rounded-2xl p-3.5 sm:p-4 border border-amber-200 space-y-2 text-xs text-stone-800">
              <p className="font-semibold text-stone-900">
                A wishlist is already on record for <strong>{participant.name}</strong>:
              </p>
              <div className="bg-white/80 p-3 rounded-xl border border-amber-200 space-y-1">
                <div className="text-xs font-bold text-stone-900 flex items-center justify-between">
                  <span className="truncate pr-1">🎁 {pendingOverwrite.giftName}</span>
                  <span className="text-stone-600 font-mono shrink-0">
                    ₱{pendingOverwrite.totalCost.toLocaleString()}
                  </span>
                </div>
                <div className="text-[11px] text-stone-500">
                  Registered: {new Date(pendingOverwrite.submittedAt).toLocaleDateString()} at{' '}
                  {new Date(pendingOverwrite.submittedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              Are you sure you are <strong>{participant.name}</strong> and intend to replace your previously recorded wishlist with this new one?
            </p>
            <p className="text-[11px] text-stone-400 italic">
              Note: This safeguard prevents accidental edits under the family honor system.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-end">
              <button
                type="button"
                onClick={() => setPendingOverwrite(null)}
                disabled={isSubmitting}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-stone-200 text-stone-700 font-semibold text-xs hover:bg-stone-50 cursor-pointer text-center"
              >
                Cancel / Keep Existing
              </button>
              <button
                type="button"
                onClick={handleConfirmOverwrite}
                disabled={isSubmitting}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#991b1b] hover:bg-[#7f1d1d] text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 cursor-pointer text-center"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Replacing...</span>
                  </>
                ) : (
                  <span>Yes, Replace My Wishlist</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-VIEWPORT SUCCESS CONFIRMATION MODAL */}
      {confirmedSuccess && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="success-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/60 backdrop-blur-xs animate-in fade-in overflow-y-auto"
        >
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-7 shadow-2xl border border-emerald-200 space-y-4 animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto my-auto">
            <div className="flex items-start justify-between">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
                <CheckCircle2 className="w-6 h-6 sm:w-7 sm:h-7" />
              </div>
              <button
                onClick={() => setConfirmedSuccess(null)}
                className="text-stone-400 hover:text-stone-600 p-1.5 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer"
                aria-label="Close confirmation dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1">
              <h3 id="success-dialog-title" className="text-lg sm:text-xl font-black text-stone-900">
                {confirmedSuccess.isMockFallback
                  ? 'Wishlist Updated (Local Session) 🎄'
                  : 'Wishlist Saved to Catalog! 🎄'}
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                {confirmedSuccess.message}
              </p>
            </div>

            <div className="bg-[#FAF7F2] rounded-2xl p-3.5 sm:p-4 border border-[#E7E0D5] space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-stone-900">
                <span className="truncate pr-2">🎁 {confirmedSuccess.item.giftName}</span>
                <span className="font-mono text-emerald-800 shrink-0">
                  ₱{confirmedSuccess.item.totalCost.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-stone-500">
                <span>Quantity: {confirmedSuccess.item.quantity}</span>
                {confirmedSuccess.item.excess > 0 ? (
                  <span className="text-amber-700 font-semibold">
                    Excess to shoulder: ₱{confirmedSuccess.item.excess.toLocaleString()}
                  </span>
                ) : (
                  <span className="text-emerald-700 font-medium">Within ₱500 budget</span>
                )}
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmedSuccess(null)}
                className="w-full sm:flex-1 px-4 py-2.5 rounded-xl border border-stone-200 text-stone-700 font-bold text-xs hover:bg-stone-50 transition-colors cursor-pointer text-center"
              >
                Edit Wishlist
              </button>
              <button
                type="button"
                onClick={onBackToCatalog}
                className="w-full sm:flex-1 px-4 py-2.5 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white font-bold text-xs shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5 text-center"
              >
                <span>View in Catalog</span>
                <ExternalLink className="w-3.5 h-3.5 text-amber-300" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
