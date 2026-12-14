'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link, { useLinkStatus } from 'next/link';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  Unlock,
  Eye,
  AlertCircle,
  Calendar,
  Gift,
  Search,
  ExternalLink,
  RotateCcw,
  Sparkles,
  LogOut,
  Key,
  Loader2,
  Trash2,
  AlertTriangle,
  FileDown,
  FileText,
  FileSpreadsheet,
  X,
  StickyNote,
  Pencil,
  Plus,
  SlidersHorizontal,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { Participant } from '../types';
import {
  SUBMISSION_DEADLINE_ISO,
  SUBMISSION_DEADLINE_SHORT_DATE,
  formatPhilippineTimestamp,
} from '../lib/constants/deadline';
import {
  ORGANIZER_NOTE_MAX_LENGTH,
  validateOrganizerNoteInput,
} from '../lib/organizer/notes';
import {
  ActiveRosterFilterChip,
  DEFAULT_ROSTER_FILTERS,
  OrganizerRosterFilters,
  OrganizerRosterSort,
  OrganizerSortableColumn,
  OrganizerStatusFilter,
  ROSTER_SORT_OPTIONS,
  ROSTER_STATUS_OPTIONS,
  filterAndSortOrganizerRoster,
  getActiveRosterFilterChips,
  getColumnSortDirection,
  getEffectiveEditedAt,
  getNextSortForColumn,
  getRosterFilterValidationHint,
  hasActiveRosterControls,
} from '../lib/organizer/rosterFilter';
import {
  loginOrganizerAction,
  logoutOrganizerAction,
  getOrganizerSessionStatusAction,
  getOrganizerAuditDataAction,
  updateFulfillmentAction,
  saveOrganizerNoteAction,
  forceDeleteWishlistAction,
  OrganizerAuditRecord,
} from '../app/actions/organizer';
import { BackToTopButton } from './BackToTopButton';

interface OrganizerDashboardProps {
  participants: Participant[];
  onApproveWishlist: (participantId: string) => void;
  onRejectWishlist: (participantId: string, reason: string) => void;
  onToggleFulfillment: (participantId: string, status: boolean) => void;
  onUpdatePickedBy: (participantId: string, donorName: string) => void;
  onDeleteWishlist?: (participantId: string) => void;
}

const TrackerShortcutLabel: React.FC<{ isNavigating: boolean }> = ({ isNavigating }) => {
  const { pending } = useLinkStatus();
  const busy = isNavigating || pending;
  return (
    <>
      {busy ? (
        <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 animate-spin shrink-0" />
      ) : (
        <Gift className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
      )}
      <span>{busy ? 'Opening Tracker...' : 'Christmas Day Gift Tracker →'}</span>
    </>
  );
};

interface SortableHeaderCellProps {
  column: OrganizerSortableColumn;
  label: string;
  align?: 'left' | 'right';
  sortBy: OrganizerRosterSort;
  onSort: (column: OrganizerSortableColumn) => void;
}

const SortableHeaderCell: React.FC<SortableHeaderCellProps> = ({
  column,
  label,
  align = 'left',
  sortBy,
  onSort,
}) => {
  const direction = getColumnSortDirection(column, sortBy);
  const ariaSort: 'ascending' | 'descending' | 'none' =
    direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none';
  const nextSort = getNextSortForColumn(column, sortBy);
  const nextSortLabel =
    ROSTER_SORT_OPTIONS.find((opt) => opt.value === nextSort)?.label || label;

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={`py-2.5 px-3.5 text-[11px] whitespace-nowrap align-middle ${
        align === 'right' ? 'text-right' : 'text-left'
      }`}
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        title={`Click to sort — ${nextSortLabel}`}
        aria-label={`Sort by ${label}: ${nextSortLabel}`}
        className={`group inline-flex items-center gap-1 py-1 px-1 -mx-1 rounded-md uppercase tracking-wider font-bold text-[11px] transition-colors cursor-pointer select-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a]/40 ${
          align === 'right' ? 'justify-end' : 'justify-start'
        } ${
          direction
            ? 'text-[#0f4c3a] hover:text-[#092f24]'
            : 'text-stone-600 hover:text-stone-900'
        }`}
      >
        <span className="pointer-events-none">{label}</span>
        {direction === 'asc' ? (
          <ArrowUp
            className="w-3 h-3 text-[#0f4c3a] shrink-0 pointer-events-none"
            aria-hidden="true"
          />
        ) : direction === 'desc' ? (
          <ArrowDown
            className="w-3 h-3 text-[#0f4c3a] shrink-0 pointer-events-none"
            aria-hidden="true"
          />
        ) : (
          <ArrowUpDown
            className="w-3 h-3 text-stone-400 group-hover:text-stone-600 shrink-0 pointer-events-none transition-colors"
            aria-hidden="true"
          />
        )}
      </button>
    </th>
  );
};

