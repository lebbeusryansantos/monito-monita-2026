'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Gift,
  Sparkles,
  Calculator,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  ArrowLeft,
  Clock,
  RotateCcw,
  Loader2,
  Info,
  X,
  Lock,
  Upload,
  Trash2,
  RefreshCw,
  BookOpen,
  Save,
  CloudOff,
  FileEdit,
} from 'lucide-react';
import { Participant, WishlistItem } from '../types';
import {
  submitWishlistAction,
  uploadWishlistImageAction,
  ExistingWishlistSummary,
  SubmitWishlistInput,
} from '../app/actions/wishlist';
import {
  getWishlistDraftAction,
  saveWishlistDraftAction,
  deleteWishlistDraftAction,
} from '../app/actions/draft';
import {
  DRAFT_STEP_LABELS,
  WishlistDraftFields,
  WishlistDraftRecord,
  chooseFresherDraft,
  clearLocalDraft,
  computeNextRelevantStep,
  hasMeaningfulDraftChanges,
  isDraftSupersededByPublished,
  readLocalDraft,
  sanitizeDraftFields,
  writeLocalDraft,
} from '../lib/drafts/wishlistDraft';
import { isGeneralPreference, normalizeOptionalText } from '../lib/utils/preference';
import {
  isNA,
  FIELD_LIMITS,
  validateUnitPrice,
  validateQuantity,
  isValidPartialPriceInput,
  sanitizeUnitPriceInput,
  evaluateUnitPriceInsertion,
} from '../lib/utils/validation';
import type { FamilyActivityEvent } from '../lib/activity/familyActivity';
import { BackToTopButton } from './BackToTopButton';
import { DeadlineCountdown } from './DeadlineCountdown';
import { formatPhilippineTimestamp } from '../lib/constants/deadline';

interface WishlistFormProps {
  participant: Participant;
  onSaveWishlist: (updatedItem: WishlistItem) => void;
  onBackToCatalog: () => void;
  onLogout: () => void;
  onSubmissionSuccess?: (
    item: WishlistItem,
    isOverwrite: boolean,
    activityEvent?: FamilyActivityEvent
  ) => void;
  onSaveAndFinishLater?: (participantName: string, syncedToServer: boolean) => void;
  initialEditorAcknowledgment?: 'self' | 'behalf';
}