export const OrganizerDashboard: React.FC<OrganizerDashboardProps> = ({
  participants,
  onToggleFulfillment,
  onUpdatePickedBy,
  onDeleteWishlist,
}) => {
  // Session authentication state (null = checking initial session, false = locked, true = unlocked)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [passphraseInput, setPassphraseInput] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard content state
  const [activeSubTab, setActiveSubTab] = useState<'roster' | 'fulfillment' | 'settings'>('roster');
  const [rosterFilters, setRosterFilters] = useState<OrganizerRosterFilters>(DEFAULT_ROSTER_FILTERS);
  const [rosterSortBy, setRosterSortBy] = useState<OrganizerRosterSort>('default');
  const [showMobileAdvancedFilters, setShowMobileAdvancedFilters] = useState<boolean>(false);

  // Organizer Note modal & per-participant state (supports all participants with or without a wishlist)
  const [noteModalTarget, setNoteModalTarget] = useState<{
    participantId: string;
    participantName: string;
    groupName: string;
    giftName?: string;
    existingNote?: string;
  } | null>(null);
  const [noteInput, setNoteInput] = useState<string>('');
  const [noteValidationError, setNoteValidationError] = useState<string | null>(null);
  const [noteServerError, setNoteServerError] = useState<string | null>(null);
  const [isSavingNote, setIsSavingNote] = useState<boolean>(false);
  const [clearingNoteParticipantId, setClearingNoteParticipantId] = useState<string | null>(null);
  const [expandedNoteIds, setExpandedNoteIds] = useState<Record<string, boolean>>({});
  const noteTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Quick-inspect gift details modal (lets organizers inspect truncated long gift names cleanly)
  const [inspectingGiftRecord, setInspectingGiftRecord] = useState<OrganizerAuditRecord | null>(null);

  // Live confidential records from server-side query
  const [auditRecords, setAuditRecords] = useState<OrganizerAuditRecord[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);
  const [isMockFallback, setIsMockFallback] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Force Delete Wishlist state (destructive action modal)
  const [pendingDeleteTarget, setPendingDeleteTarget] = useState<{
    participantId: string;
    participantName: string;
    giftName: string;
    wishlistId?: string;
  } | null>(null);
  const [isDeletingWishlist, setIsDeletingWishlist] = useState<boolean>(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState<string | null>(null);

  // Export report states
  const [downloadingFormat, setDownloadingFormat] = useState<'pdf' | 'excel' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Navigation pending guard for Christmas Day Gift Tracker shortcut
  const [isNavigatingToTracker, setIsNavigatingToTracker] = useState<boolean>(false);

  // Picture preview modal state
  const [previewImageModal, setPreviewImageModal] = useState<{
    imageUrl: string;
    giftName: string;
    participantName: string;
  } | null>(null);

  // Controlled donor input and asynchronous save states (Fix 1)
  const [donorSaveStatus, setDonorSaveStatus] = useState<Record<string, 'idle' | 'saving' | 'saved' | 'error'>>({});
  const [donorSaveError, setDonorSaveError] = useState<Record<string, string>>({});
  const donorLastSaved = useRef<Record<string, string>>({});
  const donorRequestId = useRef<Record<string, number>>({});

  // Convert props participants into fallback records if Supabase is unconfigured
  const buildFallbackRecords = useCallback((): OrganizerAuditRecord[] => {
    return participants.map((p) => ({
      participantId: p.id,
      name: p.name,
      groupId: p.groupId,
      groupName: p.groupName,
      organizerNote: p.activeWishlist?.rejectionReason,
      wishlist: p.activeWishlist
        ? {
            id: p.activeWishlist.id,
            giftName: p.activeWishlist.giftName,
            unitPrice: p.activeWishlist.unitPrice,
            quantity: p.activeWishlist.quantity,
            totalCost: p.activeWishlist.totalCost,
            excess: p.activeWishlist.excess,
            imageUrl: p.activeWishlist.imageUrl,
            organizerNote: p.activeWishlist.rejectionReason,
            status: p.activeWishlist.status,
            submittedAt: p.activeWishlist.submittedAt,
            updatedAt: p.activeWishlist.updatedAt,
            editedAt: p.activeWishlist.isEdited ? p.activeWishlist.updatedAt : undefined,
            isLate: p.activeWishlist.isLate,
            isEdited: p.activeWishlist.isEdited,
            editorAcknowledgment: p.activeWishlist.editorAcknowledgment,
            editorAcknowledgedAt: p.activeWishlist.editorAcknowledgedAt,
          }
        : undefined,
      fulfillment: {
        grantedOnTheDay: p.fulfillment?.grantedOnTheDay ?? null,
        pickedBy: p.fulfillment?.pickedBy || '',
        notes: p.fulfillment?.notes,
      },
    }));
  }, [participants]);

  // Load confidential audit data from protected Server Action
  const loadAuditData = useCallback(async () => {
    setIsLoadingAudit(true);
    setActionFeedback(null);

    const res = await getOrganizerAuditDataAction();

    if (res.success) {
      setAuditRecords(res.records);
      setIsMockFallback(false);
      const initialSaved: Record<string, string> = {};
      res.records.forEach((r) => {
        initialSaved[r.participantId] = r.fulfillment?.pickedBy || '';
      });
      donorLastSaved.current = initialSaved;
    } else if (res.code === 'UNCONFIGURED') {
      // In local dev without live database, fall back safely to props roster
      const fallback = buildFallbackRecords();
      setAuditRecords(fallback);
      setIsMockFallback(true);
      const initialSaved: Record<string, string> = {};
      fallback.forEach((r) => {
        initialSaved[r.participantId] = r.fulfillment?.pickedBy || '';
      });
      donorLastSaved.current = initialSaved;
    } else if (res.code === 'UNAUTHORIZED') {
      setIsAuthenticated(false);
      setAuthError('Your organizer session has expired or is invalid. Please enter the passphrase again.');
    } else {
      console.warn('[OrganizerDashboard] Audit load warning:', res.message);
      const fallback = buildFallbackRecords();
      setAuditRecords(fallback);
      setIsMockFallback(true);
      const initialSaved: Record<string, string> = {};
      fallback.forEach((r) => {
        initialSaved[r.participantId] = r.fulfillment?.pickedBy || '';
      });
      donorLastSaved.current = initialSaved;
    }

    setIsLoadingAudit(false);
  }, [buildFallbackRecords]);

  // Check initial session status on mount
  useEffect(() => {
    let isMounted = true;

    async function checkSession() {
      try {
        const { isAuthenticated: authed } = await getOrganizerSessionStatusAction();
        if (!isMounted) return;

        setIsAuthenticated(authed);
        if (authed) {
          await loadAuditData();
        }
      } catch {
        if (isMounted) setIsAuthenticated(false);
      }
    }

    checkSession();

    return () => {
      isMounted = false;
    };
  }, [loadAuditData]);

  // Handle Passphrase Authentication
  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphraseInput.trim()) {
      setAuthError('Please enter the organizer passphrase.');
      return;
    }

    setIsAuthenticating(true);
    setAuthError(null);

    try {
      const res = await loginOrganizerAction(passphraseInput);
      if (res.success) {
        setIsAuthenticated(true);
        setPassphraseInput('');
        await loadAuditData();
      } else {
        setAuthError(res.message);
      }
    } catch {
      setAuthError('An unexpected authentication error occurred. Please try again.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Handle Organizer Logout / Lock
  const handleLock = async () => {
    try {
      await logoutOrganizerAction();
    } catch {
      // ignore
    }
    setIsAuthenticated(false);
    setAuditRecords([]);
    setPassphraseInput('');
    setAuthError(null);
  };

  // Auto-focus note textarea and bind Escape key when Organizer Note Modal is open
  useEffect(() => {
    if (!noteModalTarget) return;

    const focusTimer = window.setTimeout(() => {
      noteTextareaRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSavingNote) {
        setNoteModalTarget(null);
        setNoteInput('');
        setNoteValidationError(null);
        setNoteServerError(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [noteModalTarget, isSavingNote]);

  // Open Organizer Note Modal for any participant (with or without a wishlist)
  const openNoteModal = (record: OrganizerAuditRecord) => {
    const existingNote = record.organizerNote ?? record.wishlist?.organizerNote ?? '';
    setNoteModalTarget({
      participantId: record.participantId,
      participantName: record.name,
      groupName: record.groupName,
      giftName: record.wishlist?.giftName,
      existingNote: existingNote || undefined,
    });
    setNoteInput(existingNote);
    setNoteValidationError(null);
    setNoteServerError(null);
  };

  const closeNoteModal = () => {
    if (isSavingNote) return;
    setNoteModalTarget(null);
    setNoteInput('');
    setNoteValidationError(null);
    setNoteServerError(null);
  };

  // Apply confirmed organizer note update to local confidential audit state
  const applyNoteToAuditRecords = (participantId: string, savedNote: string | null) => {
    const normalized = savedNote || undefined;
    setAuditRecords((prev) =>
      prev.map((r) =>
        r.participantId === participantId
          ? {
              ...r,
              organizerNote: normalized,
              wishlist: r.wishlist ? { ...r.wishlist, organizerNote: normalized } : undefined,
            }
          : r
      )
    );
  };

  // Handle Organizer Note Save (Add or Edit) — awaits confirmed persistence before closing modal
  const handleSaveNote = async () => {
    if (!noteModalTarget || isSavingNote) return;

    const { participantId, participantName, existingNote } = noteModalTarget;
    const trimmed = noteInput.trim();

    if (!trimmed) {
      setNoteValidationError(
        existingNote
          ? 'Note is empty. Click "Remove Note" to clear it, or enter a note to save.'
          : 'Please enter a note before saving.'
      );
      return;
    }

    const validation = validateOrganizerNoteInput(trimmed, { requireNonEmpty: true });
    if (!validation.valid) {
      setNoteValidationError(validation.message);
      return;
    }

    const cleanNote = validation.normalizedNote!;
    setNoteValidationError(null);
    setNoteServerError(null);
    setIsSavingNote(true);
    setActionFeedback(null);

    try {
      if (isMockFallback) {
        applyNoteToAuditRecords(participantId, cleanNote);
        setNoteModalTarget(null);
        setNoteInput('');
        setActionFeedback({
          type: 'success',
          message: `(Local Preview) Organizer note saved for ${participantName}.`,
        });
        return;
      }

      const res = await saveOrganizerNoteAction({
        participantId,
        note: cleanNote,
      });

      if (!res.success) {
        if (res.code === 'UNAUTHORIZED') {
          setIsAuthenticated(false);
          setAuthError('Your organizer session has expired. Please unlock again to save changes.');
          setNoteModalTarget(null);
          return;
        }
        if (res.code === 'UNCONFIGURED') {
          applyNoteToAuditRecords(participantId, cleanNote);
          setNoteModalTarget(null);
          setNoteInput('');
          setActionFeedback({
            type: 'success',
            message: `(Local Preview) Organizer note saved for ${participantName}.`,
          });
          return;
        }
        // Keep modal open and preserve the organizer's typed input on failure
        setNoteServerError(res.message);
        return;
      }

      // Confirmed database persistence
      applyNoteToAuditRecords(participantId, res.organizerNote);
      setNoteModalTarget(null);
      setNoteInput('');
      setActionFeedback({
        type: 'success',
        message: existingNote
          ? `Organizer note updated for ${participantName}.`
          : `Organizer note saved for ${participantName}.`,
      });
    } catch {
      setNoteServerError('Could not save organizer note due to a network or server error. Please try again.');
    } finally {
      setIsSavingNote(false);
    }
  };

  // Handle Clear / Remove Organizer Note (from row button or modal)
  const handleClearNote = async (participantId: string, participantName?: string) => {
    if (clearingNoteParticipantId || isSavingNote) return;

    const targetRecord = auditRecords.find((r) => r.participantId === participantId);
    const resolvedName =
      participantName ||
      targetRecord?.name ||
      participants.find((p) => p.id === participantId)?.name ||
      'participant';

    setClearingNoteParticipantId(participantId);
    setNoteServerError(null);
    setActionFeedback(null);

    try {
      if (isMockFallback) {
        applyNoteToAuditRecords(participantId, null);
        if (noteModalTarget?.participantId === participantId) {
          setNoteModalTarget(null);
          setNoteInput('');
        }
        setActionFeedback({
          type: 'success',
          message: `(Local Preview) Organizer note removed for ${resolvedName}.`,
        });
        return;
      }

      const res = await saveOrganizerNoteAction({
        participantId,
        note: null,
      });

      if (!res.success) {
        if (res.code === 'UNAUTHORIZED') {
          setIsAuthenticated(false);
          setAuthError('Your organizer session has expired. Please unlock again to save changes.');
          setNoteModalTarget(null);
          return;
        }
        if (res.code === 'UNCONFIGURED') {
          applyNoteToAuditRecords(participantId, null);
          if (noteModalTarget?.participantId === participantId) {
            setNoteModalTarget(null);
            setNoteInput('');
          }
          setActionFeedback({
            type: 'success',
            message: `(Local Preview) Organizer note removed for ${resolvedName}.`,
          });
          return;
        }
        if (noteModalTarget?.participantId === participantId) {
          setNoteServerError(res.message);
        } else {
          setActionFeedback({
            type: 'error',
            message: `Could not clear organizer note for ${resolvedName}: ${res.message}`,
          });
        }
        return;
      }

      // Confirmed database clear
      applyNoteToAuditRecords(participantId, null);
      if (noteModalTarget?.participantId === participantId) {
        setNoteModalTarget(null);
        setNoteInput('');
      }
      setActionFeedback({
        type: 'success',
        message: `Organizer note removed for ${resolvedName}.`,
      });
    } catch {
      const errorMsg = 'Could not clear organizer note due to a network or server error. Please try again.';
      if (noteModalTarget?.participantId === participantId) {
        setNoteServerError(errorMsg);
      } else {
        setActionFeedback({ type: 'error', message: errorMsg });
      }
    } finally {
      setClearingNoteParticipantId(null);
    }
  };

  // Handle Force Delete Wishlist (Destructive Organizer Action)
  const handleConfirmForceDelete = async () => {
    if (!pendingDeleteTarget) return;
    setIsDeletingWishlist(true);
    setDeleteErrorMessage(null);

    try {
      if (isMockFallback) {
        // Dev fallback mode: update local component state
        setAuditRecords((prev) =>
          prev.map((r) =>
            r.participantId === pendingDeleteTarget.participantId
              ? { ...r, wishlist: undefined }
              : r
          )
        );
        onDeleteWishlist?.(pendingDeleteTarget.participantId);
        setActionFeedback({
          type: 'success',
          message: `(Local Preview) Wishlist for ${pendingDeleteTarget.participantName} was deleted.`,
        });
        setPendingDeleteTarget(null);
        return;
      }

      const res = await forceDeleteWishlistAction({
        participantId: pendingDeleteTarget.participantId,
        expectedWishlistId: pendingDeleteTarget.wishlistId,
      });

      if (!res.success) {
        if (res.code === 'UNAUTHORIZED') {
          setIsAuthenticated(false);
          setAuthError('Organizer session expired. Please unlock again to delete wishlists.');
          setPendingDeleteTarget(null);
          return;
        }

        if (res.code === 'UNCONFIGURED' && res.isMockFallback) {
          setAuditRecords((prev) =>
            prev.map((r) =>
              r.participantId === pendingDeleteTarget.participantId
                ? { ...r, wishlist: undefined }
                : r
            )
          );
          onDeleteWishlist?.(pendingDeleteTarget.participantId);
          setActionFeedback({
            type: 'success',
            message: `(Local Preview) Wishlist for ${pendingDeleteTarget.participantName} was deleted.`,
          });
          setPendingDeleteTarget(null);
          return;
        }

        setDeleteErrorMessage(res.message);
        return;
      }

      // Successful database deletion confirmed
      setAuditRecords((prev) =>
        prev.map((r) =>
          r.participantId === pendingDeleteTarget.participantId
            ? { ...r, wishlist: undefined }
            : r
        )
      );
      onDeleteWishlist?.(pendingDeleteTarget.participantId);
      setActionFeedback({ type: 'success', message: res.message });
      setPendingDeleteTarget(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setDeleteErrorMessage(msg);
    } finally {
      setIsDeletingWishlist(false);
    }
  };

  // Handle Fulfillment Toggle on Revelation Day
  const handleToggleFulfillmentStatus = async (participantId: string, currentStatus: boolean | null) => {
    const nextStatus = currentStatus === true ? false : currentStatus === false ? null : true;

    const currentRecord = auditRecords.find((r) => r.participantId === participantId);
    const previousFulfillment = currentRecord?.fulfillment;
    const pickedBy = previousFulfillment?.pickedBy || '';
    const notes = previousFulfillment?.notes;
    setActionFeedback(null);

    // Optimistic UI update
    setAuditRecords((prev) =>
      prev.map((r) =>
        r.participantId === participantId
          ? {
              ...r,
              fulfillment: {
                grantedOnTheDay: nextStatus,
                pickedBy,
                notes,
              },
            }
          : r
      )
    );

    // Call parent handler
    if (nextStatus !== null) {
      onToggleFulfillment(participantId, nextStatus);
    }

    // Persist via protected Server Action
    if (!isMockFallback) {
      try {
        const res = await updateFulfillmentAction({
          participantId,
          grantedOnTheDay: nextStatus,
          pickedBy,
          notes,
        });

        if (!res.success && res.code !== 'UNCONFIGURED') {
          // Roll back optimistic state on failure
          setAuditRecords((prev) =>
            prev.map((r) =>
              r.participantId === participantId
                ? { ...r, fulfillment: previousFulfillment }
                : r
            )
          );
          if (currentStatus !== null) {
            onToggleFulfillment(participantId, currentStatus);
          }

          if (res.code === 'UNAUTHORIZED') {
            setIsAuthenticated(false);
            setAuthError('Session expired. Please unlock again to save changes.');
          } else {
            setActionFeedback({
              type: 'error',
              message: `Could not update fulfillment status: ${res.message}`,
            });
          }
        }
      } catch {
        setAuditRecords((prev) =>
          prev.map((r) =>
            r.participantId === participantId
              ? { ...r, fulfillment: previousFulfillment }
              : r
          )
        );
        if (currentStatus !== null) {
          onToggleFulfillment(participantId, currentStatus);
        }
        setActionFeedback({
          type: 'error',
          message: 'Could not update fulfillment status due to a network or server error. Changes were reverted.',
        });
      }
    }
  };

  // Handle Secret Donor ("Picked By") local typing update (Fix 1)
  const handleDonorChange = (participantId: string, value: string) => {
    // 1. Update local state immediately for instant typing feedback
    setAuditRecords((prev) =>
      prev.map((r) =>
        r.participantId === participantId
          ? {
              ...r,
              fulfillment: {
                grantedOnTheDay: r.fulfillment?.grantedOnTheDay ?? null,
                pickedBy: value,
                notes: r.fulfillment?.notes,
              },
            }
          : r
      )
    );

    // Call parent handler for memory sync
    onUpdatePickedBy(participantId, value);

    // Reset status to idle while user is actively typing
    setDonorSaveStatus((prev) => (prev[participantId] && prev[participantId] !== 'idle' ? { ...prev, [participantId]: 'idle' } : prev));
  };

  // Handle Secret Donor ("Picked By") blur / explicit save (Fix 1)
  const handleDonorBlur = async (participantId: string) => {
    const currentRecord = auditRecords.find((r) => r.participantId === participantId);
    const donorName = (currentRecord?.fulfillment?.pickedBy || '').trim();
    const grantedOnTheDay = currentRecord?.fulfillment?.grantedOnTheDay ?? null;
    const notes = currentRecord?.fulfillment?.notes;

    // Skip network write if value has not changed since last successful write
    if (donorName === (donorLastSaved.current[participantId] ?? '')) {
      return;
    }

    // Monotonic request counter to prevent out-of-order race conditions
    const reqId = (donorRequestId.current[participantId] || 0) + 1;
    donorRequestId.current[participantId] = reqId;

    setDonorSaveStatus((prev) => ({ ...prev, [participantId]: 'saving' }));
    setDonorSaveError((prev) => ({ ...prev, [participantId]: '' }));

    if (isMockFallback) {
      // Local development preview: mark saved in memory
      donorLastSaved.current[participantId] = donorName;
      setDonorSaveStatus((prev) => ({ ...prev, [participantId]: 'saved' }));
      setTimeout(() => {
        if (donorRequestId.current[participantId] === reqId) {
          setDonorSaveStatus((prev) => ({ ...prev, [participantId]: 'idle' }));
        }
      }, 2500);
      return;
    }

    try {
      const res = await updateFulfillmentAction({
        participantId,
        grantedOnTheDay,
        pickedBy: donorName,
        notes,
      });

      // Discard stale out-of-order response if newer request was dispatched
      if (donorRequestId.current[participantId] !== reqId) {
        return;
      }

      if (res.success) {
        donorLastSaved.current[participantId] = donorName;
        setDonorSaveStatus((prev) => ({ ...prev, [participantId]: 'saved' }));
        setTimeout(() => {
          if (donorRequestId.current[participantId] === reqId) {
            setDonorSaveStatus((prev) => ({ ...prev, [participantId]: 'idle' }));
          }
        }, 2500);
      } else {
        if (res.code === 'UNAUTHORIZED') {
          setIsAuthenticated(false);
          setAuthError('Your organizer session has expired. Please unlock again to save changes.');
        } else {
          setDonorSaveStatus((prev) => ({ ...prev, [participantId]: 'error' }));
          setDonorSaveError((prev) => ({ ...prev, [participantId]: res.message }));
        }
      }
    } catch {
      if (donorRequestId.current[participantId] === reqId) {
        setDonorSaveStatus((prev) => ({ ...prev, [participantId]: 'error' }));
        setDonorSaveError((prev) => ({ ...prev, [participantId]: 'Failed to save donor to database.' }));
      }
    }
  };

  // Handle Export Official Wishlist Download
  const handleDownloadExport = async (format: 'pdf' | 'excel') => {
    if (downloadingFormat) return; // Prevent concurrent requests
    setDownloadingFormat(format);
    setExportError(null);

    try {
      const res = await fetch(`/api/organizer/export?format=${format}`, {
        method: 'GET',
        credentials: 'include',
      });

      if (!res.ok) {
        if (res.status === 401) {
          setExportError('Your organizer session has expired. Please unlock the dashboard again to download reports.');
          setIsAuthenticated(false);
          return;
        }
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || `Failed to download ${format.toUpperCase()} (HTTP ${res.status})`);
      }

      // Extract filename from Content-Disposition header if available
      const disposition = res.headers.get('Content-Disposition');
      let filename = `Monito_Monita_2026_Official_Wishlist.${format === 'excel' ? 'xlsx' : 'pdf'}`;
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
      const msg = err instanceof Error ? err.message : String(err);
      setExportError(msg);
    } finally {
      setDownloadingFormat(null);
    }
  };

  // Display initial loading spinner while checking session
  if (isAuthenticated === null) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center p-8 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
        <p className="text-stone-500 text-sm font-medium">
          Verifying organizer session security...
        </p>
      </div>
    );
  }

  // Display Passphrase Unlock Gate when not authenticated
  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto my-6 sm:my-16 px-2 sm:px-4">
        <div className="bg-stone-900 text-white rounded-2xl sm:rounded-3xl p-5 sm:p-9 shadow-2xl border border-stone-800 space-y-5 sm:space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 mb-1 sm:mb-2">
              <Lock className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight font-sans text-white">
              Organizer Control Center
            </h2>
            <p className="text-stone-400 text-xs sm:text-sm leading-relaxed">
              Enter the head organizer passphrase to unlock confidential Revelation Day compliance, secret donor tracking, and fiscal audits.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="organizer-passphrase"
                className="block text-xs font-bold uppercase tracking-wider text-stone-300"
              >
                Organizer Passphrase
              </label>
              <div className="relative">
                <Key className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="organizer-passphrase"
                  type="password"
                  value={passphraseInput}
                  onChange={(e) => setPassphraseInput(e.target.value)}
                  placeholder="Enter secret passphrase..."
                  disabled={isAuthenticating}
                  autoComplete="current-password"
                  className="w-full pl-9 pr-4 py-2.5 bg-stone-800 border border-stone-700 rounded-xl text-white text-sm placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition"
                />
              </div>
            </div>

            {authError && (
              <div className="flex items-start gap-2 bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs p-3 rounded-xl">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full flex items-center justify-center gap-2 bg-[#0f4c3a] hover:bg-[#0a3528] disabled:bg-stone-800 text-white font-bold py-3 px-4 rounded-xl text-sm transition-colors shadow-md cursor-pointer disabled:cursor-not-allowed"
            >
              {isAuthenticating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                  <span>Verifying Passphrase...</span>
                </>
              ) : (
                <>
                  <Unlock className="w-4 h-4 text-amber-400" />
                  <span>Unlock Control Center</span>
                </>
              )}
            </button>
          </form>

          <div className="pt-2 border-t border-stone-800/80 text-center">
            <p className="text-stone-500 text-[11px] leading-relaxed">
              🔒 <strong>Cryptographic Session Security:</strong> Access produces a signed, HTTP-only session cookie expiring in 4 hours. All privileged reads and writes are independently validated on the server.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Active records: prioritize live audit records, fallback to props roster
  const displayRecords = auditRecords.length > 0 ? auditRecords : buildFallbackRecords();

  // Ordered unique family groups for roster dropdown filtering
  const rosterGroups: { id: string; name: string }[] = [];
  const seenGroupIds = new Set<string>();
  displayRecords.forEach((r) => {
    if (!seenGroupIds.has(r.groupId)) {
      seenGroupIds.add(r.groupId);
      rosterGroups.push({ id: r.groupId, name: r.groupName });
    }
  });

  const filteredRosterRecords = filterAndSortOrganizerRoster(
    displayRecords,
    rosterFilters,
    rosterSortBy
  );
  const hasActiveControls = hasActiveRosterControls(rosterFilters, rosterSortBy);
  const activeFilterChips = getActiveRosterFilterChips(
    rosterFilters,
    rosterSortBy,
    rosterGroups
  );
  const filterValidationHint = getRosterFilterValidationHint(rosterFilters);
  const activeAdvancedFilterCount = [
    rosterFilters.submittedFrom.trim(),
    rosterFilters.submittedTo.trim(),
    rosterFilters.minPrice.trim(),
    rosterFilters.maxPrice.trim(),
  ].filter(Boolean).length;

  const handleClearRosterFilters = () => {
    setRosterFilters(DEFAULT_ROSTER_FILTERS);
    setRosterSortBy('default');
  };

  const handleToggleColumnSort = (column: OrganizerSortableColumn) => {
    setRosterSortBy((prev) => getNextSortForColumn(column, prev));
  };

  const handleRemoveRosterFilterChip = (key: ActiveRosterFilterChip['key']) => {
    if (key === 'sortBy') {
      setRosterSortBy('default');
      return;
    }
    setRosterFilters((prev) => ({
      ...prev,
      [key]: DEFAULT_ROSTER_FILTERS[key],
    }));
  };

  const submittedRecords = displayRecords.filter((r) => !!r.wishlist);
  const noSubmissionRecords = displayRecords.filter((r) => !r.wishlist);
  const totalApprovedExcess = submittedRecords.reduce(
    (sum, r) => sum + (r.wishlist?.excess ?? 0),
    0
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Organizer Header */}
      <div className="bg-stone-900 text-white rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-xl border border-stone-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <div className="inline-flex items-center gap-1.5 bg-amber-500/20 text-amber-300 text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-1 rounded-full border border-amber-500/30">
                <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
                <span>Head Organizer Privilege</span>
              </div>
              <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Signed Active
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight font-sans">
              Organizer Control Center
            </h1>
            <p className="text-stone-400 text-xs sm:text-sm">
              Review submissions, monitor ₱500 fiscal policies, and conduct confidential Revelation Day compliance audits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 bg-stone-800/80 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-stone-700 text-xs">
              <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <span className="text-stone-400 text-[9px] sm:text-[10px] block uppercase font-bold">Submission Deadline</span>
                <span className="font-bold text-stone-200 text-xs">{SUBMISSION_DEADLINE_SHORT_DATE} • 11:59 PM PHT</span>
              </div>
            </div>

            <Link
              href="/organizer/christmas-tracker"
              aria-busy={isNavigatingToTracker}
              aria-disabled={isNavigatingToTracker}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                  return;
                }
                if (isNavigatingToTracker) {
                  e.preventDefault();
                  return;
                }
                setIsNavigatingToTracker(true);
              }}
              className={`inline-flex items-center gap-1.5 bg-[#0f4c3a] hover:bg-[#0a3528] text-white px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-emerald-700 text-xs font-bold transition-colors shadow-xs ${
                isNavigatingToTracker ? 'opacity-80 cursor-wait pointer-events-none' : ''
              }`}
            >
              <TrackerShortcutLabel isNavigating={isNavigatingToTracker} />
            </Link>

            <button
              onClick={handleLock}
              className="inline-flex items-center gap-1.5 bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border border-stone-700 text-xs font-bold transition-colors cursor-pointer"
              title="Lock Organizer Dashboard and clear session cookie"
            >
              <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
              <span>Lock</span>
            </button>
          </div>
        </div>

        {/* Action Feedback Alert (note saving/clearing & destructive action confirmations/errors) */}
        {actionFeedback && (
          <div
            role={actionFeedback.type === 'error' ? 'alert' : 'status'}
            className={`rounded-xl p-3 text-xs flex items-center justify-between border ${
              actionFeedback.type === 'success'
                ? 'bg-emerald-900/60 border-emerald-600/80 text-emerald-100'
                : 'bg-amber-900/60 border-amber-600/80 text-amber-100'
            }`}
          >
            <div className="flex items-center gap-2">
              {actionFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
              )}
              <span>{actionFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionFeedback(null)}
              aria-label="Dismiss notification"
              className={`font-bold ml-2 cursor-pointer ${
                actionFeedback.type === 'success'
                  ? 'text-emerald-300 hover:text-white'
                  : 'text-amber-300 hover:text-white'
              }`}
            >
              ✕
            </button>
          </div>
        )}

        {/* Development Diagnostic Banner if live database unconfigured */}
        {isMockFallback && (
          <div className="bg-amber-950/60 border border-amber-700/60 rounded-xl p-3 text-xs text-amber-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Local Development Mode:</strong> Supabase server credentials are not configured. Dashboard is displaying the local 31-participant roster in mock state.
              </span>
            </div>
          </div>
        )}

        {/* High Level Metrics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="bg-stone-800/60 p-3.5 rounded-2xl border border-stone-700/60">
            <span className="text-[11px] text-stone-400 uppercase font-bold block">
              Total Roster
            </span>
            <div className="text-2xl font-black text-white mt-1">
              {displayRecords.length}
            </div>
            <span className="text-[10px] text-stone-500">11 family groups</span>
          </div>

          <div className="bg-stone-800/60 p-3.5 rounded-2xl border border-stone-700/60">
            <span className="text-[11px] text-emerald-400 uppercase font-bold block">
              Wishlists Shared
            </span>
            <div className="text-2xl font-black text-emerald-300 mt-1">
              {submittedRecords.length}
            </div>
            <span className="text-[10px] text-emerald-200/60">Live in family catalog</span>
          </div>

          <div className="bg-stone-800/60 p-3.5 rounded-2xl border border-stone-700/60">
            <span className="text-[11px] text-amber-400 uppercase font-bold block">
              Awaiting Entry
            </span>
            <div className="text-2xl font-black text-amber-300 mt-1">
              {noSubmissionRecords.length}
            </div>
            <span className="text-[10px] text-amber-200/60">Pending family entry</span>
          </div>

          <div className="bg-stone-800/60 p-3.5 rounded-2xl border border-stone-700/60">
            <span className="text-[11px] text-stone-400 uppercase font-bold block">
              Total Excess Value
            </span>
            <div className="text-2xl font-black text-amber-300 mt-1">
              ₱{totalApprovedExcess.toLocaleString()}
            </div>
            <span className="text-[10px] text-stone-500">Shouldered by recipients</span>
          </div>
        </div>
      </div>

      {/* Export Official Wishlist Section */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs border border-[#e5ded3] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                <FileDown className="w-4 h-4 text-[#0f4c3a]" />
              </span>
              <h2 className="text-base sm:text-lg font-black text-stone-900 tracking-tight">
                Export Official Wishlist
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                Organizer Only
              </span>
            </div>
            <p className="text-xs text-stone-500">
              Generate official snapshots from the current database including all {displayRecords.length} family participants and live financial calculations.
            </p>
          </div>
        </div>

        {exportError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{exportError}</span>
            </div>
            <button
              onClick={() => setExportError(null)}
              className="text-rose-600 hover:text-rose-900 font-bold ml-2 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pt-1">
          {/* Download PDF Card */}
          <div className="border border-stone-200 rounded-xl p-3.5 sm:p-4 bg-stone-50/60 flex flex-col justify-between gap-3 hover:border-emerald-300 transition-colors">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-emerald-700" />
                  Official PDF Report
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                  Landscape A4
                </span>
              </div>
              <p className="text-[11px] text-stone-500 leading-relaxed">
                Print-friendly document formatted like the 2025 official wishlist with group banners, gift specifications, buyer notes, and Revelation Day audit tracking.
              </p>
            </div>
            <button
              onClick={() => handleDownloadExport('pdf')}
              disabled={downloadingFormat !== null}
              className="w-full flex items-center justify-center gap-2 bg-[#0f4c3a] hover:bg-[#0a3528] disabled:bg-stone-300 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-colors shadow-xs cursor-pointer disabled:cursor-not-allowed"
            >
              {downloadingFormat === 'pdf' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" />
                  <span>Generating PDF Report...</span>
                </>
              ) : (
                <>
                  <FileText className="w-3.5 h-3.5 text-amber-300" />
                  <span>Download PDF</span>
                </>
              )}
            </button>
          </div>

          {/* Download Excel Card */}
          <div className="border border-stone-200 rounded-xl p-3.5 sm:p-4 bg-stone-50/60 flex flex-col justify-between gap-3 hover:border-amber-400 transition-colors">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4 text-amber-700" />
                  Editable Excel Workbook (.xlsx)
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                  4 Worksheets
                </span>
              </div>
              <p className="text-[11px] text-stone-500 leading-relaxed">
                Full workbook featuring Official Wishlist (with formulas, frozen headers, and auto-filters), Event Summary, Group Budget Breakdown, and Revelation Day Tracking.
              </p>
            </div>
            <button
              onClick={() => handleDownloadExport('excel')}
              disabled={downloadingFormat !== null}
              className="w-full flex items-center justify-center gap-2 bg-stone-900 hover:bg-stone-800 disabled:bg-stone-300 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-colors shadow-xs cursor-pointer disabled:cursor-not-allowed"
            >
              {downloadingFormat === 'excel' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" />
                  <span>Generating Excel Workbook...</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-3.5 h-3.5 text-amber-400" />
                  <span>Download Excel (.xlsx)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Sub Tabs Navigation */}
      <div className="flex border-b border-stone-300 gap-1.5 sm:gap-2 overflow-x-auto pb-1 text-xs sm:text-sm font-semibold no-scrollbar">
        <button
          onClick={() => setActiveSubTab('roster')}
          className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-t-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeSubTab === 'roster'
              ? 'bg-white text-stone-900 border-t-2 border-[#0f4c3a] shadow-xs'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Gift className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>Wishlist Roster & Monitor</span>
          <span className="text-xs text-stone-400 font-normal">({displayRecords.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('fulfillment')}
          className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-t-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeSubTab === 'fulfillment'
              ? 'bg-white text-stone-900 border-t-2 border-amber-600 shadow-xs'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Lock className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Confidential Fulfillment</span>
          <span className="bg-amber-100 text-amber-900 text-[10px] font-bold px-1.5 py-0.5 rounded-sm">
            Secret
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('settings')}
          className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-t-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeSubTab === 'settings'
              ? 'bg-white text-stone-900 border-t-2 border-stone-800 shadow-xs'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Calendar className="w-4 h-4 text-stone-600 shrink-0" />
          <span>2026 Rules & Config</span>
        </button>
      </div>

      {/* --- SUB TAB 1: FULL PARTICIPANT ROSTER --- */}
      {activeSubTab === 'roster' && (
        <div className="bg-white rounded-2xl shadow-xs border border-[#e5ded3] overflow-hidden">
          {/* Roster Header & Live Match Counter */}
          <div className="p-3.5 sm:p-4 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-stone-900">
                  Master Participant Roster
                </h2>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-stone-100 text-stone-700 border border-stone-200 tabular-nums">
                  Showing {filteredRosterRecords.length} of {displayRecords.length} participants
                </span>
              </div>
              <p className="text-[11px] text-stone-500">
                Organizer-only filtering and sorting — changes apply only to this view and never modify participant data.
              </p>
            </div>

            {hasActiveControls && (
              <button
                type="button"
                onClick={handleClearRosterFilters}
                className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 hover:text-stone-900 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                <span>Clear Filters</span>
              </button>
            )}
          </div>

          {/* Organizer-Only Filter & Sort Controls */}
          <div
            aria-label="Organizer roster filters and sorting"
            className="p-3.5 sm:p-4 bg-[#FAF7F2]/80 border-b border-stone-200 space-y-3"
          >
            {/* Row 1: Participant Search, Family Group, Submission Status, Sort */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {/* Participant Name Search */}
              <div className="space-y-1">
                <label
                  htmlFor="organizer-roster-search"
                  className="block text-[10px] font-bold uppercase tracking-wider text-stone-500"
                >
                  Participant Name
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="organizer-roster-search"
                    type="text"
                    value={rosterFilters.searchQuery}
                    onChange={(e) =>
                      setRosterFilters((prev) => ({ ...prev, searchQuery: e.target.value }))
                    }
                    placeholder="Search participant name..."
                    className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-900 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-700/30 focus:border-[#0f4c3a]"
                  />
                  {rosterFilters.searchQuery && (
                    <button
                      type="button"
                      onClick={() =>
                        setRosterFilters((prev) => ({ ...prev, searchQuery: '' }))
                      }
                      aria-label="Clear participant name search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-0.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Family Group Filter */}
              <div className="space-y-1">
                <label
                  htmlFor="organizer-roster-group"
                  className="block text-[10px] font-bold uppercase tracking-wider text-stone-500"
                >
                  Family Group
                </label>
                <select
                  id="organizer-roster-group"
                  value={rosterFilters.groupId}
                  onChange={(e) =>
                    setRosterFilters((prev) => ({ ...prev, groupId: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs bg-white text-stone-800 font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-700/30 focus:border-[#0f4c3a]"
                >
                  <option value="all">All Groups ({rosterGroups.length})</option>
                  {rosterGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Submission Status Filter */}
              <div className="space-y-1">
                <label
                  htmlFor="organizer-roster-status"
                  className="block text-[10px] font-bold uppercase tracking-wider text-stone-500"
                >
                  Submission Status
                </label>
                <select
                  id="organizer-roster-status"
                  value={rosterFilters.status}
                  onChange={(e) =>
                    setRosterFilters((prev) => ({
                      ...prev,
                      status: e.target.value as OrganizerStatusFilter,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs bg-white text-stone-800 font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-700/30 focus:border-[#0f4c3a]"
                >
                  {ROSTER_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Dedicated Sort Control */}
              <div className="space-y-1">
                <label
                  htmlFor="organizer-roster-sort"
                  className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-stone-500"
                >
                  <ArrowUpDown className="w-3 h-3 text-stone-400 shrink-0" />
                  <span>Sort By</span>
                </label>
                <select
                  id="organizer-roster-sort"
                  value={rosterSortBy}
                  onChange={(e) => setRosterSortBy(e.target.value as OrganizerRosterSort)}
                  className="w-full min-h-[40px] md:min-h-0 px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs bg-white text-stone-800 font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-700/30 focus:border-[#0f4c3a]"
                >
                  {ROSTER_SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mobile Toggle for Date & Price Range Filters */}
            <div className="md:hidden flex items-center justify-between pt-0.5">
              <button
                type="button"
                onClick={() => setShowMobileAdvancedFilters((prev) => !prev)}
                aria-expanded={showMobileAdvancedFilters}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 hover:text-stone-900 bg-white px-3 py-1.5 rounded-lg border border-stone-300 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0f4c3a] shrink-0" />
                <span>
                  {showMobileAdvancedFilters
                    ? 'Hide Date & Price Filters'
                    : 'Date & Price Filters'}
                </span>
                {activeAdvancedFilterCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                    {activeAdvancedFilterCount}
                  </span>
                )}
              </button>
            </div>

            {/* Row 2: Submission Date Range (PHT) & Gift Price Range (₱) */}
            <div
              className={`${
                showMobileAdvancedFilters ? 'grid' : 'hidden md:grid'
              } grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-stone-200/80`}
            >
              <div className="space-y-1">
                <label
                  htmlFor="organizer-roster-date-from"
                  className="block text-[10px] font-bold uppercase tracking-wider text-stone-500"
                >
                  Submitted From (PHT)
                </label>
                <input
                  id="organizer-roster-date-from"
                  type="date"
                  value={rosterFilters.submittedFrom}
                  onChange={(e) =>
                    setRosterFilters((prev) => ({ ...prev, submittedFrom: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-800 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-700/30 focus:border-[#0f4c3a]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="organizer-roster-date-to"
                  className="block text-[10px] font-bold uppercase tracking-wider text-stone-500"
                >
                  Submitted To (PHT)
                </label>
                <input
                  id="organizer-roster-date-to"
                  type="date"
                  value={rosterFilters.submittedTo}
                  onChange={(e) =>
                    setRosterFilters((prev) => ({ ...prev, submittedTo: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-800 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-700/30 focus:border-[#0f4c3a]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="organizer-roster-min-price"
                  className="block text-[10px] font-bold uppercase tracking-wider text-stone-500"
                >
                  Min Gift Price (₱)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 font-semibold pointer-events-none">
                    ₱
                  </span>
                  <input
                    id="organizer-roster-min-price"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={rosterFilters.minPrice}
                    onChange={(e) =>
                      setRosterFilters((prev) => ({ ...prev, minPrice: e.target.value }))
                    }
                    placeholder="e.g. 500"
                    className="w-full pl-6 pr-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-800 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700/30 focus:border-[#0f4c3a]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="organizer-roster-max-price"
                  className="block text-[10px] font-bold uppercase tracking-wider text-stone-500"
                >
                  Max Gift Price (₱)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 font-semibold pointer-events-none">
                    ₱
                  </span>
                  <input
                    id="organizer-roster-max-price"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={rosterFilters.maxPrice}
                    onChange={(e) =>
                      setRosterFilters((prev) => ({ ...prev, maxPrice: e.target.value }))
                    }
                    placeholder="e.g. 1000"
                    className="w-full pl-6 pr-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-800 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700/30 focus:border-[#0f4c3a]"
                  />
                </div>
              </div>
            </div>

            {/* Range Validation Hint (non-blocking) */}
            {filterValidationHint && (
              <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg px-3 py-2 text-xs">
                <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>{filterValidationHint}</span>
              </div>
            )}

            {/* Active Filter Chips */}
            {activeFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mr-0.5">
                  Active:
                </span>
                {activeFilterChips.map((chip) => (
                  <span
                    key={chip.key}
                    className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 text-[11px] font-semibold"
                  >
                    <span>{chip.label}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRosterFilterChip(chip.key)}
                      aria-label={`Remove ${chip.label}`}
                      className="p-0.5 rounded-full hover:bg-emerald-200/70 text-emerald-800 cursor-pointer transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Mobile Roster Cards View (< md) - Zero buttons off-screen */}
          <div className="md:hidden divide-y divide-stone-100">
            {filteredRosterRecords.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-xs font-semibold text-stone-700">
                  No participants match your current filters.
                </p>
                {filterValidationHint && (
                  <p className="text-[11px] text-amber-800">{filterValidationHint}</p>
                )}
                {hasActiveControls && (
                  <button
                    type="button"
                    onClick={handleClearRosterFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>Clear Filters</span>
                  </button>
                )}
              </div>
            ) : (
              filteredRosterRecords.map((p, idx) => {
                const item = p.wishlist;
                const activeNote = p.organizerNote ?? item?.organizerNote;
                const effectiveEditedAt = getEffectiveEditedAt(p);
                const isClearingThisNote = clearingNoteParticipantId === p.participantId;
                return (
                  <div key={p.participantId} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono tabular-nums text-stone-400">#{idx + 1}</span>
                          <span className="font-bold text-stone-900 text-sm">{p.name}</span>
                        </div>
                        <span className="text-xs text-stone-500 block">{p.groupName}</span>
                      </div>
                      <div className="text-right shrink-0">
                        {item ? (
                          <div className="space-y-1 flex flex-col items-end">
                            <div className="flex flex-wrap items-center justify-end gap-1">
                              <span className="whitespace-nowrap text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-emerald-200">
                                Live
                              </span>
                              {item.isLate ? (
                                <span className="whitespace-nowrap text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-amber-200/80 inline-flex items-center gap-0.5">
                                  <Clock className="w-2.5 h-2.5 text-amber-700 shrink-0" /> Late
                                </span>
                              ) : (
                                <span className="whitespace-nowrap text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold text-[10px] border border-emerald-300 inline-flex items-center gap-0.5">
                                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-700 shrink-0" /> On Time
                                </span>
                              )}
                              {item.isEdited ? (
                                <span className="whitespace-nowrap text-sky-900 bg-sky-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-sky-200">
                                  Edited
                                </span>
                              ) : (
                                <span className="whitespace-nowrap text-stone-600 bg-stone-100 px-2 py-0.5 rounded-full font-semibold text-[10px] border border-stone-200">
                                  Original
                                </span>
                              )}
                            </div>
                            {item.submittedAt && (
                              <span className="text-[10px] text-stone-400 block whitespace-nowrap">
                                Submitted: {formatPhilippineTimestamp(item.submittedAt)}
                              </span>
                            )}
                            {effectiveEditedAt && (
                              <span className="text-[10px] text-sky-700 block whitespace-nowrap">
                                Edited: {formatPhilippineTimestamp(effectiveEditedAt)}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col items-end gap-1">
                            <span className="whitespace-nowrap text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full font-medium text-[10px] border border-stone-200">
                              Awaiting Entry
                            </span>
                            {new Date() > new Date(SUBMISSION_DEADLINE_ISO) && (
                              <span className="whitespace-nowrap text-rose-900 bg-rose-100 px-2 py-0.5 rounded-full font-bold text-[10px] border border-rose-300">
                                Overdue
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="bg-[#FAF7F2] p-3 rounded-xl border border-[#E7E0D5] space-y-2 text-xs">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-stone-400 block">
                          Desired Gift Item
                        </span>
                        {item ? (
                          <span className="font-semibold text-stone-900 block mt-0.5 break-words">
                            {item.giftName}
                          </span>
                        ) : (
                          <span className="text-stone-400 italic">No entry yet</span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1.5 border-t border-stone-200">
                        <div>
                          <span className="text-[10px] text-stone-400 block">Cost</span>
                          <span className="font-bold text-stone-900 whitespace-nowrap tabular-nums">
                            {item ? `₱${item.totalCost.toLocaleString()}` : '—'}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-stone-400 block">Excess</span>
                          {item && item.excess > 0 ? (
                            <span className="inline-flex items-center whitespace-nowrap tabular-nums font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                              +₱{item.excess.toLocaleString()}
                            </span>
                          ) : item ? (
                            <span className="inline-block whitespace-nowrap tabular-nums text-emerald-700 font-medium">
                              ₱0
                            </span>
                          ) : (
                            <span className="text-stone-400">—</span>
                          )}
                        </div>
                      </div>

                      {item?.imageUrl && (
                        <div className="pt-1.5 border-t border-stone-200 flex items-center justify-between">
                          <span className="text-[10px] text-stone-400">Attached Photo</span>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImageModal({
                                imageUrl: item.imageUrl!,
                                giftName: item.giftName,
                                participantName: p.name,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3 h-3 text-amber-700 shrink-0" />
                            <span>View Photo</span>
                          </button>
                        </div>
                      )}

                      {item?.editorAcknowledgment && (
                        <div className="pt-1.5 border-t border-stone-200">
                          <span className="text-[10px] text-stone-400 block mb-0.5">Edit Acknowledgment</span>
                          <div className="text-[10px] font-medium bg-amber-50 text-amber-900 border border-amber-200 px-2 py-1 rounded">
                            {item.editorAcknowledgment === 'self'
                              ? '✓ Participant acknowledged editing own wishlist'
                              : '✓ Someone acknowledged editing on behalf'}
                            {item.editorAcknowledgedAt && (
                              <span className="block text-[9px] text-stone-500">
                                {formatPhilippineTimestamp(item.editorAcknowledgedAt)}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Organizer Note (All Participants) & Force Delete Actions */}
                    <div className="pt-1 flex flex-col gap-2">
                      {activeNote ? (
                        <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-200 space-y-2">
                          <div className="flex items-start gap-1.5 text-amber-950 text-xs leading-relaxed break-words">
                            <StickyNote className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                            <span>
                              <strong className="font-bold">Organizer Note:</strong> {activeNote}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 pt-1 border-t border-amber-200/70">
                            <button
                              type="button"
                              onClick={() => openNoteModal(p)}
                              disabled={isClearingThisNote || isSavingNote}
                              className="inline-flex items-center gap-1 text-xs text-amber-900 hover:text-stone-900 font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Pencil className="w-3 h-3 shrink-0" />
                              <span>Edit Note</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleClearNote(p.participantId, p.name)}
                              disabled={isClearingThisNote || isSavingNote}
                              className="inline-flex items-center gap-1 text-xs text-rose-700 hover:text-rose-900 font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {isClearingThisNote ? (
                                <>
                                  <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                                  <span>Clearing...</span>
                                </>
                              ) : (
                                <span>Clear Note</span>
                              )}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openNoteModal(p)}
                          className="w-full py-2 bg-stone-100 hover:bg-amber-50 text-stone-700 hover:text-amber-900 border border-stone-200 hover:border-amber-300 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span>Add Organizer Note</span>
                        </button>
                      )}

                      {item && (
                        <button
                          type="button"
                          onClick={() => {
                            setPendingDeleteTarget({
                              participantId: p.participantId,
                              participantName: p.name,
                              giftName: item.giftName,
                              wishlistId: item.id,
                            });
                            setDeleteErrorMessage(null);
                          }}
                          className="w-full py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 hover:border-rose-300 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-center"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          <span>Force Delete Wishlist</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop & Tablet Table (>= md) — Controlled horizontal scroll inside container */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[1185px] text-left text-xs border-collapse">
              <colgroup>
                <col className="w-[44px]" />
                <col className="w-[118px]" />
                <col className="w-[162px]" />
                <col className="w-[215px]" />
                <col className="w-[82px]" />
                <col className="w-[92px]" />
                <col className="w-[100px]" />
                <col className="w-[242px]" />
                <col className="w-[235px]" />
              </colgroup>
              <thead className="bg-[#FAF7F2] text-stone-600 font-bold uppercase tracking-wider border-b border-stone-200">
                <tr>
                  <th scope="col" className="py-3 px-3 text-center text-[11px] whitespace-nowrap align-middle">
                    #
                  </th>
                  <SortableHeaderCell
                    column="name"
                    label="Name"
                    sortBy={rosterSortBy}
                    onSort={handleToggleColumnSort}
                  />
                  <SortableHeaderCell
                    column="group"
                    label="Family Group"
                    sortBy={rosterSortBy}
                    onSort={handleToggleColumnSort}
                  />
                  <SortableHeaderCell
                    column="gift"
                    label="Desired Gift Item"
                    sortBy={rosterSortBy}
                    onSort={handleToggleColumnSort}
                  />
                  <th scope="col" className="py-3 px-3 text-center text-[11px] whitespace-nowrap align-middle">
                    Picture
                  </th>
                  <SortableHeaderCell
                    column="cost"
                    label="Cost"
                    align="right"
                    sortBy={rosterSortBy}
                    onSort={handleToggleColumnSort}
                  />
                  <SortableHeaderCell
                    column="excess"
                    label="Excess"
                    align="right"
                    sortBy={rosterSortBy}
                    onSort={handleToggleColumnSort}
                  />
                  <SortableHeaderCell
                    column="submission"
                    label="Submission Status & Timing"
                    sortBy={rosterSortBy}
                    onSort={handleToggleColumnSort}
                  />
                  <th scope="col" className="py-3 px-3.5 text-left text-[11px] whitespace-nowrap align-middle">
                    Organizer Note / Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredRosterRecords.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 px-4 text-center">
                      <div className="space-y-2.5">
                        <p className="text-xs font-semibold text-stone-700">
                          No participants match your current filters.
                        </p>
                        {filterValidationHint && (
                          <p className="text-[11px] text-amber-800">{filterValidationHint}</p>
                        )}
                        {hasActiveControls && (
                          <button
                            type="button"
                            onClick={handleClearRosterFilters}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold cursor-pointer transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                            <span>Clear Filters</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredRosterRecords.map((p, idx) => {
                    const item = p.wishlist;
                    const activeNote = p.organizerNote ?? item?.organizerNote;
                    const effectiveEditedAt = getEffectiveEditedAt(p);
                    const isLongNote = Boolean(activeNote && activeNote.length > 85);
                    const isNoteExpanded = Boolean(expandedNoteIds[p.participantId]);
                    const isClearingThisNote = clearingNoteParticipantId === p.participantId;

                    return (
                      <tr key={p.participantId} className="hover:bg-stone-50/90 transition-colors">
                        <td className="py-3.5 px-3 text-center align-top font-mono tabular-nums text-stone-400 whitespace-nowrap">
                          {idx + 1}
                        </td>
                        <td className="py-3.5 px-3.5 text-left align-top font-bold text-stone-900 whitespace-nowrap">
                          {p.name}
                        </td>
                        <td className="py-3.5 px-3.5 text-left align-top text-stone-600 leading-snug">
                          {p.groupName}
                        </td>
                        <td className="py-3.5 px-3.5 text-left align-top">
                          {item ? (
                            <button
                              type="button"
                              onClick={() => setInspectingGiftRecord(p)}
                              title={`${item.giftName} — Click to view full gift details`}
                              className="block max-w-[195px] truncate text-left font-medium text-stone-800 hover:text-[#0f4c3a] hover:underline underline-offset-2 cursor-pointer transition-colors"
                            >
                              {item.giftName}
                            </button>
                          ) : (
                            <span className="text-stone-400 italic whitespace-nowrap">No entry yet</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-center align-top whitespace-nowrap">
                          {item?.imageUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewImageModal({
                                  imageUrl: item.imageUrl!,
                                  giftName: item.giftName,
                                  participantName: p.name,
                                })
                              }
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-semibold cursor-pointer transition shadow-2xs whitespace-nowrap"
                              title={`View photo for ${p.name}`}
                            >
                              <Eye className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                              <span>View</span>
                            </button>
                          ) : (
                            <span className="text-stone-300 text-xs">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3.5 text-right align-top font-semibold text-stone-900 whitespace-nowrap tabular-nums">
                          {item ? `₱${item.totalCost.toLocaleString()}` : <span className="text-stone-300 font-normal">—</span>}
                        </td>
                        <td className="py-3.5 px-3.5 text-right align-top whitespace-nowrap tabular-nums">
                          {item && item.excess > 0 ? (
                            <span className="inline-flex items-center whitespace-nowrap tabular-nums font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                              +₱{item.excess.toLocaleString()}
                            </span>
                          ) : item ? (
                            <span className="inline-block whitespace-nowrap tabular-nums text-emerald-700 font-medium">
                              ₱0
                            </span>
                          ) : (
                            <span className="text-stone-300">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3.5 text-left align-top">
                          {item ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="inline-flex items-center whitespace-nowrap text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-emerald-200">
                                  Live in Catalog
                                </span>
                                {item.isLate ? (
                                  <span className="inline-flex items-center gap-1 whitespace-nowrap text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-amber-200/80">
                                    <Clock className="w-3 h-3 text-amber-700 shrink-0" />
                                    <span>Late</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 whitespace-nowrap text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold text-[10px] border border-emerald-300">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />
                                    <span>On Time</span>
                                  </span>
                                )}
                                {item.isEdited ? (
                                  <span className="inline-flex items-center whitespace-nowrap text-sky-900 bg-sky-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-sky-200">
                                    Edited
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center whitespace-nowrap text-stone-600 bg-stone-100 px-2 py-0.5 rounded-full font-semibold text-[10px] border border-stone-200">
                                    Original
                                  </span>
                                )}
                              </div>
                              {item.submittedAt && (
                                <span className="text-[10px] text-stone-500 block whitespace-nowrap">
                                  Submitted: {formatPhilippineTimestamp(item.submittedAt)}
                                </span>
                              )}
                              {effectiveEditedAt && (
                                <span className="text-[10px] text-sky-700 block whitespace-nowrap">
                                  Edited: {formatPhilippineTimestamp(effectiveEditedAt)}
                                </span>
                              )}
                              {item.editorAcknowledgment && (
                                <div
                                  className="text-[10px] font-medium px-2 py-1 rounded border leading-snug"
                                  style={{
                                    backgroundColor: item.editorAcknowledgment === 'self' ? '#ecfdf5' : '#fffbeb',
                                    borderColor: item.editorAcknowledgment === 'self' ? '#a7f3d0' : '#fde68a',
                                    color: item.editorAcknowledgment === 'self' ? '#065f46' : '#92400e',
                                  }}
                                  title="Acknowledgment recorded before editing. Not verified identity."
                                >
                                  <span className="block">
                                    {item.editorAcknowledgment === 'self'
                                      ? '✓ Self-acknowledged by participant'
                                      : '✓ Acknowledged on behalf'}
                                  </span>
                                  {item.editorAcknowledgedAt && (
                                    <span className="block text-[9px] opacity-75 whitespace-nowrap">
                                      {formatPhilippineTimestamp(item.editorAcknowledgedAt)}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center whitespace-nowrap text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full font-medium text-[10px] border border-stone-200">
                                Awaiting Entry
                              </span>
                              {new Date() > new Date(SUBMISSION_DEADLINE_ISO) && (
                                <span className="inline-flex items-center whitespace-nowrap text-rose-900 bg-rose-100 px-2 py-0.5 rounded-full font-bold text-[10px] border border-rose-300">
                                  Overdue
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3.5 text-left align-top">
                          <div className="space-y-2">
                            {activeNote ? (
                              <div className="bg-amber-50/90 border border-amber-200 rounded-lg px-2.5 py-2 space-y-1.5">
                                <p
                                  className={`text-[11px] text-amber-950 leading-snug break-words ${
                                    isNoteExpanded ? '' : 'line-clamp-2'
                                  }`}
                                  title={activeNote}
                                >
                                  <span className="font-bold text-amber-900">Note: </span>
                                  {activeNote}
                                </p>
                                {isLongNote && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedNoteIds((prev) => ({
                                        ...prev,
                                        [p.participantId]: !prev[p.participantId],
                                      }))
                                    }
                                    className="text-[10px] font-semibold text-amber-800 hover:text-amber-950 underline cursor-pointer block"
                                  >
                                    {isNoteExpanded ? 'Show less' : 'Show more'}
                                  </button>
                                )}
                                <div className="flex items-center gap-2.5 pt-1 border-t border-amber-200/70">
                                  <button
                                    type="button"
                                    onClick={() => openNoteModal(p)}
                                    disabled={isClearingThisNote || isSavingNote}
                                    className="inline-flex items-center gap-1 text-[11px] text-amber-900 hover:text-stone-900 font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                                  >
                                    <Pencil className="w-3 h-3 shrink-0" />
                                    <span>Edit Note</span>
                                  </button>
                                  <span className="text-amber-300 select-none">•</span>
                                  <button
                                    type="button"
                                    onClick={() => handleClearNote(p.participantId, p.name)}
                                    disabled={isClearingThisNote || isSavingNote}
                                    className="inline-flex items-center gap-1 text-[11px] text-rose-700 hover:text-rose-900 font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                                  >
                                    {isClearingThisNote ? (
                                      <>
                                        <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                                        <span>Clearing...</span>
                                      </>
                                    ) : (
                                      <span>Clear</span>
                                    )}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div>
                                <button
                                  type="button"
                                  onClick={() => openNoteModal(p)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 text-stone-700 hover:text-amber-900 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer"
                                >
                                  <Plus className="w-3 h-3 shrink-0" />
                                  <span>Add Note</span>
                                </button>
                              </div>
                            )}

                            {item && (
                              <div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPendingDeleteTarget({
                                      participantId: p.participantId,
                                      participantName: p.name,
                                      giftName: item.giftName,
                                      wishlistId: item.id,
                                    });
                                    setDeleteErrorMessage(null);
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-200 transition-colors font-semibold cursor-pointer whitespace-nowrap"
                                  title={`Force delete ${p.name}'s wishlist`}
                                >
                                  <Trash2 className="w-3 h-3 text-rose-600 shrink-0" />
                                  <span>Force Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- SUB TAB 2: CONFIDENTIAL FULFILLMENT TRACKER --- */}
      {activeSubTab === 'fulfillment' && (
        <div className="space-y-4">
          {/* Secret Security Banner */}
          <div className="bg-gradient-to-r from-amber-950 via-stone-900 to-amber-950 text-amber-200 rounded-2xl p-4 border border-amber-800/60 flex items-start gap-3 shadow-lg">
            <Lock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <strong className="text-white text-sm block">
                🔒 CONFIDENTIAL — Revelation Day Audit & Secret Donor Register
              </strong>
              <p className="text-amber-100/80 leading-relaxed">
                This table is strictly sequestered from the family catalog and requires organizer authorization. It corresponds to the 2025 &ldquo;GRANTED ON THE DAY ITSELF?&rdquo; and &ldquo;PICKED BY&rdquo; tracking. Use this during the Dec 25 ceremony to audit gift handovers and record donors.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-xs border border-[#e5ded3] overflow-hidden">
            {/* Mobile Cards View (< md) - Zero buttons off-screen */}
            <div className="md:hidden divide-y divide-stone-100">
              {displayRecords.map((p) => {
                const item = p.wishlist;
                const f = p.fulfillment;
                const isGranted = f?.grantedOnTheDay;

                return (
                  <div key={p.participantId} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-bold text-stone-900 text-sm block">{p.name}</span>
                        <span className="text-xs text-stone-500">{p.groupName}</span>
                      </div>
                      <button
                        onClick={() =>
                          handleToggleFulfillmentStatus(p.participantId, isGranted ?? null)
                        }
                        className={`px-2.5 py-1 rounded-full font-bold text-xs transition-colors border cursor-pointer ${
                          isGranted === true
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : isGranted === false
                            ? 'bg-rose-100 text-rose-800 border-rose-300'
                            : 'bg-stone-100 text-stone-600 border-stone-300'
                        }`}
                      >
                        {isGranted === true ? '✓ Granted' : isGranted === false ? '⚠️ Delayed' : 'Pending'}
                      </button>
                    </div>

                    <div className="bg-[#FAF7F2] p-3 rounded-xl border border-[#E7E0D5] space-y-2 text-xs">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-stone-400 block">Approved Gift</span>
                        <span className="font-medium text-stone-800 block mt-0.5">
                          {item ? item.giftName : <span className="text-stone-400 italic">None</span>}
                        </span>
                      </div>

                      <div className="pt-2 border-t border-stone-200 space-y-1">
                        <label className="text-[10px] uppercase font-bold text-stone-500 block">
                          Secret Donor (&ldquo;Picked By&rdquo;):
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={f?.pickedBy || ''}
                            onChange={(e) => handleDonorChange(p.participantId, e.target.value)}
                            onBlur={() => handleDonorBlur(p.participantId)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.currentTarget.blur();
                              }
                            }}
                            placeholder="Enter Donor Name..."
                            maxLength={100}
                            className="flex-1 px-3 py-1.5 border border-stone-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-amber-500 font-semibold"
                          />
                          {donorSaveStatus[p.participantId] === 'saving' && (
                            <span title="Saving donor...">
                              <Loader2 className="w-4 h-4 text-amber-500 animate-spin shrink-0" />
                            </span>
                          )}
                          {donorSaveStatus[p.participantId] === 'saved' && (
                            <span title="Saved">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            </span>
                          )}
                          {donorSaveStatus[p.participantId] === 'error' && (
                            <span title={donorSaveError[p.participantId] || 'Save error'}>
                              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 cursor-help" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] text-stone-500 flex items-center justify-between">
                      <span>Status:</span>
                      {isGranted ? (
                        <span className="text-emerald-700 font-semibold">Receipt & handover verified</span>
                      ) : f?.notes ? (
                        <span className="text-amber-800 italic">{f.notes}</span>
                      ) : (
                        <span className="text-stone-400 italic">Awaiting revelation</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop & Tablet Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] text-stone-600 font-bold uppercase tracking-wider border-b border-stone-200">
                  <tr>
                    <th className="py-3 px-4">Recipient Name</th>
                    <th className="py-3 px-4">Family Group</th>
                    <th className="py-3 px-4">Approved Gift</th>
                    <th className="py-3 px-4 text-center">Granted on Dec 25?</th>
                    <th className="py-3 px-4">Secret Donor (&ldquo;Picked By&rdquo;)</th>
                    <th className="py-3 px-4">Compliance Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {displayRecords.map((p) => {
                    const item = p.wishlist;
                    const f = p.fulfillment;
                    const isGranted = f?.grantedOnTheDay;

                    return (
                      <tr key={p.participantId} className="hover:bg-amber-50/20 transition-colors">
                        <td className="py-3 px-4 font-bold text-stone-900">
                          {p.name}
                        </td>
                        <td className="py-3 px-4 text-stone-500">
                          {p.groupName}
                        </td>
                        <td className="py-3 px-4 max-w-xs truncate text-stone-800">
                          {item ? item.giftName : <span className="text-stone-400 italic">None</span>}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() =>
                              handleToggleFulfillmentStatus(p.participantId, isGranted ?? null)
                            }
                            className={`px-2.5 py-1 rounded-full font-bold text-[11px] transition-colors border cursor-pointer ${
                              isGranted === true
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                : isGranted === false
                                ? 'bg-rose-100 text-rose-800 border-rose-300'
                                : 'bg-stone-100 text-stone-600 border-stone-300'
                            }`}
                          >
                            {isGranted === true ? '✓ Granted' : isGranted === false ? '⚠️ Delayed' : 'Pending'}
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={f?.pickedBy || ''}
                              onChange={(e) => handleDonorChange(p.participantId, e.target.value)}
                              onBlur={() => handleDonorBlur(p.participantId)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.currentTarget.blur();
                                }
                              }}
                              placeholder="Enter Donor..."
                              maxLength={100}
                              className="px-2 py-1 border border-stone-300 rounded text-xs w-32 bg-white focus:ring-1 focus:ring-amber-500 font-semibold"
                            />
                            {donorSaveStatus[p.participantId] === 'saving' && (
                              <span title="Saving donor to database...">
                                <Loader2 className="w-3.5 h-3.5 text-amber-500 animate-spin shrink-0" />
                              </span>
                            )}
                            {donorSaveStatus[p.participantId] === 'saved' && (
                              <span title="Saved to database">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              </span>
                            )}
                            {donorSaveStatus[p.participantId] === 'error' && (
                              <span title={donorSaveError[p.participantId] || 'Save error'}>
                                <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 cursor-help" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[11px]">
                          {isGranted ? (
                            <span className="text-emerald-700 font-medium">Receipt & handover verified</span>
                          ) : f?.notes ? (
                            <span className="text-amber-800 italic">{f.notes}</span>
                          ) : (
                            <span className="text-stone-400">Awaiting revelation</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- SUB TAB 3: 2026 RULES & CONFIG --- */}
      {activeSubTab === 'settings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl p-6 border border-[#e5ded3] shadow-xs space-y-4">
            <h3 className="font-bold text-stone-900 text-base flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-600" />
              <span>Event Timeline Configuration</span>
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Official Submission Deadline:
                </label>
                <input
                  type="text"
                  disabled
                  value="Friday, December 11, 2026 @ 11:59 PM PHT (Late entries accepted)"
                  className="w-full px-3 py-2 rounded-lg bg-stone-100 border border-stone-300 text-stone-700 font-medium"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Revelation Day Event:
                </label>
                <input
                  type="text"
                  disabled
                  value="December 25, 2026 (Christmas Day)"
                  className="w-full px-3 py-2 rounded-lg bg-stone-100 border border-stone-300 text-stone-700 font-medium"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-[#e5ded3] shadow-xs space-y-4">
            <h3 className="font-bold text-stone-900 text-base flex items-center gap-2">
              <Gift className="w-4 h-4 text-[#0f4c3a]" />
              <span>Fiscal Rules Configuration</span>
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-stone-700 uppercase tracking-wider mb-1">
                  Subsidized Gift Cap:
                </label>
                <input
                  type="text"
                  disabled
                  value="₱500.00 Fixed Subsidized Baseline"
                  className="w-full px-3 py-2 rounded-lg bg-stone-100 border border-stone-300 text-stone-700 font-bold"
                />
              </div>
              <p className="text-stone-500 text-[11px] leading-relaxed">
                Estimated excess formula: <code>max(0, Total Cost - ₱500)</code>. The final purchase receipt after applicable vouchers or discounts is the official reference for any excess payable by the receiver.
              </p>
            </div>
          </div>
        </div>
      )}
      {/* Force Delete Confirmation Modal */}
      {pendingDeleteTarget && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
          <div className="relative bg-white rounded-2xl max-w-md w-full shadow-2xl border border-stone-200 overflow-hidden space-y-4 p-5 sm:p-6 my-auto">
            {/* Header with warning icon */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider block">
                  Organizer Action Required
                </span>
                <h3 className="text-lg font-black text-stone-900 leading-tight">
                  Force Delete Wishlist?
                </h3>
              </div>
            </div>

            {/* Target details */}
            <div className="bg-[#FAF7F2] p-3.5 rounded-xl border border-[#E7E0D5] space-y-2 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-stone-400 block">
                  Participant
                </span>
                <span className="font-extrabold text-stone-900 text-sm block">
                  {pendingDeleteTarget.participantName}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-stone-400 block">
                  Desired Gift Item
                </span>
                <span className="font-semibold text-stone-800 block">
                  &ldquo;{pendingDeleteTarget.giftName}&rdquo;
                </span>
              </div>
            </div>

            {/* Destructive Warning */}
            <div className="bg-rose-50 border border-rose-200 p-3 rounded-xl text-xs text-rose-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Warning:</strong> This will permanently delete this wishlist from the database. The participant will remain on the family roster with status <strong>&ldquo;Wishlist not submitted yet&rdquo;</strong> and will be able to submit a new gift request later. This action cannot be undone.
              </p>
            </div>

            {/* Error display if server reported failure */}
            {deleteErrorMessage && (
              <div className="bg-rose-100 border border-rose-300 p-3 rounded-xl text-xs text-rose-950 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                <span>{deleteErrorMessage}</span>
              </div>
            )}

            {/* Action buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeletingWishlist}
                onClick={() => {
                  setPendingDeleteTarget(null);
                  setDeleteErrorMessage(null);
                }}
                className="w-full sm:w-auto px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl transition-colors cursor-pointer text-center disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingWishlist}
                onClick={handleConfirmForceDelete}
                className="w-full sm:w-auto px-4 py-2.5 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-xl transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 text-center"
              >
                {isDeletingWishlist ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting Wishlist...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Permanently Delete Wishlist</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Organizer Image Preview Modal */}
      {previewImageModal && (
        <div
          className="fixed inset-0 z-60 bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setPreviewImageModal(null)}
        >
          <div
            className="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 bg-gradient-to-r from-[#0f4c3a] to-[#164e3f] text-white">
              <div>
                <h3 className="font-bold text-sm truncate">
                  {previewImageModal.participantName}&apos;s Gift Photo
                </h3>
                <p className="text-xs text-emerald-200 truncate">{previewImageModal.giftName}</p>
              </div>
              <button
                onClick={() => setPreviewImageModal(null)}
                className="p-1 rounded-full text-emerald-200 hover:text-white hover:bg-emerald-800/50 transition cursor-pointer"
                aria-label="Close photo preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-stone-900 flex items-center justify-center max-h-[70vh] overflow-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewImageModal.imageUrl}
                alt={previewImageModal.giftName}
                className="max-h-[65vh] max-w-full object-contain rounded-lg"
              />
            </div>
            <div className="p-3 bg-stone-50 border-t border-stone-200 flex justify-end">
              <button
                onClick={() => setPreviewImageModal(null)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-xl text-xs font-bold cursor-pointer transition"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Organizer Private Note Modal (Add / Edit / Clear for any participant) */}
      {noteModalTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="organizer-note-modal-title"
          className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
          onClick={closeNoteModal}
        >
          <div
            className="relative bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-stone-200 overflow-hidden space-y-4 p-5 sm:p-6 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 border border-amber-200">
                  <StickyNote className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
                    Private Organizer Note
                  </span>
                  <h3
                    id="organizer-note-modal-title"
                    className="text-lg font-black text-stone-900 leading-tight truncate"
                  >
                    {noteModalTarget.existingNote ? 'Edit Note' : 'Add Note'} — {noteModalTarget.participantName}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={closeNoteModal}
                disabled={isSavingNote}
                aria-label="Close organizer note dialog"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Participant Context */}
            <div className="bg-[#FAF7F2] px-3.5 py-2.5 rounded-xl border border-[#E7E0D5] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-stone-900">{noteModalTarget.participantName}</span>
                <span className="text-stone-400 mx-1.5">•</span>
                <span className="text-stone-600">{noteModalTarget.groupName}</span>
              </div>
              <span className="text-[11px] text-stone-500 truncate max-w-full">
                {noteModalTarget.giftName ? `Gift: ${noteModalTarget.giftName}` : 'No wishlist submitted yet'}
              </span>
            </div>

            {/* Note Textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="organizer-note-textarea"
                  className="block text-xs font-bold text-stone-700"
                >
                  Organizer Note
                </label>
                <span
                  className={`text-[11px] tabular-nums ${
                    noteInput.trim().length > ORGANIZER_NOTE_MAX_LENGTH
                      ? 'text-rose-600 font-bold'
                      : 'text-stone-400'
                  }`}
                >
                  {noteInput.trim().length} / {ORGANIZER_NOTE_MAX_LENGTH}
                </span>
              </div>
              <textarea
                ref={noteTextareaRef}
                id="organizer-note-textarea"
                rows={4}
                maxLength={ORGANIZER_NOTE_MAX_LENGTH}
                value={noteInput}
                disabled={isSavingNote}
                onChange={(e) => {
                  setNoteInput(e.target.value);
                  if (noteValidationError) setNoteValidationError(null);
                  if (noteServerError) setNoteServerError(null);
                }}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    handleSaveNote();
                  }
                }}
                placeholder="Enter a private organizer reminder (e.g. follow up on size/color, confirm link, remind to submit wishlist)..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/30 focus:outline-none text-stone-900 bg-white text-xs leading-relaxed resize-y disabled:bg-stone-50"
              />
              <p className="text-[11px] text-stone-500 flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-stone-400 shrink-0" />
                <span>Private to organizers only — never shown in the public Family Catalog or to participants.</span>
              </p>
            </div>

            {/* Inline Validation or Server Error */}
            {(noteValidationError || noteServerError) && (
              <div
                role="alert"
                className="bg-rose-50 border border-rose-200 p-3 rounded-xl text-xs text-rose-900 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{noteValidationError || noteServerError}</span>
              </div>
            )}

            {/* Modal Actions */}
            <div className="pt-1 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2">
              <div>
                {noteModalTarget.existingNote && (
                  <button
                    type="button"
                    disabled={isSavingNote || clearingNoteParticipantId === noteModalTarget.participantId}
                    onClick={() =>
                      handleClearNote(noteModalTarget.participantId, noteModalTarget.participantName)
                    }
                    className="w-full sm:w-auto px-3 py-2 text-xs font-semibold text-rose-700 hover:text-rose-900 hover:bg-rose-50 rounded-xl border border-rose-200 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                  >
                    {clearingNoteParticipantId === noteModalTarget.participantId ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        <span>Removing...</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Remove Note</span>
                      </>
                    )}
                  </button>
                )}
              </div>
              <div className="flex flex-col-reverse sm:flex-row items-center gap-2">
                <button
                  type="button"
                  disabled={isSavingNote}
                  onClick={closeNoteModal}
                  className="w-full sm:w-auto px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingNote}
                  onClick={handleSaveNote}
                  className="w-full sm:w-auto px-4 py-2.5 bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold rounded-xl transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isSavingNote ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300 shrink-0" />
                      <span>Saving Note...</span>
                    </>
                  ) : (
                    <span>{noteModalTarget.existingNote ? 'Update Note' : 'Save Note'}</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick-Inspect Gift Details Modal (for reading truncated long gift names cleanly) */}
      {inspectingGiftRecord && inspectingGiftRecord.wishlist && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gift-inspect-modal-title"
          className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
          onClick={() => setInspectingGiftRecord(null)}
        >
          <div
            className="relative bg-white rounded-2xl max-w-md w-full shadow-2xl border border-stone-200 overflow-hidden space-y-4 p-5 sm:p-6 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-[#0f4c3a] uppercase tracking-wider block">
                  {inspectingGiftRecord.groupName}
                </span>
                <h3
                  id="gift-inspect-modal-title"
                  className="text-lg font-black text-stone-900 leading-tight"
                >
                  {inspectingGiftRecord.name}&apos;s Gift Request
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingGiftRecord(null)}
                aria-label="Close gift details"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#FAF7F2] p-3.5 rounded-xl border border-[#E7E0D5] space-y-3 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-stone-400 block">
                  Desired Gift Item
                </span>
                <p className="font-bold text-stone-900 text-sm mt-0.5 leading-snug break-words">
                  {inspectingGiftRecord.wishlist.giftName}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-stone-200">
                <div>
                  <span className="text-[10px] text-stone-400 block">Unit × Qty</span>
                  <span className="font-semibold text-stone-800 whitespace-nowrap tabular-nums">
                    ₱{inspectingGiftRecord.wishlist.unitPrice.toLocaleString()} × {inspectingGiftRecord.wishlist.quantity}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-400 block">Total Cost</span>
                  <span className="font-bold text-stone-900 whitespace-nowrap tabular-nums">
                    ₱{inspectingGiftRecord.wishlist.totalCost.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-400 block">Excess</span>
                  <span
                    className={`font-bold whitespace-nowrap tabular-nums ${
                      inspectingGiftRecord.wishlist.excess > 0 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {inspectingGiftRecord.wishlist.excess > 0
                      ? `+₱${inspectingGiftRecord.wishlist.excess.toLocaleString()}`
                      : '₱0'}
                  </span>
                </div>
              </div>
              {inspectingGiftRecord.wishlist.submittedAt && (
                <div className="pt-2 border-t border-stone-200 text-[11px] text-stone-500 space-y-0.5">
                  <div>
                    Submitted: {formatPhilippineTimestamp(inspectingGiftRecord.wishlist.submittedAt)}
                  </div>
                  {getEffectiveEditedAt(inspectingGiftRecord) && (
                    <div className="text-sky-700">
                      Last Edited:{' '}
                      {formatPhilippineTimestamp(getEffectiveEditedAt(inspectingGiftRecord)!)}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              {inspectingGiftRecord.wishlist.imageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectingGiftRecord;
                    setInspectingGiftRecord(null);
                    setPreviewImageModal({
                      imageUrl: target.wishlist!.imageUrl!,
                      giftName: target.wishlist!.giftName,
                      participantName: target.name,
                    });
                  }}
                  className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span>View Photo</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setInspectingGiftRecord(null)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-xl text-xs font-bold cursor-pointer transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Back to Top Navigation */}
      <BackToTopButton variant="section" />
    </div>
  );
};