export const WishlistForm: React.FC<WishlistFormProps> = ({
  participant,
  onSaveWishlist,
  onBackToCatalog,
  onLogout,
  onSubmissionSuccess,
  onSaveAndFinishLater,
  initialEditorAcknowledgment,
}) => {
  const existing = participant.activeWishlist;

  const isInitialSurprise = existing?.isSurprise ?? false;
  const [isSurprise, setIsSurprise] = useState<boolean>(isInitialSurprise);
  const [giftName, setGiftName] = useState<string>(
    isInitialSurprise ? (existing?.giftName || 'Kahit ano') : (existing?.giftName ?? '')
  );
  const [unitPrice, setUnitPrice] = useState<string>(
    existing ? (existing.isSurprise ? '500' : existing.unitPrice.toString()) : '500'
  );
  const [quantity, setQuantity] = useState<number>(existing?.isSurprise ? 1 : (existing?.quantity ?? 1));
  const [specifications, setSpecifications] = useState<string>(
    existing ? (isInitialSurprise ? '' : (existing.specifications ?? 'N/A')) : ''
  );
  const [procurementSource, setProcurementSource] = useState<string>(
    existing ? (isInitialSurprise ? '' : (existing.procurementSource ?? 'N/A')) : ''
  );
  const [notes, setNotes] = useState<string>(existing ? (existing.notes ?? 'N/A') : '');

  // Image attachment state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    isInitialSurprise ? null : (existing?.imageUrl ?? null)
  );
  const [isExistingImage, setIsExistingImage] = useState<boolean>(
    !isInitialSurprise && Boolean(existing?.imageUrl)
  );
  const [isImageRemoved, setIsImageRemoved] = useState<boolean>(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stagedImageUrlRef = useRef<string | undefined>(existing?.imageUrl ?? undefined);

  // UI & Validation state
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [agreedToRules, setAgreedToRules] = useState<boolean>(false);
  const [validationErrors, setValidationErrors] = useState<{ [key: string]: string }>({});
  const [touched, setTouched] = useState<{ [key: string]: boolean }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isConflictError, setIsConflictError] = useState<boolean>(false);
  const [pendingOverwrite, setPendingOverwrite] = useState<ExistingWishlistSummary | null>(null);
  const [confirmedSuccess, setConfirmedSuccess] = useState<{
    item: WishlistItem;
    message: string;
    isMockFallback?: boolean;
  } | null>(null);

  // Draft Autosave & Resume State
  type DraftSaveState = 'idle' | 'loading' | 'saving' | 'saved' | 'local_only' | 'error';
  const [isDraftHydrated, setIsDraftHydrated] = useState<boolean>(false);
  const [draftSaveState, setDraftSaveState] = useState<DraftSaveState>('loading');
  const [draftLastSavedAt, setDraftLastSavedAt] = useState<string | null>(null);
  const [draftSaveError, setDraftSaveError] = useState<string | null>(null);
  const [hasSavedDraft, setHasSavedDraft] = useState<boolean>(false);
  const [isSavingAndLeaving, setIsSavingAndLeaving] = useState<boolean>(false);
  const [showDiscardDraftModal, setShowDiscardDraftModal] = useState<boolean>(false);
  const [isDiscardingDraft, setIsDiscardingDraft] = useState<boolean>(false);
  const [resumedDraftBanner, setResumedDraftBanner] = useState<{
    updatedAt: string;
    resumeStep: number;
    source: 'server' | 'local';
  } | null>(null);

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveSeqRef = useRef<number>(0);
  const lastPersistedSignatureRef = useRef<string>('');
  const suppressNextAutosaveRef = useRef<boolean>(false);

  // Field DOM References for Auto-focus on invalid fields
  const giftNameInputRef = useRef<HTMLInputElement>(null);
  const specificationsInputRef = useRef<HTMLInputElement>(null);
  const procurementSourceInputRef = useRef<HTMLInputElement>(null);
  const unitPriceInputRef = useRef<HTMLInputElement>(null);
  const quantityInputRef = useRef<HTMLInputElement>(null);
  const notesInputRef = useRef<HTMLTextAreaElement>(null);
  const rulesCheckboxRef = useRef<HTMLInputElement>(null);

  // Progressive Unlocking & Validity Logic:
  // Step 1: Gift Item Name - Valid if Kahit ano OR trimmed length between 3 and 150
  const isGiftNameValid = isSurprise
    ? giftName.trim().toLowerCase() === 'kahit ano'
    : giftName.trim().length >= 3 && giftName.trim().length <= FIELD_LIMITS.GIFT_NAME_MAX;

  // Step 2: Technical Specifications - Enabled ONLY after gift item name is valid (disabled in Kahit Ano)
  const isSpecsEnabled = !isSurprise && isGiftNameValid;
  const isSpecsValid =
    isSurprise ||
    (isSpecsEnabled &&
      (specifications.trim().length >= 3 || isNA(specifications)) &&
      specifications.trim().length <= FIELD_LIMITS.SPECIFICATIONS_MAX);

  // Step 3: Procurement Source - Enabled ONLY after gift name & specifications are valid (disabled in Kahit Ano)
  const isProcurementEnabled = !isSurprise && isSpecsValid;
  const isProcurementValid =
    isSurprise ||
    (isProcurementEnabled &&
      (procurementSource.trim().length >= 3 || isNA(procurementSource)) &&
      procurementSource.trim().length <= FIELD_LIMITS.PROCUREMENT_SOURCE_MAX);

  // Step 4 & Step 5: Unit Price and Quantity
  // When Kahit Ano is selected: price is fixed at ₱500 and quantity at 1, inputs are disabled.
  // For regular gifts: editable only after procurement source is valid.
  const isNumericFieldsEnabled = !isSurprise && isProcurementValid;
  const isPriceAndQtyEditable = isNumericFieldsEnabled;
  const priceValidation = validateUnitPrice(unitPrice);
  const isPriceValid = isSurprise || (isNumericFieldsEnabled && priceValidation.isValid);

  const quantityValidation = validateQuantity(quantity);
  const isQuantityValid = isSurprise || (isNumericFieldsEnabled && quantityValidation.isValid);

  // Step 6: Additional Requests / Notes - ALWAYS required in both regular gift and Kahit Ano
  // When Kahit Ano is selected: proceeds directly to Step 6 without requiring price/qty interaction.
  // For regular gifts: enabled once preceding price and quantity steps are valid.
  const isNotesEnabled = isSurprise
    ? isGiftNameValid
    : isNumericFieldsEnabled && priceValidation.isValid && quantityValidation.isValid;
  const isNotesValid =
    isNotesEnabled &&
    notes.trim().length > 0 &&
    (notes.trim().length >= 3 || isNA(notes)) &&
    notes.trim().length <= FIELD_LIMITS.NOTES_MAX;

  // Form Validity for Agreement Checkbox:
  // Checkbox must stay disabled until all required fields are complete and valid
  const isFormCompleteAndValid =
    isGiftNameValid &&
    isSpecsValid &&
    isProcurementValid &&
    isPriceValid &&
    isQuantityValid &&
    isNotesValid;

  // Focus and smoothly scroll to a specific step (1..7) when resuming a draft
  const focusStep = useCallback((step: number) => {
    const target =
      step === 1
        ? giftNameInputRef.current
        : step === 2
          ? specificationsInputRef.current
          : step === 3
            ? procurementSourceInputRef.current
            : step === 4
              ? unitPriceInputRef.current
              : step === 5
                ? quantityInputRef.current
                : step === 6
                  ? notesInputRef.current
                  : rulesCheckboxRef.current;

    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (!target.disabled) {
        target.focus({ preventScroll: true });
      }
    }
  }, []);

  // Build current sanitized draft snapshot from live form state
  const currentDraftFields = useMemo<WishlistDraftFields>(() => {
    const raw: WishlistDraftFields = {
      giftName,
      unitPriceInput: unitPrice,
      quantity,
      isSurprise,
      specifications,
      procurementSource,
      notes,
      agreedToRules,
      lastStep: 1,
      baseWishlistId: existing?.id ?? null,
    };
    const sanitized = sanitizeDraftFields(raw);
    return {
      ...sanitized,
      lastStep: computeNextRelevantStep(sanitized),
    };
  }, [
    giftName,
    unitPrice,
    quantity,
    isSurprise,
    specifications,
    procurementSource,
    notes,
    agreedToRules,
    existing?.id,
  ]);

  const currentDraftSignature = useMemo(
    () => JSON.stringify(currentDraftFields),
    [currentDraftFields]
  );

  // Core server + local draft persistence helper (used by debounced autosave, retry, and Save & Finish Later)
  const persistDraftNow = useCallback(
    async (
      fields: WishlistDraftFields,
      options?: { force?: boolean }
    ): Promise<{ ok: boolean; syncedToServer: boolean; updatedAt?: string; errorMessage?: string }> => {
      const signature = JSON.stringify(fields);
      if (!options?.force && signature === lastPersistedSignatureRef.current && draftSaveState === 'saved') {
        return { ok: true, syncedToServer: true, updatedAt: draftLastSavedAt ?? undefined };
      }

      const seq = ++saveSeqRef.current;
      const localTimestamp = new Date().toISOString();
      const localRecord: WishlistDraftRecord = {
        ...fields,
        participantId: participant.id,
        updatedAt: localTimestamp,
        syncedToServer: false,
      };

      // Always write local backup first so sudden tab close or network drop never loses typing
      writeLocalDraft(localRecord);
      setHasSavedDraft(true);
      setDraftSaveState('saving');
      setDraftSaveError(null);

      try {
        const res = await saveWishlistDraftAction({
          participantId: participant.id,
          ...fields,
        });

        // Ignore stale out-of-order responses
        if (seq !== saveSeqRef.current) {
          return { ok: true, syncedToServer: res.success };
        }

        if (res.success) {
          const syncedRecord: WishlistDraftRecord = {
            ...res.draft,
            syncedToServer: true,
          };
          writeLocalDraft(syncedRecord);
          lastPersistedSignatureRef.current = signature;
          setDraftLastSavedAt(res.draft.updatedAt);
          setDraftSaveState('saved');
          setDraftSaveError(null);
          setHasSavedDraft(true);
          return { ok: true, syncedToServer: true, updatedAt: res.draft.updatedAt };
        }

        if (res.code === 'UNCONFIGURED' || res.code === 'MIGRATION_PENDING') {
          lastPersistedSignatureRef.current = signature;
          setDraftLastSavedAt(localTimestamp);
          setDraftSaveState('local_only');
          setDraftSaveError(null);
          return { ok: true, syncedToServer: false, updatedAt: localTimestamp };
        }

        setDraftSaveState('error');
        setDraftSaveError(res.message || 'Unable to save. Please try again.');
        return {
          ok: false,
          syncedToServer: false,
          errorMessage: res.message || 'Unable to save. Please try again.',
        };
      } catch {
        if (seq !== saveSeqRef.current) {
          return { ok: false, syncedToServer: false };
        }
        const errMsg = 'Unable to save. Please check your connection and try again.';
        setDraftSaveState('error');
        setDraftSaveError(errMsg);
        return { ok: false, syncedToServer: false, errorMessage: errMsg };
      }
    },
    [participant.id, draftSaveState, draftLastSavedAt]
  );

  // Hydrate unfinished draft on mount (merges server draft and local recovery safely)
  useEffect(() => {
    let cancelled = false;

    const loadDraft = async () => {
      setDraftSaveState('loading');
      const localDraft = readLocalDraft(participant.id);
      let serverDraft: WishlistDraftRecord | null = null;
      let serverStorageAvailable = true;

      try {
        const serverRes = await getWishlistDraftAction(participant.id);
        if (serverRes.success) {
          serverDraft = serverRes.draft;
          serverStorageAvailable = serverRes.storageMode === 'supabase';
        } else {
          serverStorageAvailable = false;
        }
      } catch {
        serverStorageAvailable = false;
      }

      if (cancelled) return;

      // Filter out drafts superseded by a newer published wishlist save
      const validServerDraft =
        serverDraft &&
        !isDraftSupersededByPublished(serverDraft, existing) &&
        hasMeaningfulDraftChanges(serverDraft, existing)
          ? serverDraft
          : null;

      const validLocalDraft =
        localDraft &&
        !isDraftSupersededByPublished(localDraft, existing) &&
        hasMeaningfulDraftChanges(localDraft, existing)
          ? localDraft
          : null;

      if (localDraft && !validLocalDraft) {
        clearLocalDraft(participant.id);
      }

      const resolved = chooseFresherDraft(validServerDraft, validLocalDraft);

      if (resolved.draft && resolved.source) {
        const restored = resolved.draft;
        suppressNextAutosaveRef.current = true;
        setIsSurprise(restored.isSurprise);
        setGiftName(restored.giftName);
        setUnitPrice(sanitizeUnitPriceInput(restored.unitPriceInput));
        setQuantity(restored.quantity);
        setSpecifications(restored.specifications);
        setProcurementSource(restored.procurementSource);
        setNotes(restored.notes);
        setAgreedToRules(restored.agreedToRules);

        const resumeStep = computeNextRelevantStep(restored);
        const restoredSignature = JSON.stringify(
          sanitizeDraftFields({
            ...restored,
            lastStep: resumeStep,
            baseWishlistId: existing?.id ?? null,
          })
        );
        lastPersistedSignatureRef.current = resolved.needsServerSync ? '' : restoredSignature;
        setHasSavedDraft(true);
        setDraftLastSavedAt(restored.updatedAt);
        setDraftSaveState(
          resolved.needsServerSync
            ? 'saving'
            : serverStorageAvailable && resolved.source === 'server'
              ? 'saved'
              : restored.syncedToServer
                ? 'saved'
                : 'local_only'
        );
        setResumedDraftBanner({
          updatedAt: restored.updatedAt,
          resumeStep,
          source: resolved.source,
        });

        // Keep local cache aligned with fresher server draft
        if (resolved.source === 'server') {
          writeLocalDraft({ ...restored, syncedToServer: true });
        }

        // Scroll smoothly to the step where the participant left off
        setTimeout(() => {
          if (!cancelled) {
            focusStep(resumeStep);
          }
        }, 120);

        // If local draft was newer (e.g. offline edit before closing), sync it to server now
        if (resolved.needsServerSync && serverStorageAvailable) {
          void persistDraftNow(
            sanitizeDraftFields({
              ...restored,
              lastStep: resumeStep,
              baseWishlistId: existing?.id ?? null,
            }),
            { force: true }
          );
        }
      } else {
        setDraftSaveState('idle');
        window.scrollTo({ top: 0, behavior: 'instant' });
      }

      setIsDraftHydrated(true);
    };

    void loadDraft();
    return () => {
      cancelled = true;
    };
    // Intentionally runs once per mounted participant form instance (WishlistForm is keyed by participant.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participant.id]);

  // Debounced Autosave (1500ms server debounce + immediate local backup on meaningful changes)
  useEffect(() => {
    if (!isDraftHydrated || isSubmitting || confirmedSuccess || isDiscardingDraft) {
      return;
    }

    if (suppressNextAutosaveRef.current) {
      suppressNextAutosaveRef.current = false;
      return;
    }

    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }

    if (!hasMeaningfulDraftChanges(currentDraftFields, existing)) {
      return;
    }

    if (currentDraftSignature === lastPersistedSignatureRef.current) {
      return;
    }

    // Immediate synchronous local backup so closing the browser mid-debounce never loses progress
    writeLocalDraft({
      ...currentDraftFields,
      participantId: participant.id,
      updatedAt: new Date().toISOString(),
      syncedToServer: false,
    });
    setHasSavedDraft(true);

    autosaveTimerRef.current = setTimeout(() => {
      void persistDraftNow(currentDraftFields);
    }, 1500);

    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
    };
  }, [
    isDraftHydrated,
    isSubmitting,
    confirmedSuccess,
    isDiscardingDraft,
    currentDraftFields,
    currentDraftSignature,
    existing,
    participant.id,
    persistDraftNow,
  ]);

  // Automatically retry failed draft saves when internet connection returns
  useEffect(() => {
    const handleOnline = () => {
      if (
        isDraftHydrated &&
        draftSaveState === 'error' &&
        hasMeaningfulDraftChanges(currentDraftFields, existing)
      ) {
        void persistDraftNow(currentDraftFields, { force: true });
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [isDraftHydrated, draftSaveState, currentDraftFields, existing, persistDraftNow]);

  // Clean up any pending debounce timer on unmount
  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
    };
  }, []);

  // If form becomes incomplete or invalid after agreement was checked, uncheck it automatically
  if (!isFormCompleteAndValid && agreedToRules) {
    setAgreedToRules(false);
  }

  // Track if user has modified form values from initial baseline
  const isDirty = useMemo(() => {
    const baseGiftName = existing?.giftName ?? '';
    const basePrice = existing?.unitPrice ? existing.unitPrice.toString() : '500';
    const baseQty = existing?.quantity ?? 1;
    const baseSurprise = existing?.isSurprise ?? false;
    const baseSpecs = existing ? (existing.isSurprise ? '' : (existing.specifications ?? 'N/A')) : '';
    const baseProc = existing ? (existing.isSurprise ? '' : (existing.procurementSource ?? 'N/A')) : '';
    const baseNotes = existing ? (existing.notes ?? 'N/A') : '';

    const hasImageChanged =
      selectedFile !== null ||
      (isImageRemoved && Boolean(existing?.imageUrl));

    return (
      giftName !== baseGiftName ||
      unitPrice !== basePrice ||
      quantity !== baseQty ||
      isSurprise !== baseSurprise ||
      specifications !== baseSpecs ||
      procurementSource !== baseProc ||
      notes !== baseNotes ||
      hasImageChanged ||
      agreedToRules !== false
    );
  }, [existing, giftName, unitPrice, quantity, isSurprise, specifications, procurementSource, notes, selectedFile, isImageRemoved, agreedToRules]);

  // Clean up object URL when component unmounts or previewUrl changes
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Image handling helpers
  const handleFileSelected = (file: File) => {
    setImageError(null);

    // Pre-validate file size (5MB limit)
    if (file.size > 5 * 1024 * 1024) {
      setImageError('Image file size exceeds the 5 MB limit. Please choose a smaller photo.');
      return;
    }

    // Pre-validate extension & MIME type (server also checks magic bytes)
    const isValidType =
      file.type === 'image/jpeg' ||
      file.type === 'image/png' ||
      /\.(jpe?g|png)$/i.test(file.name);

    if (!isValidType) {
      setImageError('Only JPG, JPEG, and PNG images are supported. PDF, SVG, and other file types are rejected.');
      return;
    }

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(objectUrl);
    setIsExistingImage(false);
    setIsImageRemoved(false);
    stagedImageUrlRef.current = undefined;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelected(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isSurprise) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelected(file);
    }
  };

  const handleRemoveImage = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setIsExistingImage(false);
    setIsImageRemoved(true);
    setImageError(null);
    stagedImageUrlRef.current = undefined;
  };

  // Flush synchronous local snapshot and warn only if a server save is still pending or failed
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isSubmitting || confirmedSuccess) return;
      if (hasMeaningfulDraftChanges(currentDraftFields, existing)) {
        // Ensure latest keystrokes are written locally before tab closes
        if (currentDraftSignature !== lastPersistedSignatureRef.current) {
          writeLocalDraft({
            ...currentDraftFields,
            participantId: participant.id,
            updatedAt: new Date().toISOString(),
            syncedToServer: false,
          });
        }
        // Warn only when changes haven't finished saving yet or failed to sync
        if (
          draftSaveState === 'saving' ||
          draftSaveState === 'error' ||
          currentDraftSignature !== lastPersistedSignatureRef.current
        ) {
          e.preventDefault();
          e.returnValue = '';
        }
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [
    isSubmitting,
    confirmedSuccess,
    currentDraftFields,
    currentDraftSignature,
    existing,
    participant.id,
    draftSaveState,
  ]);

  // Explicit "Save and Finish Later" action (never publishes wishlist, never triggers email notification)
  const handleSaveAndFinishLater = async () => {
    if (isSubmitting || isSavingAndLeaving) return;
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }

    if (!hasMeaningfulDraftChanges(currentDraftFields, existing)) {
      onBackToCatalog();
      return;
    }

    setIsSavingAndLeaving(true);
    const result = await persistDraftNow(currentDraftFields, { force: true });
    setIsSavingAndLeaving(false);

    if (result.ok) {
      if (onSaveAndFinishLater) {
        onSaveAndFinishLater(participant.name, result.syncedToServer);
      } else {
        onBackToCatalog();
      }
    }
  };

  // Explicit Discard Draft action (removes server + local draft only; never affects published wishlist)
  const handleConfirmDiscardDraft = async () => {
    if (isDiscardingDraft) return;
    setIsDiscardingDraft(true);
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }

    try {
      await deleteWishlistDraftAction(participant.id);
    } catch {
      // Proceed to clear local draft even if network is offline
    }
    clearLocalDraft(participant.id);

    const baseSurprise = existing?.isSurprise ?? false;
    const baseGiftName = baseSurprise ? existing?.giftName || 'Kahit ano' : existing?.giftName ?? '';
    const basePrice = existing ? (existing.isSurprise ? '500' : existing.unitPrice.toString()) : '500';
    const baseQty = existing?.isSurprise ? 1 : (existing?.quantity ?? 1);
    const baseSpecs = existing ? (baseSurprise ? '' : (existing.specifications ?? 'N/A')) : '';
    const baseProc = existing ? (baseSurprise ? '' : (existing.procurementSource ?? 'N/A')) : '';
    const baseNotes = existing ? (existing.notes ?? 'N/A') : '';

    suppressNextAutosaveRef.current = true;
    setIsSurprise(baseSurprise);
    setGiftName(baseGiftName);
    setUnitPrice(basePrice);
    setQuantity(baseQty);
    setSpecifications(baseSpecs);
    setProcurementSource(baseProc);
    setNotes(baseNotes);
    setAgreedToRules(false);
    setValidationErrors({});
    setTouched({});
    setHasSavedDraft(false);
    setDraftLastSavedAt(null);
    setDraftSaveState('idle');
    setDraftSaveError(null);
    setResumedDraftBanner(null);
    lastPersistedSignatureRef.current = '';
    setShowDiscardDraftModal(false);
    setIsDiscardingDraft(false);
    giftNameInputRef.current?.focus();
  };

  // Handle Reset button action (does not modify database; prompts if form is dirty)
  const handleReset = () => {
    if (isSubmitting) return;

    if (isDirty) {
      const confirmed = window.confirm(
        'Reset all entered details? Any unsaved changes in this form will be cleared.'
      );
      if (!confirmed) return;
    }

    // Restore baseline state
    const baseGiftName = existing?.giftName ?? '';
    const basePrice = existing?.unitPrice ? existing.unitPrice.toString() : '500';
    const baseQty = existing?.quantity ?? 1;
    const baseSurprise = existing?.isSurprise ?? false;
    const baseSpecs = existing ? (existing.isSurprise ? '' : (existing.specifications ?? 'N/A')) : '';
    const baseProc = existing ? (existing.isSurprise ? '' : (existing.procurementSource ?? 'N/A')) : '';
    const baseNotes = existing ? (existing.notes ?? 'N/A') : '';

    setGiftName(baseGiftName);
    setUnitPrice(basePrice);
    setQuantity(baseQty);
    setIsSurprise(baseSurprise);
    setSpecifications(baseSpecs);
    setProcurementSource(baseProc);
    setNotes(baseNotes);

    // Reset image attachments to baseline
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(existing?.imageUrl ?? null);
    setIsExistingImage(Boolean(existing?.imageUrl));
    setIsImageRemoved(false);
    setImageError(null);
    stagedImageUrlRef.current = existing?.imageUrl ?? undefined;

    setAgreedToRules(false);
    setValidationErrors({});
    setTouched({});
    setServerError(null);
    setIsConflictError(false);
    setConfirmedSuccess(null);

    // Return focus to the first form field
    giftNameInputRef.current?.focus();
  };

  // Calculations per README formula:
  // Total cost = unit price * quantity
  // Excess = max(0, total cost - ₱500)
  const parsedPrice = parseFloat(unitPrice);
  const isValidPrice = !isNaN(parsedPrice) && parsedPrice >= 0;
  // For Kahit Ano: Total Cost is fixed at ₱500, Subsidized Budget ₱500, Excess ₱0
  const totalCost = isSurprise ? 500 : (isValidPrice ? parsedPrice * quantity : 0);
  const excess = isSurprise ? 0 : (isValidPrice ? Math.max(0, totalCost - 500) : 0);

  // Handle Surprise Clause Toggle with Kahit Ano rules
  const handleToggleSurprise = (checked: boolean) => {
    setIsSurprise(checked);
    if (checked) {
      // 1. Enabling Kahit Ano:
      // Clear image attachments and disable image upload
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(null);
      setPreviewUrl(null);
      setIsExistingImage(false);
      setIsImageRemoved(true);
      setImageError(null);
      stagedImageUrlRef.current = undefined;

      // Set Gift Item Name to the exact visible value "Kahit ano"
      setGiftName('Kahit ano');
      // Set Unit Price to ₱500 fixed
      setUnitPrice('500');
      // Reset Quantity to 1 fixed
      setQuantity(1);
      // Clear old item-specific Technical Specifications & Procurement Source
      setSpecifications('');
      setProcurementSource('');
      // Preserve custom buyer notes (notes field left untouched)
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next.giftName;
        delete next.specifications;
        delete next.procurementSource;
        delete next.unitPrice;
        delete next.quantity;
        return next;
      });
      setTouched((prev) => ({
        ...prev,
        giftName: true,
        specifications: false,
        procurementSource: false,
        unitPrice: false,
        quantity: false,
      }));
    } else {
      // 2. Disabling Kahit Ano:
      // Clear Gift Item Name rather than restoring stale values
      setGiftName('');
      // Keep Technical Specifications and Procurement Source blank
      setSpecifications('');
      setProcurementSource('');
      // Do NOT restore a previous image automatically when Kahit ano is switched off
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(null);
      setPreviewUrl(null);
      setIsExistingImage(false);
      setIsImageRemoved(true);
      setImageError(null);
      stagedImageUrlRef.current = undefined;

      // Preserve Additional Notes for Buyer (do not touch notes)
      // Keep price and quantity consistent
      setValidationErrors({});
      setTouched({});
    }
  };

  // Handle Gift Name Change with dynamic clearing of dependent errors
  const handleGiftNameChange = (newName: string) => {
    setGiftName(newName);

    if (newName.trim().length >= 3 || isSurprise) {
      if (validationErrors.giftName) {
        setValidationErrors((prev) => ({ ...prev, giftName: '' }));
      }
    } else if (touched.giftName) {
      if (!newName.trim()) {
        setValidationErrors((prev) => ({ ...prev, giftName: 'Please fill this up.' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, giftName: 'Enter at least 3 characters.' }));
      }
    }

    // Cascade: If upstream gift name becomes invalid, clear errors on dependent fields
    if (!isSurprise && newName.trim().length < 3) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next.specifications;
        delete next.procurementSource;
        delete next.unitPrice;
        delete next.quantity;
        return next;
      });
    }
  };

  // Handle Specifications Change
  const handleSpecificationsChange = (newSpecs: string) => {
    setSpecifications(newSpecs);

    if (newSpecs.trim().length >= 3 || isNA(newSpecs)) {
      if (validationErrors.specifications) {
        setValidationErrors((prev) => ({ ...prev, specifications: '' }));
      }
    } else if (touched.specifications) {
      if (!newSpecs.trim()) {
        setValidationErrors((prev) => ({ ...prev, specifications: 'Please fill this up.' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, specifications: 'Enter at least 3 characters.' }));
      }
    }

    // Cascade: If specs becomes invalid, clear errors on dependent procurement and price
    if (!isSurprise && newSpecs.trim().length < 3 && !isNA(newSpecs)) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next.procurementSource;
        delete next.unitPrice;
        delete next.quantity;
        return next;
      });
    }
  };

  // Handle Procurement Source Change
  const handleProcurementChange = (newSource: string) => {
    setProcurementSource(newSource);

    if (newSource.trim().length >= 3 || isNA(newSource)) {
      if (validationErrors.procurementSource) {
        setValidationErrors((prev) => ({ ...prev, procurementSource: '' }));
      }
    } else if (touched.procurementSource) {
      if (!newSource.trim()) {
        setValidationErrors((prev) => ({ ...prev, procurementSource: 'Please fill this up.' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, procurementSource: 'Enter at least 3 characters.' }));
      }
    }

    // Cascade: If procurement becomes invalid, clear errors on dependent price/quantity
    if (!isSurprise && newSource.trim().length < 3 && !isNA(newSource)) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next.unitPrice;
        delete next.quantity;
        return next;
      });
    }
  };

  // Handle Unit Price Change (strictly rejects non-numeric characters on typing, pasting, or mobile IME)
  const handlePriceChange = (newPrice: string) => {
    const cleaned = isValidPartialPriceInput(newPrice)
      ? newPrice
      : sanitizeUnitPriceInput(newPrice);

    // If invalid characters were attempted and sanitization leaves the value unchanged, ignore cleanly
    if (cleaned === unitPrice && newPrice !== unitPrice) {
      return;
    }

    setUnitPrice(cleaned);
    const valResult = validateUnitPrice(cleaned);
    if (valResult.isValid) {
      if (validationErrors.unitPrice) {
        setValidationErrors((prev) => ({ ...prev, unitPrice: '' }));
      }
    } else if (touched.unitPrice || cleaned === '' || cleaned === '0' || Number(cleaned) > FIELD_LIMITS.PRICE_MAX) {
      setValidationErrors((prev) => ({
        ...prev,
        unitPrice: valResult.error || 'Please enter a valid price between ₱1.00 and ₱9,999.99.',
      }));
    }
  };

  // Immediately block invalid printable keys (letters, '-', '+', '₱', spaces, extra decimals, >2 decimals)
  const handlePriceKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const allowedControlKeys = [
      'Backspace',
      'Delete',
      'Tab',
      'Enter',
      'Escape',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End',
    ];
    if (allowedControlKeys.includes(e.key) || e.key.length !== 1) return;

    const input = e.currentTarget;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const check = evaluateUnitPriceInsertion(input.value, start, end, e.key);
    if (!check.allowed) {
      e.preventDefault();
    }
  };

  // Immediately reject pasting any text containing letters, hyphens, currency symbols, or invalid decimals
  const handlePricePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    const input = e.currentTarget;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const check = evaluateUnitPriceInsertion(input.value, start, end, pasted.trim());
    if (!check.allowed) {
      e.preventDefault();
    }
  };

  // Block invalid characters coming from mobile keyboards, dictation, or IME before insertion
  const handlePriceBeforeInput = (e: React.FormEvent<HTMLInputElement>) => {
    const nativeEvt = e.nativeEvent as InputEvent;
    if (typeof nativeEvt.data === 'string' && nativeEvt.data.length > 0) {
      const input = e.currentTarget;
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      const check = evaluateUnitPriceInsertion(input.value, start, end, nativeEvt.data);
      if (!check.allowed) {
        e.preventDefault();
      }
    }
  };

  // Reject drag-dropping invalid text into the price field
  const handlePriceDrop = (e: React.DragEvent<HTMLInputElement>) => {
    const dropped = e.dataTransfer.getData('text');
    const input = e.currentTarget;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const check = evaluateUnitPriceInsertion(input.value, start, end, dropped.trim());
    if (!check.allowed) {
      e.preventDefault();
    }
  };

  // Handle Quantity Change
  const handleQuantityChange = (newQty: number) => {
    setQuantity(newQty);
    const valResult = validateQuantity(newQty);
    if (valResult.isValid) {
      if (validationErrors.quantity) {
        setValidationErrors((prev) => ({ ...prev, quantity: '' }));
      }
    } else if (touched.quantity) {
      setValidationErrors((prev) => ({ ...prev, quantity: valResult.error || 'Quantity must be at least 1.' }));
    }
  };

  // Handle OnBlur Validation
  const handleBlur = (field: 'giftName' | 'specifications' | 'procurementSource' | 'unitPrice' | 'quantity') => {
    setTouched((prev) => ({ ...prev, [field]: true }));

    if (field === 'giftName' && !isSurprise) {
      const trimmed = giftName.trim();
      if (!trimmed) {
        setValidationErrors((prev) => ({ ...prev, giftName: 'Please fill this up.' }));
      } else if (trimmed.length < 3) {
        setValidationErrors((prev) => ({ ...prev, giftName: 'Enter at least 3 characters.' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, giftName: '' }));
      }
    }

    if (field === 'specifications' && isSpecsEnabled) {
      const trimmed = specifications.trim();
      if (!trimmed) {
        setValidationErrors((prev) => ({ ...prev, specifications: 'Please fill this up.' }));
      } else if (trimmed.length < 3 && !isNA(trimmed)) {
        setValidationErrors((prev) => ({ ...prev, specifications: 'Enter at least 3 characters.' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, specifications: '' }));
      }
    }

    if (field === 'procurementSource' && isProcurementEnabled) {
      const trimmed = procurementSource.trim();
      if (!trimmed) {
        setValidationErrors((prev) => ({ ...prev, procurementSource: 'Please fill this up.' }));
      } else if (trimmed.length < 3 && !isNA(trimmed)) {
        setValidationErrors((prev) => ({ ...prev, procurementSource: 'Enter at least 3 characters.' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, procurementSource: '' }));
      }
    }

    if (field === 'unitPrice' && isPriceAndQtyEditable) {
      const priceVal = validateUnitPrice(unitPrice);
      if (!priceVal.isValid) {
        setValidationErrors((prev) => ({ ...prev, unitPrice: priceVal.error || 'Please fill this up.' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, unitPrice: '' }));
      }
    }

    if (field === 'quantity' && isPriceAndQtyEditable) {
      const qtyVal = validateQuantity(quantity);
      if (!qtyVal.isValid) {
        setValidationErrors((prev) => ({ ...prev, quantity: qtyVal.error || 'Quantity must be at least 1.' }));
      } else {
        setValidationErrors((prev) => ({ ...prev, quantity: '' }));
      }
    }
  };

  // Local Validation before calling server action
  const validateForm = () => {
    const errors: { [key: string]: string } = {};

    // 1. Gift Name
    if (!isSurprise) {
      const trimmed = giftName.trim();
      if (!trimmed) {
        errors.giftName = 'Please fill this up.';
      } else if (trimmed.length < 3) {
        errors.giftName = 'Enter at least 3 characters.';
      }
    }

    // 2. Specifications (only when enabled / specific gift)
    if (isSpecsEnabled) {
      const trimmed = specifications.trim();
      if (!trimmed) {
        errors.specifications = 'Please fill this up.';
      } else if (trimmed.length < 3 && !isNA(trimmed)) {
        errors.specifications = 'Enter at least 3 characters.';
      }
    } else if (!isSurprise && !isGiftNameValid) {
      errors.giftName = errors.giftName || 'Please fill this up.';
    }

    // 3. Procurement Source (only when enabled / specific gift)
    if (isProcurementEnabled) {
      const trimmed = procurementSource.trim();
      if (!trimmed) {
        errors.procurementSource = 'Please fill this up.';
      } else if (trimmed.length < 3 && !isNA(trimmed)) {
        errors.procurementSource = 'Enter at least 3 characters.';
      }
    }

    // 4. Unit Price (only for regular gifts when editable; fixed for Kahit Ano)
    if (!isSurprise && isPriceAndQtyEditable) {
      const priceVal = validateUnitPrice(unitPrice);
      if (!priceVal.isValid) {
        errors.unitPrice = priceVal.error || 'Please fill this up.';
      }
    }

    // 5. Quantity (only for regular gifts when editable; fixed for Kahit Ano)
    if (!isSurprise && isPriceAndQtyEditable) {
      const qtyVal = validateQuantity(quantity);
      if (!qtyVal.isValid) {
        errors.quantity = qtyVal.error || 'Quantity must be at least 1.';
      }
    }

    // 6. Step 6: Any other requests? (ALWAYS REQUIRED in both regular gift and Kahit Ano)
    if (isNotesEnabled) {
      const trimmed = notes.trim();
      if (!trimmed) {
        errors.notes = 'Please fill this up.';
      } else if (trimmed.length < 3 && !isNA(trimmed)) {
        errors.notes = 'Enter at least 3 characters.';
      } else if (trimmed.length > FIELD_LIMITS.NOTES_MAX) {
        errors.notes = `Maximum length is ${FIELD_LIMITS.NOTES_MAX} characters.`;
      }
    } else {
      errors.notes = 'Please fill this up.';
    }

    // 7. Agreement Checkbox
    if (!agreedToRules) {
      errors.agreement = 'Please read and agree to the Monito Monita 2026 Rulebook before submitting.';
    }

    setValidationErrors(errors);

    // Focus the first invalid field
    if (errors.giftName) {
      giftNameInputRef.current?.focus();
    } else if (errors.specifications) {
      specificationsInputRef.current?.focus();
    } else if (errors.procurementSource) {
      procurementSourceInputRef.current?.focus();
    } else if (errors.unitPrice) {
      unitPriceInputRef.current?.focus();
    } else if (errors.quantity) {
      quantityInputRef.current?.focus();
    } else if (errors.notes) {
      notesInputRef.current?.focus();
    } else if (errors.agreement) {
      rulesCheckboxRef.current?.focus();
    }

    return Object.keys(errors).length === 0;
  };

  const buildPayload = (
    confirmOverwrite = false,
    expectedWishlistId?: string,
    overrideImageUrl?: string,
    newlyUploadedImageUrl?: string,
    expectedUpdatedAt?: string,
    expectedParticipantEditedAt?: string | null
  ): SubmitWishlistInput => {
    const trimmedGiftName = giftName.trim();
    const effectiveGiftName = isSurprise ? 'Kahit ano' : trimmedGiftName;
    const isNewGeneral = isGeneralPreference(effectiveGiftName, isSurprise);

    let finalImageUrl: string | undefined = undefined;
    if (isNewGeneral || isSurprise) {
      finalImageUrl = undefined;
    } else if (overrideImageUrl !== undefined) {
      finalImageUrl = overrideImageUrl || undefined;
    } else if (stagedImageUrlRef.current !== undefined) {
      finalImageUrl = stagedImageUrlRef.current;
    } else if (!isImageRemoved && isExistingImage && existing?.imageUrl) {
      finalImageUrl = existing.imageUrl;
    }

    return {
      participantId: participant.id,
      giftName: effectiveGiftName,
      unitPrice: isSurprise ? 500 : parsedPrice,
      quantity: isSurprise ? 1 : quantity,
      isSurprise,
      specifications: isSurprise ? undefined : specifications.trim() || undefined,
      procurementSource: isSurprise ? undefined : procurementSource.trim() || undefined,
      imageUrl: finalImageUrl,
      newlyUploadedImageUrl: isNewGeneral || isSurprise ? undefined : newlyUploadedImageUrl,
      notes: notes.trim() || undefined,
      agreedToRules,
      confirmOverwrite,
      expectedWishlistId,
      expectedUpdatedAt,
      expectedParticipantEditedAt,
      editorAcknowledgment: initialEditorAcknowledgment,
    };
  };

  // Resolves image attachment only when a save/overwrite is actually ready to execute
  const resolveImageForSubmission = async (): Promise<
    | { ok: true; imageUrl: string | undefined; newlyUploadedImageUrl: string | undefined }
    | { ok: false; error: string }
  > => {
    if (isSurprise) {
      stagedImageUrlRef.current = undefined;
      return { ok: true, imageUrl: undefined, newlyUploadedImageUrl: undefined };
    }

    if (selectedFile) {
      const formData = new FormData();
      formData.append('participantId', participant.id);
      formData.append('file', selectedFile);

      const uploadResult = await uploadWishlistImageAction(formData);
      if (!uploadResult.success) {
        return { ok: false, error: uploadResult.error };
      }

      stagedImageUrlRef.current = uploadResult.imageUrl;
      return {
        ok: true,
        imageUrl: uploadResult.imageUrl,
        newlyUploadedImageUrl: uploadResult.imageUrl,
      };
    }

    if (isImageRemoved) {
      stagedImageUrlRef.current = undefined;
      return { ok: true, imageUrl: undefined, newlyUploadedImageUrl: undefined };
    }

    if (isExistingImage && existing?.imageUrl) {
      stagedImageUrlRef.current = existing.imageUrl;
      return { ok: true, imageUrl: existing.imageUrl, newlyUploadedImageUrl: undefined };
    }

    return { ok: true, imageUrl: undefined, newlyUploadedImageUrl: undefined };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return; // Prevent duplicate concurrent submissions
    if (!validateForm()) return;

    setServerError(null);
    setIsConflictError(false);
    setConfirmedSuccess(null);
    setImageError(null);

    // Safe upload lifecycle: when editing an existing wishlist, request overwrite
    // confirmation BEFORE uploading any new image so cancelling never creates orphaned files.
    if (existing) {
      setPendingOverwrite({
        id: existing.id,
        giftName: existing.giftName,
        unitPrice: existing.unitPrice,
        quantity: existing.quantity,
        totalCost: existing.totalCost,
        excess: existing.excess,
        submittedAt: existing.submittedAt,
        updatedAt: existing.versionUpdatedAt ?? existing.updatedAt ?? existing.submittedAt,
        participantEditedAt: existing.versionEditedAt,
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const imageResolution = await resolveImageForSubmission();
      if (!imageResolution.ok) {
        setImageError(imageResolution.error);
        setIsSubmitting(false);
        return;
      }

      const payload = buildPayload(
        false,
        undefined,
        imageResolution.imageUrl,
        imageResolution.newlyUploadedImageUrl
      );
      const result = await submitWishlistAction(payload);

      if (!result.success) {
        // Server cleaned up any newly uploaded object on failure; reset staged ref so retry re-uploads cleanly
        if (imageResolution.newlyUploadedImageUrl) {
          stagedImageUrlRef.current = undefined;
        }

        if (result.code === 'REQUIRES_OVERWRITE_CONFIRMATION') {
          // Open overwrite confirmation modal (concurrent insert race)
          setPendingOverwrite(result.existingWishlist);
          setIsSubmitting(false);
          return;
        }

        if (result.code === 'UNCONFIGURED' && result.isMockFallback) {
          const trimmedGiftName = giftName.trim();
          const effectiveGiftName = trimmedGiftName || (isSurprise ? 'Surprise / Kahit Ano' : '');
          const fallbackImageUrl = isSurprise
            ? undefined
            : imageResolution.imageUrl || previewUrl || undefined;

          // Fallback to local in-memory component state update
          if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
          clearLocalDraft(participant.id);
          setHasSavedDraft(false);
          setResumedDraftBanner(null);
          const fallbackItem: WishlistItem = {
            id: `w-${participant.id}-${Date.now()}`,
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
          if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
          clearLocalDraft(participant.id);
          setHasSavedDraft(false);
          setResumedDraftBanner(null);
          onSaveWishlist(fallbackItem);
          if (onSubmissionSuccess) {
            setIsSubmitting(false);
            onSubmissionSuccess(fallbackItem, false);
            return;
          }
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

      // Success confirmed by Supabase database write — clear local draft backup
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      clearLocalDraft(participant.id);
      setHasSavedDraft(false);
      setResumedDraftBanner(null);
      setDraftSaveState('idle');
      onSaveWishlist(result.item);
      if (onSubmissionSuccess) {
        setIsSubmitting(false);
        onSubmissionSuccess(result.item, false, result.activityEvent);
        return;
      }
      setConfirmedSuccess({
        item: result.item,
        message: result.message,
      });
      // Synchronize form values with confirmed saved item and reset agreement
      setGiftName(result.item.giftName);
      setUnitPrice(result.item.unitPrice.toString());
      setQuantity(result.item.quantity);
      setIsSurprise(result.item.isSurprise);
      setSpecifications(result.item.isSurprise ? '' : (result.item.specifications ?? 'N/A'));
      setProcurementSource(result.item.isSurprise ? '' : (result.item.procurementSource ?? 'N/A'));
      setNotes(result.item.notes ?? 'N/A');
      setSelectedFile(null);
      setPreviewUrl(result.item.imageUrl ?? null);
      setIsExistingImage(Boolean(result.item.imageUrl));
      setIsImageRemoved(false);
      stagedImageUrlRef.current = result.item.imageUrl;
      setImageError(null);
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
    if (!pendingOverwrite || isSubmitting) return;
    setServerError(null);
    setIsConflictError(false);
    setImageError(null);
    setIsSubmitting(true);

    try {
      // Upload any newly selected image ONLY after the participant confirmed the overwrite
      const imageResolution = await resolveImageForSubmission();
      if (!imageResolution.ok) {
        setImageError(imageResolution.error);
        setPendingOverwrite(null);
        setIsSubmitting(false);
        return;
      }

      // Optimistic Concurrency Control: pass exact expectedWishlistId + version timestamps that were confirmed
      const payload = buildPayload(
        true,
        pendingOverwrite.id,
        imageResolution.imageUrl,
        imageResolution.newlyUploadedImageUrl,
        pendingOverwrite.updatedAt,
        pendingOverwrite.participantEditedAt
      );
      const result = await submitWishlistAction(payload);

      if (!result.success) {
        // Server cleaned up any newly uploaded object; restore baseline staged ref for safe retry
        if (imageResolution.newlyUploadedImageUrl) {
          stagedImageUrlRef.current = existing?.imageUrl ?? undefined;
        }

        if (result.code === 'UNCONFIGURED' && result.isMockFallback) {
          const trimmedGiftName = giftName.trim();
          const effectiveGiftName = trimmedGiftName || (isSurprise ? 'Surprise / Kahit Ano' : '');
          const fallbackImageUrl = isSurprise
            ? undefined
            : imageResolution.imageUrl || (isImageRemoved ? undefined : previewUrl || undefined);

          const fallbackItem: WishlistItem = {
            id: existing?.id ?? pendingOverwrite.id,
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
            submittedAt: existing?.submittedAt ?? pendingOverwrite.submittedAt,
            updatedAt: new Date().toISOString(),
            isEdited: true,
          };
          if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
          clearLocalDraft(participant.id);
          setHasSavedDraft(false);
          setResumedDraftBanner(null);
          onSaveWishlist(fallbackItem);
          setPendingOverwrite(null);
          if (onSubmissionSuccess) {
            setIsSubmitting(false);
            onSubmissionSuccess(fallbackItem, true);
            return;
          }
          setConfirmedSuccess({
            item: fallbackItem,
            message:
              'Temporary In-Memory Preview: Your submission has been updated in this browser tab\'s local component state.',
            isMockFallback: true,
          });
          setAgreedToRules(false);
          setValidationErrors({});
          setIsSubmitting(false);
          return;
        }

        if (result.code === 'STALE_OVERWRITE_ATTEMPT') {
          const latestSummary = result.latestWishlist
            ? ` Current saved wishlist: "${result.latestWishlist.giftName}" (₱${result.latestWishlist.totalCost.toLocaleString()}).`
            : '';
          setServerError(`${result.message}${latestSummary}`);
          setIsConflictError(true);
          setPendingOverwrite(null);
          setIsSubmitting(false);
          return;
        }

        setServerError(result.message);
        setPendingOverwrite(null);
        setIsSubmitting(false);
        return;
      }

      // Overwrite confirmed and successfully written — clear local draft backup
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      clearLocalDraft(participant.id);
      setHasSavedDraft(false);
      setResumedDraftBanner(null);
      setDraftSaveState('idle');
      onSaveWishlist(result.item);
      setPendingOverwrite(null);
      if (onSubmissionSuccess) {
        setIsSubmitting(false);
        onSubmissionSuccess(result.item, true, result.activityEvent);
        return;
      }
      setConfirmedSuccess({
        item: result.item,
        message: result.message,
      });
      // Synchronize form values with confirmed saved item and reset agreement
      setGiftName(result.item.giftName);
      setUnitPrice(result.item.unitPrice.toString());
      setQuantity(result.item.quantity);
      setIsSurprise(result.item.isSurprise);
      setSpecifications(result.item.isSurprise ? '' : (result.item.specifications ?? 'N/A'));
      setProcurementSource(result.item.isSurprise ? '' : (result.item.procurementSource ?? 'N/A'));
      setNotes(result.item.notes ?? 'N/A');
      setSelectedFile(null);
      setPreviewUrl(result.item.imageUrl ?? null);
      setIsExistingImage(Boolean(result.item.imageUrl));
      setIsImageRemoved(false);
      stagedImageUrlRef.current = result.item.imageUrl;
      setImageError(null);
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
            {participant.name}&apos;s Wishlist Request
          </h1>
          <p className="text-xs text-stone-500">
            ₱500 gift budget · Family Gift Exchange
          </p>
          <p className="text-xs text-emerald-800 font-medium mt-1">
            Your progress is saved as you go. You can come back anytime to finish your wishlist.
          </p>
          <div className="pt-2">
            <DeadlineCountdown variant="compact" />
          </div>
        </div>

        {/* Current Approval Status Badge */}
        <div className="sm:text-right space-y-1">
          <span className="text-[11px] text-stone-400 font-medium block">Catalog Status</span>
          {existing ? (
            <div className="flex flex-col sm:items-end gap-1">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" /> Live in Family Catalog
              </span>
              {existing.isLate && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/80">
                  <Clock className="w-3 h-3 text-amber-700" /> Submitted Late
                </span>
              )}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-stone-100 text-stone-700 border border-stone-300">
              Not Yet Submitted
            </span>
          )}
          {initialEditorAcknowledgment && (
            <span className="text-[10px] text-stone-500 italic block">
              {initialEditorAcknowledgment === 'self'
                ? '✓ Acknowledged: editing own wishlist'
                : `✓ Acknowledged: editing on ${participant.name}'s behalf`}
            </span>
          )}

          {/* Subtle Live Autosave Status Indicator */}
          <div
            role="status"
            aria-live="polite"
            className="pt-1 flex flex-wrap items-center sm:justify-end gap-1.5 text-[11px]"
          >
            {draftSaveState === 'loading' && (
              <span className="inline-flex items-center gap-1 text-stone-500">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Checking saved draft...</span>
              </span>
            )}
            {draftSaveState === 'saving' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 font-semibold">
                <Loader2 className="w-3 h-3 animate-spin text-[#0f4c3a]" />
                <span>Saving...</span>
              </span>
            )}
            {draftSaveState === 'saved' && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold"
                title={draftLastSavedAt ? `Last saved ${formatPhilippineTimestamp(draftLastSavedAt)}` : undefined}
              >
                <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                <span>Draft saved</span>
              </span>
            )}
            {draftSaveState === 'local_only' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-semibold">
                <Save className="w-3 h-3 text-amber-700" />
                <span>Saved on this device</span>
              </span>
            )}
            {draftSaveState === 'error' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200 font-semibold">
                <CloudOff className="w-3 h-3 text-rose-600 shrink-0" />
                <span>{draftSaveError || 'Unable to save. Please try again.'}</span>
                <button
                  type="button"
                  onClick={() => void persistDraftNow(currentDraftFields, { force: true })}
                  className="underline font-bold text-rose-900 hover:text-rose-700 cursor-pointer"
                >
                  Retry
                </button>
              </span>
            )}
            {hasSavedDraft && draftSaveState !== 'saving' && (
              <button
                type="button"
                onClick={() => setShowDiscardDraftModal(true)}
                className="text-[11px] font-semibold text-stone-500 hover:text-rose-700 underline underline-offset-2 cursor-pointer"
              >
                Discard draft
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Welcome Back / Resume Draft Banner */}
      {resumedDraftBanner && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 text-xs text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
        >
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-[#0f4c3a] shrink-0 mt-0.5">
              <FileEdit className="w-4 h-4" />
            </div>
            <div className="space-y-0.5">
              <p className="font-extrabold text-emerald-950 text-xs sm:text-sm">
                Welcome back! You have an unfinished wishlist. Continue where you left off.
              </p>
              <p className="text-[11px] text-emerald-800 leading-relaxed">
                Restored from your private draft ({formatPhilippineTimestamp(resumedDraftBanner.updatedAt)}).
                {existing
                  ? ' Your published wishlist remains unchanged in the catalog until you click Update & Save Wishlist.'
                  : ' Your draft is private and will not appear in the family catalog until you submit.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
            <button
              type="button"
              onClick={() => focusStep(resumedDraftBanner.resumeStep)}
              className="px-3 py-1.5 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Continue at {DRAFT_STEP_LABELS[resumedDraftBanner.resumeStep] || 'Draft'}
            </button>
            <button
              type="button"
              onClick={() => setShowDiscardDraftModal(true)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-stone-700 hover:text-rose-700 border border-stone-200 hover:border-rose-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              Discard Draft
            </button>
          </div>
        </div>
      )}

      {/* Server Error Alert Banner */}
      {serverError && (
        <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 text-xs text-rose-900 flex items-start gap-3 animate-in fade-in">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-2 flex-1">
            <span className="font-bold text-rose-950 block">
              {isConflictError ? 'Newer Wishlist Version Detected — Update Cancelled' : 'Submission Error'}
            </span>
            <p className="leading-relaxed">{serverError}</p>
            {isConflictError && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Page to Load Latest</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Wishlist Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-8 border border-[#e5ded3] shadow-md space-y-5 sm:space-y-6">
        {/* Surprise Option Switch */}
        <div className="bg-[#FAF7F2] p-4 rounded-xl border border-[#E7E0D5] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-100 flex items-center justify-center text-amber-800">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold text-stone-900 block">
                The &ldquo;Surprise / Kahit Ano&rdquo; Option
              </span>
              <span className="text-[11px] text-stone-500">
                Check this if you want a surprise gift instead of a specific item.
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

        {/* STEP 1: What gift do you want? */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="giftNameInput" className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
              Step 1: What gift do you want? <span className="text-rose-600 font-bold">*</span>
            </label>
            <span className="text-[10px] text-stone-400">Min. 3 characters</span>
          </div>
          <p className="text-xs text-stone-500">
            Enter the name of the gift you want.
          </p>
          <input
            id="giftNameInput"
            ref={giftNameInputRef}
            type="text"
            required
            disabled={isSurprise}
            value={giftName}
            maxLength={FIELD_LIMITS.GIFT_NAME_MAX}
            onChange={(e) => handleGiftNameChange(e.target.value)}
            onBlur={() => handleBlur('giftName')}
            placeholder={
              isSurprise
                ? 'Kahit ano'
                : 'e.g. Uniqlo T-shirt, wall clock, tumbler'
            }
            aria-invalid={!!validationErrors.giftName}
            aria-describedby={validationErrors.giftName ? 'giftNameInput-error' : undefined}
            className={`w-full px-4 py-2.5 rounded-xl border text-sm transition ${
              isSurprise
                ? 'bg-amber-50/70 border-amber-300 font-bold text-stone-800 cursor-not-allowed'
                : validationErrors.giftName
                ? 'border-rose-500 bg-rose-50/40 text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500'
                : 'border-stone-300 bg-white text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]'
            }`}
          />
          {validationErrors.giftName && (
            <span id="giftNameInput-error" className="text-xs font-semibold text-rose-600 flex items-center gap-1 mt-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {validationErrors.giftName}
            </span>
          )}
        </div>

        {/* STEP 2: What color, size, or details do you prefer? */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="specificationsInput" className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
              Step 2: What color, size, or details do you prefer? <span className="text-rose-600 font-bold">*</span>
            </label>
          </div>
          <p className="text-xs text-stone-500">
            Tell us your preferred color, size, material, dimensions, or other important details.
          </p>
          <input
            id="specificationsInput"
            ref={specificationsInputRef}
            type="text"
            required={isSpecsEnabled}
            disabled={!isSpecsEnabled}
            value={specifications}
            maxLength={FIELD_LIMITS.SPECIFICATIONS_MAX}
            onChange={(e) => handleSpecificationsChange(e.target.value)}
            onBlur={() => handleBlur('specifications')}
            placeholder={
              isSurprise
                ? 'Not applicable for Kahit ano / Surprise requests'
                : isSpecsEnabled
                ? 'e.g. Black, size Medium, stainless steel (or enter N/A)'
                : 'Enter your gift name above first to unlock this field.'
            }
            aria-invalid={!!validationErrors.specifications}
            aria-describedby={validationErrors.specifications ? 'specificationsInput-error' : undefined}
            className={`w-full px-4 py-2.5 rounded-xl border text-sm transition ${
              !isSpecsEnabled
                ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed placeholder-stone-400 opacity-75'
                : validationErrors.specifications
                ? 'border-rose-500 bg-rose-50/40 text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500'
                : 'border-stone-300 bg-white text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]'
            }`}
          />
          {validationErrors.specifications && isSpecsEnabled && (
            <span id="specificationsInput-error" className="text-xs font-semibold text-rose-600 flex items-center gap-1 mt-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {validationErrors.specifications}
            </span>
          )}
          {!isSpecsEnabled && !isSurprise && (
            <span className="text-[11px] text-stone-400 flex items-center gap-1">
              <Lock className="w-3 h-3 text-stone-400 shrink-0" />
              Enter your gift name above first to unlock this field.
            </span>
          )}
          {isSurprise && (
            <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
              Not applicable for Kahit ano / Surprise requests
            </span>
          )}
        </div>

        {/* STEP 3: Where can we buy it? */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="procurementSourceInput" className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
              Step 3: Where can we buy it? <span className="text-rose-600 font-bold">*</span>
            </label>
          </div>
          <p className="text-xs text-stone-500">
            Share an online shopping link or the name of a physical store.
          </p>
          <input
            id="procurementSourceInput"
            ref={procurementSourceInputRef}
            type="text"
            required={isProcurementEnabled}
            disabled={!isProcurementEnabled}
            value={procurementSource}
            maxLength={FIELD_LIMITS.PROCUREMENT_SOURCE_MAX}
            onChange={(e) => handleProcurementChange(e.target.value)}
            onBlur={() => handleBlur('procurementSource')}
            placeholder={
              isSurprise
                ? 'Not applicable for Kahit ano / Surprise requests'
                : isProcurementEnabled
                ? 'e.g. Shopee link, SM Department Store, Uniqlo (or enter N/A)'
                : 'Complete the previous step first to unlock this field.'
            }
            aria-invalid={!!validationErrors.procurementSource}
            aria-describedby={validationErrors.procurementSource ? 'procurementSourceInput-error' : undefined}
            className={`w-full px-4 py-2.5 rounded-xl border text-sm transition ${
              !isProcurementEnabled
                ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed placeholder-stone-400 opacity-75'
                : validationErrors.procurementSource
                ? 'border-rose-500 bg-rose-50/40 text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500'
                : 'border-stone-300 bg-white text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]'
            }`}
          />
          {validationErrors.procurementSource && isProcurementEnabled && (
            <span id="procurementSourceInput-error" className="text-xs font-semibold text-rose-600 flex items-center gap-1 mt-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {validationErrors.procurementSource}
            </span>
          )}
          {isSpecsEnabled && !isProcurementEnabled && !isSurprise && (
            <span className="text-[11px] text-stone-400 flex items-center gap-1">
              <Lock className="w-3 h-3 text-stone-400 shrink-0" />
              Complete the previous step first to unlock this field.
            </span>
          )}
          {isSurprise && (
            <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
              Not applicable for Kahit ano / Surprise requests
            </span>
          )}
        </div>

        {/* STEP 4 & STEP 5: Price & Quantity */}
        <div className="space-y-4 pt-1">
          {/* Active unlock message if Step 4/5 is the currently locked step */}
          {isProcurementEnabled && !isNumericFieldsEnabled && !isSurprise && (
            <div className="text-[11px] text-stone-400 flex items-center gap-1">
              <Lock className="w-3 h-3 text-stone-400 shrink-0" />
              <span>Complete the previous step first to unlock this field.</span>
            </div>
          )}

          {isSurprise && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>Fixed for Kahit Ano:</strong> Unit price is fixed at ₱500.00 and quantity is fixed at 1 (subsidized in full with ₱0.00 excess).
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Step 4: Unit Price */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="unitPriceInput" className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                  Step 4: How much does it cost? <span className="text-rose-600 font-bold">*</span>
                </label>
                <span className="text-[10px] text-stone-400">₱1.00 – ₱9,999.99</span>
              </div>
              <p className="text-xs text-stone-500">
                Enter the price for one item in Philippine pesos.
              </p>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-stone-400">
                  ₱
                </span>
                <input
                  id="unitPriceInput"
                  ref={unitPriceInputRef}
                  type="text"
                  inputMode="decimal"
                  pattern="[0-9]*[.]?[0-9]{0,2}"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={!isNumericFieldsEnabled}
                  value={isSurprise ? '500' : unitPrice}
                  onKeyDown={handlePriceKeyDown}
                  onBeforeInput={handlePriceBeforeInput}
                  onPaste={handlePricePaste}
                  onDrop={handlePriceDrop}
                  onChange={(e) => handlePriceChange(e.target.value)}
                  onBlur={() => handleBlur('unitPrice')}
                  placeholder="450.00"
                  aria-invalid={!!validationErrors.unitPrice}
                  aria-describedby={validationErrors.unitPrice ? 'unitPriceInput-error' : undefined}
                  className={`w-full pl-8 pr-4 py-2.5 rounded-xl border text-sm font-semibold transition ${
                    !isNumericFieldsEnabled
                      ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed opacity-75'
                      : validationErrors.unitPrice
                      ? 'border-rose-500 bg-rose-50/40 text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500'
                      : 'border-stone-300 bg-white text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]'
                  }`}
                />
              </div>
              {validationErrors.unitPrice && isNumericFieldsEnabled && (
                <span id="unitPriceInput-error" className="text-xs font-semibold text-rose-600 flex items-center gap-1 mt-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {validationErrors.unitPrice}
                </span>
              )}
            </div>

            {/* Step 5: Quantity */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="quantityInput" className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                  Step 5: How many do you want? <span className="text-rose-600 font-bold">*</span>
                </label>
                <span className="text-[10px] text-stone-400">1 – 10 items</span>
              </div>
              <p className="text-xs text-stone-500">
                Enter the number of items you want.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!isNumericFieldsEnabled}
                  onClick={() => handleQuantityChange(Math.max(1, quantity - 1))}
                  className="w-10 h-10 rounded-xl bg-stone-100 hover:bg-stone-200 disabled:opacity-50 disabled:cursor-not-allowed text-stone-700 font-bold flex items-center justify-center transition-colors cursor-pointer"
                >
                  -
                </button>
                <input
                  id="quantityInput"
                  ref={quantityInputRef}
                  type="number"
                  min={FIELD_LIMITS.QUANTITY_MIN}
                  max={FIELD_LIMITS.QUANTITY_MAX}
                  disabled={!isNumericFieldsEnabled}
                  value={isSurprise ? 1 : quantity}
                  onChange={(e) => handleQuantityChange(parseInt(e.target.value, 10) || 1)}
                  onBlur={() => handleBlur('quantity')}
                  aria-invalid={!!validationErrors.quantity}
                  aria-describedby={validationErrors.quantity ? 'quantityInput-error' : undefined}
                  className={`w-full text-center py-2 rounded-xl border font-bold text-sm transition ${
                    !isNumericFieldsEnabled
                      ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed opacity-75'
                      : validationErrors.quantity
                      ? 'border-rose-500 bg-rose-50/40 text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500'
                      : 'border-stone-300 bg-white text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]'
                  }`}
                />
                <button
                  type="button"
                  disabled={!isNumericFieldsEnabled}
                  onClick={() => handleQuantityChange(Math.min(10, quantity + 1))}
                  className="w-10 h-10 rounded-xl bg-stone-100 hover:bg-stone-200 disabled:opacity-50 disabled:cursor-not-allowed text-stone-700 font-bold flex items-center justify-center transition-colors cursor-pointer"
                >
                  +
                </button>
              </div>
              {validationErrors.quantity && isNumericFieldsEnabled && (
                <span id="quantityInput-error" className="text-xs font-semibold text-rose-600 flex items-center gap-1 mt-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {validationErrors.quantity}
                </span>
              )}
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
                  ₱{totalCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                  ₱{excess.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {excess > 0 ? (
              <p className="text-[11px] text-amber-800 leading-relaxed bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                ⚠️ <strong>Overage Obligation:</strong> Your total requested cost exceeds ₱500. You agree to reimburse <strong>₱{excess.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> to your donor on Revelation Day upon presentation of receipt.
              </p>
            ) : (
              <p className="text-[11px] text-emerald-800 leading-relaxed bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">
                ✓ This gift request fits completely within the ₱500.00 subsidized budget.
              </p>
            )}
          </div>
        </div>

        {/* OPTIONAL SECTION: Picture of the gift */}
        <div className="space-y-2 pt-2 border-t border-stone-200">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
              Picture of the gift (Optional)
            </label>
            <span className="text-[10px] text-stone-400">JPG, JPEG, or PNG · Max 5 MB</span>
          </div>
          <p className="text-xs text-stone-500">
            Attach a JPG or PNG photo or screenshot of the gift you want. Maximum file size: 5 MB.
          </p>

          {isSurprise ? (
            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Image upload is disabled for Kahit ano / Surprise requests. Your Secret Santa will pick something special for you!
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              {previewUrl ? (
                <div className="relative rounded-2xl border border-stone-200 bg-stone-50 p-3 sm:p-4 flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-xl overflow-hidden bg-white border border-stone-200 shrink-0 shadow-xs flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Gift preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 space-y-1 text-center sm:text-left min-w-0">
                    <p className="text-sm font-semibold text-stone-800 truncate">
                      {selectedFile ? selectedFile.name : 'Saved gift image'}
                    </p>
                    <p className="text-xs text-stone-500">
                      {selectedFile
                        ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Ready to upload`
                        : 'Current image on file'}
                    </p>
                    <p className="text-[11px] text-stone-400">
                      Public image — anyone viewing the wishlist can see this photo.
                    </p>
                    <div className="flex items-center justify-center sm:justify-start gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition shadow-2xs"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Replace photo</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition shadow-2xs"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label="Upload photo of gift"
                  className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 outline-hidden focus:ring-2 focus:ring-[#0f4c3a] ${
                    isDragging
                      ? 'border-[#0f4c3a] bg-emerald-50/50'
                      : 'border-stone-300 hover:border-stone-400 bg-stone-50/50 hover:bg-stone-50'
                  }`}
                >
                  <div className="w-12 h-12 rounded-full bg-emerald-100/60 text-[#0f4c3a] flex items-center justify-center">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-stone-800">
                      Click to select or drag and drop
                    </span>
                    <p className="text-xs text-stone-500 mt-0.5">
                      JPG, JPEG, or PNG up to 5 MB
                    </p>
                  </div>
                  <span className="text-[11px] text-stone-400">
                    Screenshots or product photos from Shopee, Lazada, etc.
                  </span>
                </div>
              )}

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Upload photo of gift"
              />

              {imageError && (
                <span className="text-xs font-semibold text-rose-600 flex items-center gap-1 mt-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {imageError}
                </span>
              )}
            </div>
          )}
        </div>

        {/* STEP 6: Any other requests? */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="notesInput" className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
              Step 6: Any other requests? <span className="text-rose-600 font-bold">*</span>
            </label>
            <span className="text-[10px] text-stone-400">{notes.length} / {FIELD_LIMITS.NOTES_MAX} characters</span>
          </div>
          <p className="text-xs text-stone-500">
            Add anything else we should know about your gift. If you have no additional requests, enter N/A.
          </p>
          <textarea
            id="notesInput"
            ref={notesInputRef}
            rows={3}
            disabled={!isNotesEnabled}
            value={notes}
            maxLength={FIELD_LIMITS.NOTES_MAX}
            onChange={(e) => {
              setNotes(e.target.value);
              if (validationErrors.notes) {
                const trimmed = e.target.value.trim();
                if (trimmed.length >= 3 || isNA(trimmed)) {
                  setValidationErrors((prev) => ({ ...prev, notes: '' }));
                }
              }
            }}
            onBlur={() => {
              if (!isNotesEnabled) return;
              const trimmed = notes.trim();
              if (!trimmed) {
                setValidationErrors((prev) => ({ ...prev, notes: 'Please fill this up.' }));
              } else if (trimmed.length < 3 && !isNA(trimmed)) {
                setValidationErrors((prev) => ({ ...prev, notes: 'Enter at least 3 characters.' }));
              }
            }}
            aria-invalid={!!validationErrors.notes}
            aria-describedby={validationErrors.notes ? 'notesInput-error' : undefined}
            placeholder={
              isNotesEnabled
                ? 'e.g. Please avoid a different color. If you have no additional requests, enter N/A.'
                : 'Complete the previous step first to unlock this field.'
            }
            className={`w-full px-4 py-2.5 rounded-xl border text-sm transition ${
              !isNotesEnabled
                ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed placeholder-stone-400 opacity-75'
                : validationErrors.notes
                ? 'border-rose-400 bg-rose-50/40 text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-rose-500'
                : 'border-stone-300 bg-white text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]'
            }`}
          />
          {validationErrors.notes && (
            <span id="notesInput-error" className="text-xs text-rose-600 block font-medium flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {validationErrors.notes}
            </span>
          )}
          {isNumericFieldsEnabled && !isNotesEnabled && (
            <span className="text-[11px] text-stone-400 flex items-center gap-1">
              <Lock className="w-3 h-3 text-stone-400 shrink-0" />
              Complete the previous step first to unlock this field.
            </span>
          )}
          <span className="text-[11px] text-stone-500 block">
            Enter <strong>N/A</strong> if you have no additional requests.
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

          {/* Agreement Helper Message */}
          <div
            className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors ${
              !isFormCompleteAndValid
                ? 'bg-amber-50/70 border-amber-200 text-amber-800'
                : !agreedToRules
                ? 'bg-blue-50 border-blue-200 text-blue-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            {!isFormCompleteAndValid ? (
              <>
                <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Complete all required fields above to unlock the family agreement.</span>
              </>
            ) : !agreedToRules ? (
              <>
                <Info className="w-4 h-4 text-blue-600 shrink-0" />
                <span>All required fields are complete! Please review the terms above and check the box below to agree.</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Rules agreed! You can now submit your wishlist.</span>
              </>
            )}
          </div>

          <div className="pt-2 border-t border-[#E7E0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <label
              className={`flex items-start sm:items-center gap-2.5 select-none ${
                !isFormCompleteAndValid ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                id="rulesAgreementCheckbox"
                ref={rulesCheckboxRef}
                disabled={!isFormCompleteAndValid}
                checked={agreedToRules}
                onChange={(e) => {
                  if (!isFormCompleteAndValid) return;
                  setAgreedToRules(e.target.checked);
                  if (validationErrors.agreement) {
                    setValidationErrors((prev) => ({ ...prev, agreement: '' }));
                  }
                }}
                aria-invalid={!!validationErrors.agreement}
                aria-describedby={validationErrors.agreement ? 'rulesAgreement-error' : undefined}
                className={`mt-0.5 sm:mt-0 w-4 h-4 text-[#0f4c3a] border-stone-300 rounded focus:ring-[#0f4c3a] ${
                  !isFormCompleteAndValid ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                }`}
              />
              <span
                className={`text-xs font-bold ${
                  !isFormCompleteAndValid ? 'text-stone-400' : 'text-stone-800'
                }`}
              >
                I have read and agree to the Monito Monita 2026 Rulebook.
              </span>
            </label>

            <a
              href="/rules"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f4c3a] hover:text-emerald-800 underline underline-offset-4 hover:bg-emerald-50 px-2.5 py-1 rounded-lg transition-colors shrink-0 self-start sm:self-auto"
              title="Open the Monito Monita 2026 Rulebook in a new tab"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#0f4c3a]" />
              <span>Read the Rulebook</span>
              <ExternalLink className="w-3 h-3 text-stone-400" />
            </a>
          </div>
          {validationErrors.agreement && (
            <span id="rulesAgreement-error" className="text-xs text-rose-600 block mt-1.5 font-medium flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {validationErrors.agreement}
            </span>
          )}
        </div>

        {/* Action Buttons: Reset, Save & Finish Later, Top, and Primary Submit */}
        <div className="pt-4 border-t border-stone-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <span className="text-xs text-stone-500 text-center sm:text-left order-2 sm:order-1">
            Final submission publishes your wishlist to the family catalog. Drafts stay private.
          </span>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5 order-1 sm:order-2">
            {/* Reset Button */}
            <button
              type="button"
              disabled={isSubmitting || isSavingAndLeaving}
              onClick={handleReset}
              className={`px-3.5 py-3 font-bold text-xs sm:text-sm rounded-xl transition-all border border-stone-300 shadow-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                isSubmitting || isSavingAndLeaving
                  ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed'
                  : 'bg-white hover:bg-rose-50 text-stone-700 hover:text-rose-700 hover:border-rose-300 active:scale-95'
              }`}
              title="Reset all form fields to initial values"
            >
              <RotateCcw className="w-4 h-4 text-stone-500" />
              <span>Reset</span>
            </button>

            {/* Secondary Action: Save and Finish Later */}
            <button
              type="button"
              disabled={isSubmitting || isSavingAndLeaving}
              onClick={() => void handleSaveAndFinishLater()}
              className={`px-4 py-3 font-bold text-xs sm:text-sm rounded-xl transition-all border shadow-xs flex items-center justify-center gap-1.5 ${
                isSubmitting || isSavingAndLeaving
                  ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300 cursor-pointer active:scale-95'
              }`}
              title="Save your unfinished draft privately and return later"
            >
              {isSavingAndLeaving ? (
                <>
                  <Loader2 className="w-4 h-4 text-amber-700 animate-spin" />
                  <span>Saving Draft...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 text-amber-700" />
                  <span>Save and Finish Later</span>
                </>
              )}
            </button>

            {/* Back to Top Button */}
            <BackToTopButton variant="inline" label="Top" />

            {/* Primary Submit Button */}
            <button
              type="submit"
              disabled={!isFormCompleteAndValid || !agreedToRules || isSubmitting || isSavingAndLeaving}
              className={`px-5 sm:px-6 py-3 font-bold text-xs sm:text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 ${
                isFormCompleteAndValid && agreedToRules && !isSubmitting && !isSavingAndLeaving
                  ? 'bg-[#0f4c3a] hover:bg-[#0a3528] text-white hover:shadow-lg cursor-pointer active:scale-95'
                  : 'bg-stone-300 text-stone-500 cursor-not-allowed opacity-75'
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
        </div>
      </form>

      {/* DISCARD SAVED DRAFT CONFIRMATION MODAL */}
      {showDiscardDraftModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discard-draft-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-rose-800 font-extrabold text-sm">
                <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
                <h2 id="discard-draft-title">Discard Saved Draft?</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowDiscardDraftModal(false)}
                disabled={isDiscardingDraft}
                aria-label="Close dialog"
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              This will permanently remove your unfinished draft progress for{' '}
              <strong>{participant.name}</strong>.
              {existing
                ? ' Your already-published wishlist in the family catalog will remain untouched.'
                : ' You can start a fresh wishlist anytime.'}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDiscardingDraft}
                onClick={() => setShowDiscardDraftModal(false)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Keep Draft
              </button>
              <button
                type="button"
                disabled={isDiscardingDraft}
                onClick={() => void handleConfirmDiscardDraft()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                {isDiscardingDraft ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Discarding...</span>
                  </>
                ) : (
                  <span>Yes, Discard Draft</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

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
                  Registered: {formatPhilippineTimestamp(pendingOverwrite.submittedAt)}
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
