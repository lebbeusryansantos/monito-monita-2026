'use client';

import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import Link, { useLinkStatus } from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Lock,
  Unlock,
  Key,
  ShieldCheck,
  LogOut,
  Search,
  RefreshCw,
  FileSpreadsheet,
  FileText,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Save,
  RotateCcw,
  LayoutGrid,
  Table2,
  Gift,
  Tag,
  History,
  X,
  ArrowLeft,
  Clock,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from 'lucide-react';
import { loginOrganizerAction, logoutOrganizerAction } from '../app/actions/organizer';
import {
  getChristmasTrackingDataAction,
  saveChristmasTrackingRecordAction,
  getRecipientTrackingHistoryAction,
  SavedChristmasTrackingSnapshot,
} from '../app/actions/christmasTracker';
import {
  CHRISTMAS_QUICK_ACTIONS,
  ChristmasTrackingRecord,
  FULFILLMENT_STATUS_OPTIONS,
  FulfillmentStatusValue,
  ORGANIZER_OUTCOME_OPTIONS,
  OrganizerOutcomeValue,
  QuickActionDefinition,
  TrackerHistoryEntry,
  TrackerRosterOption,
  computeChristmasTrackerSummary,
  getFulfillmentStatusLabel,
  getOrganizerOutcomeLabel,
  getPickerWarnings,
  quickActionNeedsConfirmation,
  validateTrackerNotes,
} from '../lib/tracking/christmasTracker';
import { formatPhilippineTimestamp } from '../lib/constants/deadline';
import { BackToTopButton } from './BackToTopButton';

interface ChristmasGiftTrackerClientProps {
  initialAuthenticated: boolean;
  initialRecords: ChristmasTrackingRecord[];
  initialRoster: TrackerRosterOption[];
  initialMigrationPending: boolean;
  initialLoadError: string | null;
}

interface RowDraft {
  pickerId: string | null;
  fulfillmentStatus: FulfillmentStatusValue;
  organizerOutcome: OrganizerOutcomeValue;
  notes: string;
}

type AssignmentFilter = 'all' | 'assigned' | 'unassigned';
type DisplayMode = 'auto' | 'cards' | 'table';

function getFulfillmentBadgeClasses(status: FulfillmentStatusValue): string {
  switch (status) {
    case 'fulfilled_received':
      return 'bg-emerald-50 text-emerald-900 border-emerald-300';
    case 'will_arrive_soon':
      return 'bg-amber-50 text-amber-900 border-amber-300';
    case 'unable_to_fulfill':
      return 'bg-rose-50 text-rose-900 border-rose-300';
    case 'cancelled':
      return 'bg-stone-200 text-stone-800 border-stone-300';
    case 'other':
      return 'bg-sky-50 text-sky-900 border-sky-300';
    default:
      return 'bg-stone-100 text-stone-700 border-stone-300';
  }
}

function getOutcomeBadgeClasses(outcome: OrganizerOutcomeValue): string {
  switch (outcome) {
    case 'granted':
      return 'bg-emerald-100 text-emerald-950 border-emerald-300';
    case 'partially_granted':
      return 'bg-amber-100 text-amber-950 border-amber-300';
    case 'needs_followup':
      return 'bg-orange-100 text-orange-950 border-orange-300';
    case 'rejected':
      return 'bg-rose-100 text-rose-950 border-rose-300';
    case 'not_applicable':
      return 'bg-stone-200 text-stone-700 border-stone-300';
    default:
      return 'bg-stone-100 text-stone-700 border-stone-300';
  }
}

const ThumbnailCell: React.FC<{
  imageUrl: string | null;
  giftName: string | null;
  onPreview: () => void;
  size?: 'sm' | 'md';
}> = ({ imageUrl, giftName, onPreview, size = 'md' }) => {
  const [failed, setFailed] = useState(false);
  const sizeClass = size === 'sm' ? 'w-9 h-9 rounded-lg' : 'w-12 h-12 rounded-xl';

  if (imageUrl && !failed) {
    return (
      <button
        type="button"
        onClick={onPreview}
        aria-label={`Preview photo for ${giftName || 'wishlist gift'}`}
        className={`${sizeClass} overflow-hidden bg-stone-100 border border-stone-200 shrink-0 cursor-pointer hover:ring-2 hover:ring-[#0f4c3a] transition`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={giftName || 'Gift photo'}
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      </button>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} bg-[#FAF7F2] border border-[#e5ded3] flex items-center justify-center shrink-0 text-stone-400`}
    >
      <Tag className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
    </div>
  );
};

const BackToMainPageContent: React.FC<{ isNavigating: boolean }> = ({ isNavigating }) => {
  const { pending } = useLinkStatus();
  const busy = isNavigating || pending;
  return (
    <>
      {busy ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
      ) : (
        <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{busy ? 'Opening Main Page...' : 'Back to Main Page'}</span>
    </>
  );
};

export const ChristmasGiftTrackerClient: React.FC<ChristmasGiftTrackerClientProps> = ({
  initialAuthenticated,
  initialRecords,
  initialRoster,
  initialMigrationPending,
  initialLoadError,
}) => {
  // Authentication state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(initialAuthenticated);
  const [passphraseInput, setPassphraseInput] = useState<string>('');
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Authoritative saved records & roster
  const [records, setRecords] = useState<ChristmasTrackingRecord[]>(initialRecords);
  const [roster, setRoster] = useState<TrackerRosterOption[]>(initialRoster);
  const [migrationPending, setMigrationPending] = useState<boolean>(initialMigrationPending);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const [globalError, setGlobalError] = useState<string | null>(initialLoadError);
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);

  // Per-recipient unsaved draft overrides (only populated when user edits a row)
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [savingIds, setSavingIds] = useState<Record<string, boolean>>({});
  const [rowError, setRowError] = useState<Record<string, string>>({});
  const [rowConflict, setRowConflict] = useState<
    Record<string, { message: string; latestSaved: SavedChristmasTrackingSnapshot | null }>
  >({});
  const [rowSavedFlash, setRowSavedFlash] = useState<Record<string, boolean>>({});
  // Synchronous in-flight save guard per recipient to block same-tick double-taps
  const inFlightSavesRef = useRef<Set<string>>(new Set());

  // Unsaved-changes confirmation modal (Refresh, Lock, Back to Main Page, Export)
  const [pendingUnsavedConfirm, setPendingUnsavedConfirm] = useState<{
    kind: 'refresh' | 'lock' | 'navigate_home' | 'export';
    exportFormat?: 'xlsx' | 'csv';
  } | null>(null);

  // In-place session-expiry reauthentication modal (preserves ALL unsaved drafts)
  const [sessionExpiredModal, setSessionExpiredModal] = useState<{
    open: boolean;
    message: string;
  }>({ open: false, message: '' });
  const [reauthPassphrase, setReauthPassphrase] = useState<string>('');
  const [reauthError, setReauthError] = useState<string | null>(null);
  const [isReauthenticating, setIsReauthenticating] = useState<boolean>(false);

  const router = useRouter();

  // Search, Filters & View Mode
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [pickerFilter, setPickerFilter] = useState<string>('all');
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>('all');
  const [fulfillmentFilter, setFulfillmentFilter] = useState<'all' | FulfillmentStatusValue>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | OrganizerOutcomeValue>('all');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('auto');
  const [showMobileFilters, setShowMobileFilters] = useState<boolean>(false);

  // Confirmation modal for quick actions that overwrite non-default statuses
  const [pendingQuickConfirm, setPendingQuickConfirm] = useState<{
    record: ChristmasTrackingRecord;
    draft: RowDraft;
    action: QuickActionDefinition;
  } | null>(null);

  // Image lightbox preview
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    title: string;
    recipientName: string;
  } | null>(null);

  // Audit history drawer/panel per recipient
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [historyCache, setHistoryCache] = useState<Record<string, TrackerHistoryEntry[]>>({});
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<Record<string, string>>({});

  // Export download state
  const [downloadingFormat, setDownloadingFormat] = useState<'xlsx' | 'csv' | null>(null);

  // Single-click navigation guard for Back to Main Page
  const [isReturningHome, setIsReturningHome] = useState<boolean>(false);

  const rosterById = useMemo(
    () => new Map<string, TrackerRosterOption>(roster.map((r) => [r.id, r])),
    [roster]
  );

  // Ordered unique family groups from live records
  const familyGroups = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }>();
    records.forEach((r) => {
      if (!map.has(r.familyGroupId)) {
        map.set(r.familyGroupId, {
          id: r.familyGroupId,
          code: r.familyGroupCode,
          name: r.familyGroupName,
        });
      }
    });
    return Array.from(map.values());
  }, [records]);

  // Summary statistics strictly reflect saved database records
  const summary = useMemo(() => computeChristmasTrackerSummary(records), [records]);

  // Helper to get effective draft (or saved record baseline)
  const getEffectiveDraft = useCallback(
    (record: ChristmasTrackingRecord): RowDraft => {
      return (
        drafts[record.recipientId] ?? {
          pickerId: record.pickerId,
          fulfillmentStatus: record.fulfillmentStatus,
          organizerOutcome: record.organizerOutcome,
          notes: record.notes,
        }
      );
    },
    [drafts]
  );

  const isRowDirty = useCallback(
    (record: ChristmasTrackingRecord): boolean => {
      const d = drafts[record.recipientId];
      if (!d) return false;
      return (
        d.pickerId !== record.pickerId ||
        d.fulfillmentStatus !== record.fulfillmentStatus ||
        d.organizerOutcome !== record.organizerOutcome ||
        d.notes.trim() !== record.notes.trim()
      );
    },
    [drafts]
  );

  // Truly dirty recipient rows (strictly excludes rows edited back to match saved DB state)
  const dirtyRecords = useMemo(
    () => records.filter((r) => isRowDirty(r)),
    [records, isRowDirty]
  );
  const unsavedCount = dirtyRecords.length;

  // Browser reload / tab close protection — active ONLY when unsaved edits exist
  useEffect(() => {
    if (!isAuthenticated || unsavedCount === 0) {
      return;
    }

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isAuthenticated, unsavedCount]);

  // Open in-place reauthentication modal without discarding unsaved drafts or loaded records
  const openSessionExpiredPrompt = (message: string) => {
    setReauthPassphrase('');
    setReauthError(null);
    setSessionExpiredModal({ open: true, message });
  };

  // Effective assignment list for live duplicate-picker & self-pick warnings
  const effectiveAssignments = useMemo(
    () =>
      records.map((r) => {
        const d = drafts[r.recipientId];
        return {
          recipientId: r.recipientId,
          recipientName: r.recipientName,
          pickerId: d ? d.pickerId : r.pickerId,
        };
      }),
    [records, drafts]
  );

  const loadData = async () => {
    setIsLoadingData(true);
    setGlobalError(null);
    try {
      const res = await getChristmasTrackingDataAction();
      if (res.success) {
        setRecords(res.records);
        setRoster(res.roster);
        setMigrationPending(res.migrationPending);
        setDrafts({});
        setRowError({});
        setRowConflict({});
      } else if (res.code === 'UNAUTHORIZED') {
        if (records.length > 0 || Object.keys(drafts).length > 0) {
          openSessionExpiredPrompt(
            'Your organizer session has expired. Re-enter your passphrase to refresh—any unsaved edits remain preserved until you choose to refresh.'
          );
        } else {
          setIsAuthenticated(false);
          setAuthError('Your organizer session has expired. Please unlock again.');
        }
      } else {
        setGlobalError(res.message);
      }
    } catch {
      setGlobalError('Could not load Christmas Day tracking data. Please try again.');
    } finally {
      setIsLoadingData(false);
    }
  };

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
        await loadData();
      } else {
        setAuthError(res.message);
      }
    } catch {
      setAuthError('An unexpected authentication error occurred. Please try again.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Reauthenticate in place after session expiry while preserving ALL unsaved drafts
  const handleReauthenticate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reauthPassphrase.trim()) {
      setReauthError('Please enter the organizer passphrase.');
      return;
    }
    setIsReauthenticating(true);
    setReauthError(null);
    try {
      const res = await loginOrganizerAction(reauthPassphrase);
      if (res.success) {
        setSessionExpiredModal({ open: false, message: '' });
        setReauthPassphrase('');
        setReauthError(null);
        setGlobalNotice(
          unsavedCount > 0
            ? `Organizer session restored. Your ${unsavedCount} unsaved edit${unsavedCount === 1 ? '' : 's'} remain in place—review and tap Save when ready.`
            : 'Organizer session restored. You can continue managing the tracker.'
        );
      } else {
        setReauthError(res.message);
      }
    } catch {
      setReauthError('An unexpected authentication error occurred. Please try again.');
    } finally {
      setIsReauthenticating(false);
    }
  };

  const handleLock = async () => {
    try {
      await logoutOrganizerAction();
    } catch {
      // Ignore network errors on logout and clear local view state immediately
    }
    setSessionExpiredModal({ open: false, message: '' });
    setPendingUnsavedConfirm(null);
    setIsAuthenticated(false);
    setRecords([]);
    setRoster([]);
    setDrafts({});
    setRowError({});
    setRowConflict({});
    setHistoryCache({});
    setExpandedHistoryId(null);
    setPassphraseInput('');
    setReauthPassphrase('');
    setAuthError(null);
  };

  const requestRefresh = () => {
    if (unsavedCount > 0) {
      setPendingUnsavedConfirm({ kind: 'refresh' });
      return;
    }
    void loadData();
  };

  const requestLock = () => {
    if (unsavedCount > 0) {
      setPendingUnsavedConfirm({ kind: 'lock' });
      return;
    }
    void handleLock();
  };

  const requestExport = (format: 'xlsx' | 'csv') => {
    if (downloadingFormat || records.length === 0) return;
    if (unsavedCount > 0) {
      setPendingUnsavedConfirm({ kind: 'export', exportFormat: format });
      return;
    }
    void handleExport(format);
  };

  const handleConfirmUnsavedAction = async () => {
    if (!pendingUnsavedConfirm) return;
    const action = pendingUnsavedConfirm;
    setPendingUnsavedConfirm(null);

    if (action.kind === 'refresh') {
      await loadData();
      return;
    }
    if (action.kind === 'lock') {
      await handleLock();
      return;
    }
    if (action.kind === 'navigate_home') {
      setDrafts({});
      setRowConflict({});
      setIsReturningHome(true);
      router.push('/');
      return;
    }
    if (action.kind === 'export' && action.exportFormat) {
      await handleExport(action.exportFormat);
    }
  };

  const updateDraftField = <K extends keyof RowDraft>(
    record: ChristmasTrackingRecord,
    field: K,
    value: RowDraft[K]
  ) => {
    const base = getEffectiveDraft(record);
    const next: RowDraft = { ...base, [field]: value };
    setDrafts((prev) => ({ ...prev, [record.recipientId]: next }));
    setRowError((prev) => (prev[record.recipientId] ? { ...prev, [record.recipientId]: '' } : prev));
    setRowSavedFlash((prev) =>
      prev[record.recipientId] ? { ...prev, [record.recipientId]: false } : prev
    );
  };

  const discardDraft = (recipientId: string) => {
    setDrafts((prev) => {
      const copy = { ...prev };
      delete copy[recipientId];
      return copy;
    });
    setRowError((prev) => ({ ...prev, [recipientId]: '' }));
    setRowConflict((prev) => {
      if (!prev[recipientId]) return prev;
      const copy = { ...prev };
      delete copy[recipientId];
      return copy;
    });
  };

  // Load latest authoritative state for a single conflicted recipient without touching other unsaved drafts
  const applyLatestConflictRecord = async (recipientId: string) => {
    const conflict = rowConflict[recipientId];
    if (!conflict) return;

    if (conflict.latestSaved) {
      const latest = conflict.latestSaved;
      setRecords((prev) =>
        prev.map((item) =>
          item.recipientId === recipientId
            ? {
                ...item,
                pickerId: latest.pickerId,
                fulfillmentStatus: latest.fulfillmentStatus,
                organizerOutcome: latest.organizerOutcome,
                notes: latest.notes,
                createdAt: latest.createdAt,
                updatedAt: latest.updatedAt,
              }
            : item
        )
      );
      discardDraft(recipientId);
      setGlobalNotice('Loaded the latest saved record for this recipient. You can review and edit again.');
      return;
    }

    // Fallback: refresh full dataset for that single recipient without clearing other recipients' drafts
    try {
      const res = await getChristmasTrackingDataAction();
      if (res.success) {
        const refreshed = res.records.find((r) => r.recipientId === recipientId);
        if (refreshed) {
          setRecords((prev) =>
            prev.map((item) => (item.recipientId === recipientId ? refreshed : item))
          );
        }
        discardDraft(recipientId);
        setGlobalNotice('Loaded the latest saved record for this recipient. You can review and edit again.');
      } else if (res.code === 'UNAUTHORIZED') {
        openSessionExpiredPrompt(
          'Your organizer session has expired. Re-enter your passphrase to load the latest record—all unsaved edits remain preserved.'
        );
      } else {
        setRowError((prev) => ({ ...prev, [recipientId]: res.message }));
      }
    } catch {
      setRowError((prev) => ({
        ...prev,
        [recipientId]: 'Could not reload latest record. Please check your connection and try again.',
      }));
    }
  };

  const executeSave = async (
    record: ChristmasTrackingRecord,
    draftToSave: RowDraft,
    actionSource = 'manual'
  ) => {
    // Synchronous in-flight re-entry guard per recipient (other recipients remain independently saveable)
    if (inFlightSavesRef.current.has(record.recipientId)) {
      return;
    }

    const notesCheck = validateTrackerNotes(draftToSave.notes);
    if (!notesCheck.isValid) {
      setRowError((prev) => ({
        ...prev,
        [record.recipientId]: notesCheck.error || 'Notes must be at least 3 characters (or leave empty).',
      }));
      return;
    }

    inFlightSavesRef.current.add(record.recipientId);
    setSavingIds((prev) => ({ ...prev, [record.recipientId]: true }));
    setRowError((prev) => ({ ...prev, [record.recipientId]: '' }));
    setGlobalNotice(null);

    try {
      const res = await saveChristmasTrackingRecordAction({
        recipientId: record.recipientId,
        pickerId: draftToSave.pickerId,
        fulfillmentStatus: draftToSave.fulfillmentStatus,
        organizerOutcome: draftToSave.organizerOutcome,
        notes: draftToSave.notes,
        actionSource,
        expectedUpdatedAt: record.updatedAt,
      });

      if (!res.success) {
        if (res.code === 'UNAUTHORIZED') {
          // Preserve ALL unsaved drafts (including this quick action or manual edit!)
          setDrafts((prev) => ({ ...prev, [record.recipientId]: draftToSave }));
          openSessionExpiredPrompt(
            'Your organizer session expired while saving. Re-enter your passphrase to continue—all unsaved edits have been preserved.'
          );
          return;
        }
        if (res.code === 'CONFLICT') {
          // Preserve current organizer's draft and surface competing state clearly without overwriting
          setDrafts((prev) => ({ ...prev, [record.recipientId]: draftToSave }));
          setRowConflict((prev) => ({
            ...prev,
            [record.recipientId]: {
              message: res.message,
              latestSaved: res.latestSaved ?? null,
            },
          }));
          return;
        }
        if (res.code === 'MIGRATION_PENDING') {
          setMigrationPending(true);
        }
        setDrafts((prev) => ({ ...prev, [record.recipientId]: draftToSave }));
        setRowError((prev) => ({ ...prev, [record.recipientId]: res.message }));
        return;
      }

      // Apply authoritative saved record into state and clear ONLY this recipient's draft & conflict
      setRecords((prev) =>
        prev.map((item) =>
          item.recipientId === record.recipientId
            ? {
                ...item,
                pickerId: res.saved.pickerId,
                fulfillmentStatus: res.saved.fulfillmentStatus,
                organizerOutcome: res.saved.organizerOutcome,
                notes: res.saved.notes,
                createdAt: res.saved.createdAt,
                updatedAt: res.saved.updatedAt,
              }
            : item
        )
      );
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[record.recipientId];
        return copy;
      });
      setRowConflict((prev) => {
        if (!prev[record.recipientId]) return prev;
        const copy = { ...prev };
        delete copy[record.recipientId];
        return copy;
      });
      setRowSavedFlash((prev) => ({ ...prev, [record.recipientId]: true }));
      setTimeout(() => {
        setRowSavedFlash((prev) => ({ ...prev, [record.recipientId]: false }));
      }, 2600);

      // Refresh open history panel if currently expanded for this recipient
      if (expandedHistoryId === record.recipientId) {
        const histRes = await getRecipientTrackingHistoryAction(record.recipientId);
        if (histRes.success) {
          setHistoryCache((prev) => ({ ...prev, [record.recipientId]: histRes.entries }));
        }
      }
    } catch {
      setDrafts((prev) => ({ ...prev, [record.recipientId]: draftToSave }));
      setRowError((prev) => ({
        ...prev,
        [record.recipientId]: 'Failed to save due to a network or server error. Your edits remain in place.',
      }));
    } finally {
      inFlightSavesRef.current.delete(record.recipientId);
      setSavingIds((prev) => ({ ...prev, [record.recipientId]: false }));
    }
  };

  const handleQuickActionClick = (record: ChristmasTrackingRecord, action: QuickActionDefinition) => {
    const currentDraft = getEffectiveDraft(record);
    const notesCheck = validateTrackerNotes(currentDraft.notes);
    if (!notesCheck.isValid) {
      setRowError((prev) => ({
        ...prev,
        [record.recipientId]: notesCheck.error || 'Fix notes before applying a quick action.',
      }));
      return;
    }

    const nextDraft: RowDraft = {
      ...currentDraft,
      fulfillmentStatus: action.nextFulfillmentStatus ?? currentDraft.fulfillmentStatus,
      organizerOutcome: action.nextOrganizerOutcome,
    };

    if (
      quickActionNeedsConfirmation(
        currentDraft.fulfillmentStatus,
        currentDraft.organizerOutcome,
        action
      )
    ) {
      setPendingQuickConfirm({ record, draft: nextDraft, action });
      return;
    }

    void executeSave(record, nextDraft, `quick:${action.id}`);
  };

  const handleConfirmQuickAction = async () => {
    if (!pendingQuickConfirm) return;
    const { record, draft, action } = pendingQuickConfirm;
    setPendingQuickConfirm(null);
    await executeSave(record, draft, `quick:${action.id}`);
  };

  const handleToggleHistory = async (recipientId: string) => {
    if (expandedHistoryId === recipientId) {
      setExpandedHistoryId(null);
      return;
    }
    setExpandedHistoryId(recipientId);
    setLoadingHistoryId(recipientId);
    setHistoryError((prev) => ({ ...prev, [recipientId]: '' }));

    try {
      const res = await getRecipientTrackingHistoryAction(recipientId);
      if (res.success) {
        setHistoryCache((prev) => ({ ...prev, [recipientId]: res.entries }));
      } else if (res.code === 'UNAUTHORIZED') {
        setExpandedHistoryId(null);
        openSessionExpiredPrompt(
          'Your organizer session expired. Re-enter your passphrase to view tracking history—all unsaved edits remain preserved.'
        );
      } else {
        setHistoryError((prev) => ({ ...prev, [recipientId]: res.message }));
      }
    } catch {
      setHistoryError((prev) => ({ ...prev, [recipientId]: 'Could not load change history.' }));
    } finally {
      setLoadingHistoryId(null);
    }
  };

  const handleExport = async (format: 'xlsx' | 'csv') => {
    if (downloadingFormat) return;
    setDownloadingFormat(format);
    setGlobalError(null);
    try {
      const res = await fetch(`/api/organizer/christmas-tracker/export?format=${format}`, {
        method: 'GET',
        credentials: 'include',
      });
      if (!res.ok) {
        if (res.status === 401) {
          openSessionExpiredPrompt(
            'Your organizer session expired. Re-enter your passphrase to export—all unsaved edits remain preserved.'
          );
          return;
        }
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || `Export failed (HTTP ${res.status})`);
      }

      const disposition = res.headers.get('Content-Disposition');
      let filename = `Monito_Monita_2026_Christmas_Day_Tracker.${format}`;
      if (disposition) {
        const match = disposition.match(/filename="?([^"]+)"?/);
        if (match && match[1]) filename = match[1];
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      setGlobalNotice(`Exported ${format.toUpperCase()} backup successfully.`);
    } catch (err: unknown) {
      setGlobalError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setDownloadingFormat(null);
    }
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setGroupFilter('all');
    setPickerFilter('all');
    setAssignmentFilter('all');
    setFulfillmentFilter('all');
    setOutcomeFilter('all');
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    groupFilter !== 'all' ||
    pickerFilter !== 'all' ||
    assignmentFilter !== 'all' ||
    fulfillmentFilter !== 'all' ||
    outcomeFilter !== 'all';

  const activeDropdownFilterCount = [
    groupFilter !== 'all',
    pickerFilter !== 'all',
    assignmentFilter !== 'all',
    fulfillmentFilter !== 'all',
    outcomeFilter !== 'all',
  ].filter(Boolean).length;

  // Master filtered records
  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (groupFilter !== 'all' && r.familyGroupId !== groupFilter) return false;
      if (pickerFilter !== 'all' && r.pickerId !== pickerFilter) return false;
      if (assignmentFilter === 'assigned' && !r.pickerId) return false;
      if (assignmentFilter === 'unassigned' && r.pickerId) return false;
      if (fulfillmentFilter !== 'all' && r.fulfillmentStatus !== fulfillmentFilter) return false;
      if (outcomeFilter !== 'all' && r.organizerOutcome !== outcomeFilter) return false;

      if (q) {
        const pickerName = r.pickerId ? (rosterById.get(r.pickerId)?.name || '').toLowerCase() : '';
        const matches =
          r.recipientName.toLowerCase().includes(q) ||
          pickerName.includes(q) ||
          (r.giftName && r.giftName.toLowerCase().includes(q)) ||
          r.familyGroupName.toLowerCase().includes(q) ||
          r.notes.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [
    records,
    searchQuery,
    groupFilter,
    pickerFilter,
    assignmentFilter,
    fulfillmentFilter,
    outcomeFilter,
    rosterById,
  ]);

  // Helper to toggle summary card click filters cleanly
  const applySummaryCardFilter = (
    kind:
      | 'all'
      | 'assigned'
      | 'unassigned'
      | `outcome:${OrganizerOutcomeValue}`
      | `fulfillment:${FulfillmentStatusValue}`
  ) => {
    if (kind === 'all') {
      resetAllFilters();
      return;
    }
    if (kind === 'assigned' || kind === 'unassigned') {
      setFulfillmentFilter('all');
      setOutcomeFilter('all');
      setAssignmentFilter((prev) => (prev === kind ? 'all' : kind));
      return;
    }
    if (kind.startsWith('outcome:')) {
      const val = kind.slice('outcome:'.length) as OrganizerOutcomeValue;
      setAssignmentFilter('all');
      setFulfillmentFilter('all');
      setOutcomeFilter((prev) => (prev === val ? 'all' : val));
      return;
    }
    if (kind.startsWith('fulfillment:')) {
      const val = kind.slice('fulfillment:'.length) as FulfillmentStatusValue;
      setAssignmentFilter('all');
      setOutcomeFilter('all');
      setFulfillmentFilter((prev) => (prev === val ? 'all' : val));
    }
  };

  // ============================================================================
  // UNAUTHENTICATED VIEW: Organizer Passphrase Gate (Zero tracking data rendered)
  // ============================================================================
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col justify-between">
        <header className="bg-[#0f4c3a] text-white border-b border-emerald-950 px-4 py-3">
          <div className="max-w-5xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-amber-300" />
              <span className="font-extrabold text-sm sm:text-base tracking-tight">
                Monito Monita 2026
              </span>
            </div>
            <Link
              href="/"
              aria-label="Back to Main Page"
              aria-busy={isReturningHome}
              aria-disabled={isReturningHome}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                  return;
                }
                if (unsavedCount > 0) {
                  e.preventDefault();
                  setPendingUnsavedConfirm({ kind: 'navigate_home' });
                  return;
                }
                if (isReturningHome) {
                  e.preventDefault();
                  return;
                }
                setIsReturningHome(true);
              }}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-100 hover:text-white bg-emerald-950/50 px-3 py-1.5 rounded-lg border border-emerald-800 transition-colors shrink-0 ${
                isReturningHome ? 'opacity-80 cursor-wait pointer-events-none' : ''
              }`}
            >
              <BackToMainPageContent isNavigating={isReturningHome} />
            </Link>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-stone-800 space-y-6">
            <div className="text-center space-y-2">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 mb-1">
                <Lock className="w-7 h-7" />
              </div>
              <h1 className="text-2xl font-black tracking-tight text-white">
                Christmas Day Gift Tracker
              </h1>
              <p className="text-stone-400 text-xs sm:text-sm leading-relaxed">
                Private organizer dashboard for managing Monito Monita 2026 pickers, fulfillment statuses, and Christmas Day outcomes.
              </p>
            </div>

            <form onSubmit={handleUnlock} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="christmas-tracker-passphrase"
                  className="block text-xs font-bold uppercase tracking-wider text-stone-300"
                >
                  Organizer Passphrase
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="christmas-tracker-passphrase"
                    type="password"
                    value={passphraseInput}
                    onChange={(e) => setPassphraseInput(e.target.value)}
                    placeholder="Enter organizer passphrase..."
                    disabled={isAuthenticating}
                    autoComplete="current-password"
                    className="w-full pl-9 pr-4 py-3 bg-stone-800 border border-stone-700 rounded-xl text-white text-sm placeholder-stone-500 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 bg-rose-950/70 border border-rose-800 text-rose-200 text-xs p-3 rounded-xl"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isAuthenticating}
                className="w-full min-h-[46px] flex items-center justify-center gap-2 bg-[#0f4c3a] hover:bg-[#0a3528] disabled:bg-stone-800 text-white font-bold py-3 px-4 rounded-xl text-sm transition-colors shadow-md cursor-pointer disabled:cursor-not-allowed"
              >
                {isAuthenticating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                    <span>Verifying Passphrase...</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-4 h-4 text-amber-400" />
                    <span>Unlock Gift Tracker</span>
                  </>
                )}
              </button>
            </form>

            <p className="text-[11px] text-stone-500 text-center border-t border-stone-800 pt-3">
              Protected by server-side signed HTTP-only organizer session cookies. Unauthorized requests cannot read or modify tracking data.
            </p>
          </div>
        </main>
      </div>
    );
  }

  // ============================================================================
  // AUTHENTICATED VIEW: Christmas Day Gift Tracker
  // Zero horizontal scrolling across Desktop (>= 1280px), Tablet, and Mobile:
  // - Below `xl` (< 1280px, including iPad Portrait 1024x1366, 768x1024, and Mobile):
  //   always renders the responsive Cards layout so users never scroll horizontally.
  // - At `xl` and above (>= 1280px, including 1366x768, 1366x1024, and 1920x1080):
  //   defaults to a fixed-width, 100%-fit Table with optional switch to 2-column Cards.
  // ============================================================================
  const isCardsPreferredOnDesktop = displayMode === 'cards';
  const cardsContainerClass = isCardsPreferredOnDesktop
    ? 'grid grid-cols-1 lg:grid-cols-2 gap-3.5'
    : 'grid grid-cols-1 lg:grid-cols-2 gap-3.5 xl:hidden';
  const tableContainerClass = isCardsPreferredOnDesktop ? 'hidden' : 'hidden xl:block';

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-900 pb-16 overflow-x-clip">
      {/* Top Sticky Organizer Bar */}
      <header className="sticky top-0 z-40 bg-stone-900 text-white border-b border-stone-800 shadow-md">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center justify-between md:justify-start gap-2.5 min-w-0">
            <Link
              href="/"
              aria-label="Back to Main Page"
              aria-busy={isReturningHome}
              aria-disabled={isReturningHome}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                  return;
                }
                if (unsavedCount > 0) {
                  e.preventDefault();
                  setPendingUnsavedConfirm({ kind: 'navigate_home' });
                  return;
                }
                if (isReturningHome) {
                  e.preventDefault();
                  return;
                }
                setIsReturningHome(true);
              }}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold text-stone-200 hover:text-white bg-stone-800 hover:bg-stone-700 px-2.5 sm:px-3 py-2 rounded-xl border border-stone-700 transition-colors shrink-0 whitespace-nowrap ${
                isReturningHome ? 'opacity-80 cursor-wait pointer-events-none' : ''
              }`}
            >
              <BackToMainPageContent isNavigating={isReturningHome} />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="font-black text-sm sm:text-lg tracking-tight text-white truncate">
                  Christmas Day Gift Tracker
                </h1>
                <span className="hidden lg:inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/30 shrink-0">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Organizer Only</span>
                </span>
              </div>
              <p className="text-[11px] text-stone-400 truncate hidden sm:block">
                Monito Monita 2026 • Private Live Assignment, Fulfillment &amp; Outcome Register
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => requestExport('xlsx')}
              disabled={downloadingFormat !== null || records.length === 0}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] disabled:bg-stone-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              {downloadingFormat === 'xlsx' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300 shrink-0" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              )}
              <span>Excel</span>
            </button>

            <button
              type="button"
              onClick={() => requestExport('csv')}
              disabled={downloadingFormat !== null || records.length === 0}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-stone-800 hover:bg-stone-700 disabled:bg-stone-800/50 text-stone-100 text-xs font-bold border border-stone-700 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              {downloadingFormat === 'csv' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300 shrink-0" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              )}
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={requestRefresh}
              disabled={isLoadingData}
              aria-label="Refresh tracking data"
              className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 sm:py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold border border-stone-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isLoadingData ? 'animate-spin text-amber-300' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={requestLock}
              className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 sm:py-2 rounded-xl bg-stone-800 hover:bg-rose-950 text-stone-200 hover:text-rose-200 text-xs font-bold border border-stone-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-3 sm:px-6 pt-4 sm:pt-6 space-y-4 sm:space-y-5">
        {/* Unsaved Changes Indicator Banner (shown ONLY when 1+ rows have unsaved edits) */}
        {unsavedCount > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="bg-amber-50 border-2 border-amber-400 rounded-2xl px-3.5 py-2.5 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2 shadow-xs"
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <div className="min-w-0">
                <strong className="font-extrabold">
                  {unsavedCount} unsaved {unsavedCount === 1 ? 'change' : 'changes'}:
                </strong>{' '}
                <span className="text-amber-900">
                  {dirtyRecords
                    .slice(0, 4)
                    .map((r) => r.recipientName)
                    .join(', ')}
                  {dirtyRecords.length > 4 ? ` + ${dirtyRecords.length - 4} more` : ''}
                </span>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-amber-800">
              Tap <strong>Save</strong> on each highlighted recipient to persist to Supabase
            </span>
          </div>
        )}

        {/* Migration Pending Diagnostic Banner */}
        {migrationPending && (
          <div
            role="alert"
            className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-4 text-xs sm:text-sm text-amber-950 flex items-start gap-3 shadow-xs"
          >
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <strong className="block font-extrabold">Database Migration Required Before Saving</strong>
              <p className="leading-relaxed">
                The <code className="font-mono bg-amber-100 px-1 rounded">christmas_gift_tracking</code> table is not yet present in Supabase. Apply migration{' '}
                <code className="font-mono bg-amber-100 px-1 rounded">
                  supabase/migrations/20261202000001_create_christmas_gift_tracking.sql
                </code>{' '}
                to enable persistent Christmas Day tracking and history.
              </p>
            </div>
          </div>
        )}

        {/* Global Error Banner */}
        {globalError && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-300 rounded-2xl p-3.5 text-xs sm:text-sm text-rose-900 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{globalError}</span>
            </div>
            <button
              type="button"
              onClick={() => setGlobalError(null)}
              aria-label="Dismiss error"
              className="p-1 rounded-lg hover:bg-rose-100 text-rose-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Global Success Notice */}
        {globalNotice && (
          <div
            role="status"
            className="bg-emerald-50 border border-emerald-300 rounded-2xl p-3.5 text-xs sm:text-sm text-emerald-900 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{globalNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setGlobalNotice(null)}
              aria-label="Dismiss notice"
              className="p-1 rounded-lg hover:bg-emerald-100 text-emerald-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Phase 7: Compact Clickable Dashboard Summary Statistics */}
        <section aria-label="Christmas Day tracking summary statistics">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2 sm:gap-2.5">
            {(
              [
                {
                  id: 'all',
                  label: 'Total Recipients',
                  value: summary.totalRecipients,
                  active: !hasActiveFilters,
                  tone: 'bg-white border-[#e5ded3] text-stone-900',
                },
                {
                  id: 'assigned',
                  label: 'Assigned Pickers',
                  value: summary.assignedPickers,
                  active: assignmentFilter === 'assigned',
                  tone: 'bg-white border-emerald-200 text-emerald-900',
                },
                {
                  id: 'unassigned',
                  label: 'Unassigned',
                  value: summary.unassignedRecipients,
                  active: assignmentFilter === 'unassigned',
                  tone: 'bg-amber-50/70 border-amber-300 text-amber-950',
                },
                {
                  id: 'outcome:pending',
                  label: 'Pending Outcomes',
                  value: summary.pendingOutcomes,
                  active: outcomeFilter === 'pending',
                  tone: 'bg-white border-stone-200 text-stone-800',
                },
                {
                  id: 'outcome:granted',
                  label: 'Granted',
                  value: summary.granted,
                  active: outcomeFilter === 'granted',
                  tone: 'bg-emerald-50/70 border-emerald-300 text-emerald-950',
                },
                {
                  id: 'outcome:rejected',
                  label: 'Rejected',
                  value: summary.rejected,
                  active: outcomeFilter === 'rejected',
                  tone: 'bg-rose-50/60 border-rose-200 text-rose-950',
                },
                {
                  id: 'outcome:partially_granted',
                  label: 'Partially Granted',
                  value: summary.partiallyGranted,
                  active: outcomeFilter === 'partially_granted',
                  tone: 'bg-amber-50/50 border-amber-200 text-amber-950',
                },
                {
                  id: 'outcome:needs_followup',
                  label: 'Needs Follow-up',
                  value: summary.needsFollowup,
                  active: outcomeFilter === 'needs_followup',
                  tone: 'bg-orange-50/70 border-orange-300 text-orange-950',
                },
                {
                  id: 'fulfillment:fulfilled_received',
                  label: 'Fulfilled / Received',
                  value: summary.fulfilledReceived,
                  active: fulfillmentFilter === 'fulfilled_received',
                  tone: 'bg-emerald-50/50 border-emerald-200 text-emerald-900',
                },
                {
                  id: 'fulfillment:will_arrive_soon',
                  label: 'Will Arrive Soon',
                  value: summary.willArriveSoon,
                  active: fulfillmentFilter === 'will_arrive_soon',
                  tone: 'bg-amber-50/50 border-amber-200 text-amber-900',
                },
                {
                  id: 'fulfillment:unable_to_fulfill',
                  label: 'Unable to Fulfill',
                  value: summary.unableToFulfill,
                  active: fulfillmentFilter === 'unable_to_fulfill',
                  tone: 'bg-rose-50/50 border-rose-200 text-rose-900',
                },
              ] as const
            ).map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => applySummaryCardFilter(card.id)}
                aria-pressed={card.active}
                className={`text-left rounded-xl p-2.5 sm:p-3 border transition-all cursor-pointer shadow-2xs hover:shadow-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0f4c3a] ${
                  card.tone
                } ${card.active ? 'ring-2 ring-[#0f4c3a] border-[#0f4c3a]' : ''}`}
              >
                <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider opacity-75 leading-tight">
                  {card.label}
                </div>
                <div className="text-xl sm:text-2xl font-black mt-0.5 tabular-nums">{card.value}</div>
              </button>
            ))}
          </div>
        </section>

        {/* Phase 8: Search, Filters & View Toggle */}
        <section
          aria-label="Search and filter controls"
          className="bg-white rounded-2xl p-3.5 sm:p-4 border border-[#e5ded3] shadow-xs space-y-3"
        >
          <div className="flex flex-col md:flex-row gap-2.5 md:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1 min-w-0 md:max-w-xl">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search recipient, picker, gift, family group, or notes..."
                aria-label="Search Christmas Day tracking records"
                className="w-full min-h-[42px] pl-10 pr-14 py-2 rounded-xl border border-stone-200 bg-stone-50/60 text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-stone-500 hover:text-stone-800 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Right controls: Unassigned quick toggle + Mobile Filters Toggle + Desktop Cards/Table Toggle + Reset */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setAssignmentFilter((prev) => (prev === 'unassigned' ? 'all' : 'unassigned'))
                }
                aria-pressed={assignmentFilter === 'unassigned'}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  assignmentFilter === 'unassigned'
                    ? 'bg-amber-700 text-white border-amber-700'
                    : 'bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100'
                }`}
              >
                Unassigned ({summary.unassignedRecipients})
              </button>

              {/* Mobile-only collapsible filter toggle so cards stay easy to reach */}
              <button
                type="button"
                onClick={() => setShowMobileFilters((prev) => !prev)}
                aria-expanded={showMobileFilters}
                aria-controls="tracker-filter-dropdowns"
                className="md:hidden min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0f4c3a] shrink-0" />
                <span>Filters</span>
                {activeDropdownFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#0f4c3a] text-white text-[10px] font-bold leading-none tabular-nums">
                    {activeDropdownFilterCount}
                  </span>
                )}
              </button>

              {/* Cards / Table toggle shown at xl+ (>= 1280px) where table fits with zero horizontal scroll */}
              <div
                role="group"
                aria-label="Tracker display view"
                className="hidden xl:inline-flex items-center bg-stone-100 p-1 rounded-xl border border-stone-200"
              >
                <button
                  type="button"
                  onClick={() => setDisplayMode('cards')}
                  aria-pressed={isCardsPreferredOnDesktop}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    isCardsPreferredOnDesktop
                      ? 'bg-[#0f4c3a] text-white'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Cards</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode('table')}
                  aria-pressed={!isCardsPreferredOnDesktop}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    !isCardsPreferredOnDesktop
                      ? 'bg-[#0f4c3a] text-white'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>Table</span>
                </button>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          </div>

          {/* Filter Dropdowns Row — collapsible on mobile (< md), multi-row on tablet, single compact row on desktop */}
          <div
            id="tracker-filter-dropdowns"
            className={`${
              showMobileFilters ? 'grid' : 'hidden md:grid'
            } grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2 pt-2 border-t border-stone-100`}
          >
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              aria-label="Filter by family group"
              className="w-full min-w-0 min-h-[42px] px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-medium text-stone-800 cursor-pointer truncate"
            >
              <option value="all">All Family Groups ({familyGroups.length})</option>
              {familyGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.code}: {g.name}
                </option>
              ))}
            </select>

            <select
              value={pickerFilter}
              onChange={(e) => setPickerFilter(e.target.value)}
              aria-label="Filter by Picked By"
              className="w-full min-w-0 min-h-[42px] px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-medium text-stone-800 cursor-pointer truncate"
            >
              <option value="all">Picked By: Anyone</option>
              {roster.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.groupName})
                </option>
              ))}
            </select>

            <select
              value={assignmentFilter}
              onChange={(e) => setAssignmentFilter(e.target.value as AssignmentFilter)}
              aria-label="Filter by picker assignment status"
              className="w-full min-w-0 min-h-[42px] px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-medium text-stone-800 cursor-pointer truncate"
            >
              <option value="all">Assignment: All</option>
              <option value="assigned">Assigned Pickers</option>
              <option value="unassigned">Unassigned Only</option>
            </select>

            <select
              value={fulfillmentFilter}
              onChange={(e) =>
                setFulfillmentFilter(e.target.value as 'all' | FulfillmentStatusValue)
              }
              aria-label="Filter by fulfillment status"
              className="w-full min-w-0 min-h-[42px] px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-medium text-stone-800 cursor-pointer truncate"
            >
              <option value="all">Fulfillment: All Statuses</option>
              {FULFILLMENT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value as 'all' | OrganizerOutcomeValue)}
              aria-label="Filter by organizer outcome"
              className="w-full min-w-0 min-h-[42px] px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-medium text-stone-800 cursor-pointer truncate"
            >
              <option value="all">Outcome: All Outcomes</option>
              {ORGANIZER_OUTCOME_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500 pt-0.5">
            <span>
              Showing <strong className="text-stone-900">{filteredRecords.length}</strong> of{' '}
              <strong className="text-stone-900">{records.length}</strong> registered recipients
            </span>
            <span className="hidden sm:inline">
              Edit fields and tap <strong>Save</strong> (or use a Quick Action) to persist to Supabase
            </span>
          </div>
        </section>

        {/* Loading State */}
        {isLoadingData && records.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#e5ded3] p-12 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-[#0f4c3a] animate-spin mx-auto" />
            <p className="text-sm font-semibold text-stone-600">Loading Christmas Day Gift Tracker...</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          /* Empty Filter State */
          <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-10 text-center space-y-3 max-w-md mx-auto">
            <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
            <h2 className="text-base font-bold text-stone-900">No Matching Recipients</h2>
            <p className="text-xs text-stone-500 leading-relaxed">
              No participants match your current search or filter settings.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* ================================================================
                VIEW 1: RESPONSIVE RECIPIENT CARDS (Mobile, Tablet Portrait, & Desktop Cards Mode)
               ================================================================ */}
            <div className={cardsContainerClass}>
              {filteredRecords.map((record, index) => {
                const draft = getEffectiveDraft(record);
                const dirty = isRowDirty(record);
                const saving = Boolean(savingIds[record.recipientId]);
                const savedFlash = Boolean(rowSavedFlash[record.recipientId]);
                const warnings = getPickerWarnings(
                  record.recipientId,
                  draft.pickerId,
                  effectiveAssignments
                );
                const notesValidation = validateTrackerNotes(draft.notes);
                const displayError = rowError[record.recipientId] || (!notesValidation.isValid ? notesValidation.error : '');
                const pickerName = draft.pickerId
                  ? rosterById.get(draft.pickerId)?.name || draft.pickerId
                  : null;
                const isHistoryOpen = expandedHistoryId === record.recipientId;

                return (
                  <article
                    key={record.recipientId}
                    className={`min-w-0 bg-white rounded-2xl border p-3.5 sm:p-4 shadow-xs space-y-3.5 transition-colors flex flex-col justify-between ${
                      dirty ? 'border-amber-400 ring-1 ring-amber-300' : 'border-[#e5ded3]'
                    }`}
                  >
                    <div className="space-y-3.5 min-w-0">
                    {/* Top Row: Recipient + Wishlist Thumbnail + Pricing */}
                    <div className="flex items-start gap-3 min-w-0">
                      <ThumbnailCell
                        imageUrl={record.imageUrl}
                        giftName={record.giftName}
                        onPreview={() => {
                          if (record.imageUrl) {
                            setPreviewImage({
                              url: record.imageUrl,
                              title: record.giftName || 'Wishlist Item',
                              recipientName: record.recipientName,
                            });
                          }
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[11px] font-mono tabular-nums text-stone-400 shrink-0">#{index + 1}</span>
                            <h2 className="font-extrabold text-base text-stone-900 leading-tight break-words">
                              {record.recipientName}
                            </h2>
                          </div>
                          <span className="text-[10px] font-bold bg-stone-100 text-stone-700 px-2 py-0.5 rounded-full border border-stone-200 max-w-full break-words">
                            {record.familyGroupName}
                          </span>
                        </div>

                        {record.hasWishlist ? (
                          <div className="mt-1 space-y-0.5">
                            <p className="text-sm font-bold text-[#0f4c3a] leading-snug break-words">
                              {record.giftName}
                            </p>
                            {record.specifications && (
                              <p className="text-xs text-stone-500 break-words leading-snug">
                                {record.specifications}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs italic text-stone-400 mt-1">
                            No wishlist submitted yet
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Compact Financial Strip — 2x2 on narrow phones, 4-across on sm+ */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#FAF7F2] rounded-xl p-2.5 border border-[#e5ded3] text-[11px] tabular-nums">
                      <div className="min-w-0">
                        <span className="text-stone-500 block">Unit / Qty</span>
                        <strong className="text-stone-900 whitespace-nowrap">
                          {record.unitPrice !== null
                            ? `₱${record.unitPrice.toLocaleString()} × ${record.quantity ?? 1}`
                            : '—'}
                        </strong>
                      </div>
                      <div className="min-w-0">
                        <span className="text-stone-500 block">Total</span>
                        <strong className="text-stone-900 whitespace-nowrap">
                          {record.totalCost !== null ? `₱${record.totalCost.toLocaleString()}` : '—'}
                        </strong>
                      </div>
                      <div className="min-w-0">
                        <span className="text-stone-500 block">Budget</span>
                        <strong className="text-stone-700 whitespace-nowrap">₱{record.budget}</strong>
                      </div>
                      <div className="min-w-0">
                        <span className="text-stone-500 block">Excess</span>
                        <strong
                          className={`whitespace-nowrap ${
                            record.excess && record.excess > 0 ? 'text-amber-800' : 'text-emerald-700'
                          }`}
                        >
                          {record.excess !== null
                            ? record.excess > 0
                              ? `+₱${record.excess.toLocaleString()}`
                              : '₱0'
                            : '—'}
                        </strong>
                      </div>
                    </div>

                    {/* Editable Controls (Touch-Friendly Targets) */}
                    <div className="space-y-2.5">
                      {/* Picked By */}
                      <div>
                        <label
                          htmlFor={`card-picker-${record.recipientId}`}
                          className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1"
                        >
                          Picked By
                        </label>
                        <select
                          id={`card-picker-${record.recipientId}`}
                          value={draft.pickerId ?? ''}
                          onChange={(e) =>
                            updateDraftField(record, 'pickerId', e.target.value || null)
                          }
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm font-semibold text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]"
                        >
                          <option value="">Unassigned</option>
                          {roster.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.groupName})
                            </option>
                          ))}
                        </select>

                        {/* Non-blocking Assignment Warnings */}
                        {warnings.isSelfPick && (
                          <div className="mt-1.5 flex items-start gap-1.5 bg-amber-50 border border-amber-300 text-amber-950 text-[11px] font-medium px-2.5 py-1.5 rounded-lg">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                            <span>
                              Self-pick warning: <strong>{record.recipientName}</strong> is assigned to pick themselves. You can still save if intentional.
                            </span>
                          </div>
                        )}
                        {warnings.duplicateRecipients.length > 0 && (
                          <div className="mt-1.5 flex items-start gap-1.5 bg-amber-50 border border-amber-300 text-amber-950 text-[11px] font-medium px-2.5 py-1.5 rounded-lg">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                            <span>
                              Duplicate picker: <strong>{pickerName}</strong> is also assigned to{' '}
                              <strong>{warnings.duplicateRecipients.join(', ')}</strong>. You can still save if intentional.
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Independent Fulfillment Status & Organizer Outcome */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor={`card-fulfillment-${record.recipientId}`}
                            className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1"
                          >
                            Gift Fulfillment Status
                          </label>
                          <select
                            id={`card-fulfillment-${record.recipientId}`}
                            value={draft.fulfillmentStatus}
                            onChange={(e) =>
                              updateDraftField(
                                record,
                                'fulfillmentStatus',
                                e.target.value as FulfillmentStatusValue
                              )
                            }
                            className={`w-full min-h-[44px] px-3 py-2 rounded-xl border text-sm font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] ${getFulfillmentBadgeClasses(
                              draft.fulfillmentStatus
                            )}`}
                          >
                            {FULFILLMENT_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`card-outcome-${record.recipientId}`}
                            className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1"
                          >
                            Organizer Outcome
                          </label>
                          <select
                            id={`card-outcome-${record.recipientId}`}
                            value={draft.organizerOutcome}
                            onChange={(e) =>
                              updateDraftField(
                                record,
                                'organizerOutcome',
                                e.target.value as OrganizerOutcomeValue
                              )
                            }
                            className={`w-full min-h-[44px] px-3 py-2 rounded-xl border text-sm font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] ${getOutcomeBadgeClasses(
                              draft.organizerOutcome
                            )}`}
                          >
                            {ORGANIZER_OUTCOME_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Optional Notes (min 3 trimmed chars if non-empty) */}
                      <div>
                        <label
                          htmlFor={`card-notes-${record.recipientId}`}
                          className="block text-[11px] font-bold uppercase tracking-wider text-stone-600 mb-1"
                        >
                          Organizer Notes <span className="font-normal text-stone-400">(optional, min 3 chars if entered)</span>
                        </label>
                        <textarea
                          id={`card-notes-${record.recipientId}`}
                          rows={2}
                          value={draft.notes}
                          onChange={(e) => updateDraftField(record, 'notes', e.target.value)}
                          placeholder="e.g. Arriving Dec 27, approved alternative gift, partial fulfillment..."
                          maxLength={1000}
                          className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]"
                        />
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="space-y-1.5 pt-1 border-t border-stone-100">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                        Quick Actions
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {CHRISTMAS_QUICK_ACTIONS.map((action) => (
                          <button
                            key={action.id}
                            type="button"
                            disabled={saving}
                            onClick={() => handleQuickActionClick(record, action)}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-amber-100/70 text-stone-800 border border-[#e5ded3] hover:border-amber-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Validation / Save Error */}
                    {displayError && (
                      <div
                        role="alert"
                        className="flex items-start gap-1.5 bg-rose-50 border border-rose-300 text-rose-900 text-xs p-2.5 rounded-xl"
                      >
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{displayError}</span>
                      </div>
                    )}

                    {/* Optimistic Concurrency Conflict Banner */}
                    {rowConflict[record.recipientId] && (
                      <div
                        role="alert"
                        className="bg-amber-50 border-2 border-amber-400 text-amber-950 text-xs p-3 rounded-xl space-y-2"
                      >
                        <div className="flex items-start gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                          <div className="space-y-1 min-w-0">
                            <strong className="block font-bold">Concurrent Update Detected</strong>
                            <p className="leading-snug">{rowConflict[record.recipientId].message}</p>
                            {rowConflict[record.recipientId].latestSaved && (
                              <p className="text-[11px] text-amber-900 bg-white/80 rounded-lg px-2 py-1 border border-amber-200 break-words">
                                Latest saved:{' '}
                                <strong>
                                  {rowConflict[record.recipientId].latestSaved!.pickerId
                                    ? rosterById.get(
                                        rowConflict[record.recipientId].latestSaved!.pickerId!
                                      )?.name ||
                                      rowConflict[record.recipientId].latestSaved!.pickerId
                                    : 'Unassigned'}
                                </strong>{' '}
                                •{' '}
                                {getFulfillmentStatusLabel(
                                  rowConflict[record.recipientId].latestSaved!.fulfillmentStatus
                                )}{' '}
                                •{' '}
                                {getOrganizerOutcomeLabel(
                                  rowConflict[record.recipientId].latestSaved!.organizerOutcome
                                )}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void applyLatestConflictRecord(record.recipientId)}
                          className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                          <span>Load Latest Record</span>
                        </button>
                      </div>
                    )}

                    {/* Card Footer: Timestamp, History & Save/Discard */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
                      <div className="flex items-center gap-2 text-[11px] text-stone-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {record.updatedAt
                            ? formatPhilippineTimestamp(record.updatedAt)
                            : 'Not yet updated'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleToggleHistory(record.recipientId)}
                          className="inline-flex items-center gap-1 text-stone-600 hover:text-stone-900 font-semibold underline cursor-pointer"
                        >
                          <History className="w-3 h-3" />
                          <span>History</span>
                          {isHistoryOpen ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        {savedFlash && !dirty && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" /> Saved
                          </span>
                        )}
                        {dirty && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => discardDraft(record.recipientId)}
                            className="min-h-[40px] px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                          >
                            Discard
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={saving || !dirty || !notesValidation.isValid}
                          onClick={() => void executeSave(record, draft, 'manual')}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] disabled:bg-stone-300 text-white text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          {saving ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Saving...</span>
                            </>
                          ) : (
                            <>
                              <Save className="w-3.5 h-3.5" />
                              <span>Save</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expandable Change History */}
                    {isHistoryOpen && (
                      <div className="bg-stone-50 rounded-xl border border-stone-200 p-3 space-y-2 text-xs">
                        <div className="font-bold text-stone-700 flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5" />
                          <span>Recent Tracking History</span>
                        </div>
                        {loadingHistoryId === record.recipientId ? (
                          <div className="flex items-center gap-2 text-stone-500">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Loading history...</span>
                          </div>
                        ) : historyError[record.recipientId] ? (
                          <p className="text-rose-700">{historyError[record.recipientId]}</p>
                        ) : (historyCache[record.recipientId] || []).length === 0 ? (
                          <p className="text-stone-500 italic">No saved changes recorded yet.</p>
                        ) : (
                          <ul className="space-y-1.5">
                            {(historyCache[record.recipientId] || []).slice(0, 8).map((entry) => (
                              <li
                                key={entry.id}
                                className="bg-white rounded-lg border border-stone-200 p-2 space-y-0.5 text-[11px] break-words"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-1 text-stone-500">
                                  <span className="font-semibold text-stone-700">
                                    {entry.actionSource.startsWith('quick:')
                                      ? `Quick Action (${entry.actionSource.replace('quick:', '')})`
                                      : 'Manual Save'}
                                  </span>
                                  <span>{formatPhilippineTimestamp(entry.changedAt)}</span>
                                </div>
                                <div className="text-stone-700">
                                  Picker:{' '}
                                  <strong>
                                    {entry.newPickerId
                                      ? rosterById.get(entry.newPickerId)?.name || entry.newPickerId
                                      : 'Unassigned'}
                                  </strong>{' '}
                                  • Fulfillment:{' '}
                                  <strong>{getFulfillmentStatusLabel(entry.newFulfillmentStatus)}</strong>{' '}
                                  • Outcome:{' '}
                                  <strong>{getOrganizerOutcomeLabel(entry.newOrganizerOutcome)}</strong>
                                </div>
                                {entry.newNotes && (
                                  <div className="text-stone-600 italic">&ldquo;{entry.newNotes}&rdquo;</div>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* ================================================================
                VIEW 2: DESKTOP & LANDSCAPE TABLE VIEW (>= 1280px, ZERO horizontal scroll)
               ================================================================ */}
            <div className={tableContainerClass}>
              <div className="bg-white rounded-2xl border border-[#e5ded3] shadow-xs overflow-hidden">
                <table className="w-full table-fixed text-left border-collapse text-xs">
                  <colgroup>
                    <col className="w-[14%]" />
                    <col className="w-[15%]" />
                    <col className="w-[9%]" />
                    <col className="w-[11%]" />
                    <col className="w-[12%]" />
                    <col className="w-[11%]" />
                    <col className="w-[14%]" />
                    <col className="w-[14%]" />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#FAF7F2] text-stone-600 text-[10.5px] font-bold uppercase tracking-wider border-b border-[#e5ded3]">
                      <th scope="col" className="py-3 px-2.5">Recipient &amp; Group</th>
                      <th scope="col" className="py-3 px-2.5">Wishlist Gift &amp; Specs</th>
                      <th scope="col" className="py-3 px-2.5 text-right">Cost / Excess</th>
                      <th scope="col" className="py-3 px-2.5">Picked By</th>
                      <th scope="col" className="py-3 px-2.5">Fulfillment Status</th>
                      <th scope="col" className="py-3 px-2.5">Organizer Outcome</th>
                      <th scope="col" className="py-3 px-2.5">Organizer Notes</th>
                      <th scope="col" className="py-3 px-2.5 text-right">Actions &amp; Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredRecords.map((record, index) => {
                      const draft = getEffectiveDraft(record);
                      const dirty = isRowDirty(record);
                      const saving = Boolean(savingIds[record.recipientId]);
                      const savedFlash = Boolean(rowSavedFlash[record.recipientId]);
                      const warnings = getPickerWarnings(
                        record.recipientId,
                        draft.pickerId,
                        effectiveAssignments
                      );
                      const notesValidation = validateTrackerNotes(draft.notes);
                      const displayError =
                        rowError[record.recipientId] ||
                        (!notesValidation.isValid ? notesValidation.error : '');
                      const pickerName = draft.pickerId
                        ? rosterById.get(draft.pickerId)?.name || draft.pickerId
                        : null;
                      const isHistoryOpen = expandedHistoryId === record.recipientId;

                      return (
                        <React.Fragment key={record.recipientId}>
                          <tr
                            className={`align-top transition-colors ${
                              dirty ? 'bg-amber-50/40' : 'hover:bg-stone-50/60'
                            }`}
                          >
                            {/* 1. Recipient & Family Group */}
                            <td className="py-3 px-2.5 min-w-0">
                              <div className="flex items-start gap-2 min-w-0">
                                <ThumbnailCell
                                  size="sm"
                                  imageUrl={record.imageUrl}
                                  giftName={record.giftName}
                                  onPreview={() => {
                                    if (record.imageUrl) {
                                      setPreviewImage({
                                        url: record.imageUrl,
                                        title: record.giftName || 'Wishlist Item',
                                        recipientName: record.recipientName,
                                      });
                                    }
                                  }}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="font-extrabold text-stone-900 text-xs leading-snug break-words">
                                    <span className="text-[10px] font-mono tabular-nums text-stone-400 mr-1">
                                      #{index + 1}
                                    </span>
                                    {record.recipientName}
                                  </div>
                                  <span className="inline-block mt-1 max-w-full text-[10px] font-bold bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded-md border border-stone-200 leading-tight break-words">
                                    {record.familyGroupName}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* 2. Wishlist Gift & Specs (full wrapping, never clipped) */}
                            <td className="py-3 px-2.5 min-w-0">
                              {record.hasWishlist ? (
                                <div className="space-y-1 min-w-0">
                                  <div className="font-bold text-stone-900 leading-snug break-words">
                                    {record.giftName}
                                  </div>
                                  {record.specifications && (
                                    <p className="text-[11px] text-stone-500 break-words leading-snug">
                                      {record.specifications}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="italic text-stone-400">Not submitted yet</span>
                              )}
                            </td>

                            {/* 3. Unit Price / Qty / Total / Budget / Excess */}
                            <td className="py-3 px-2.5 text-right tabular-nums min-w-0">
                              {record.hasWishlist && record.totalCost !== null ? (
                                <div className="space-y-0.5">
                                  <div className="font-extrabold text-stone-900 whitespace-nowrap">
                                    ₱{record.totalCost.toLocaleString()}
                                  </div>
                                  <div className="text-[10px] text-stone-500 leading-tight">
                                    <span className="whitespace-nowrap">
                                      ₱{record.unitPrice?.toLocaleString()} × {record.quantity ?? 1}
                                    </span>
                                    <span className="block text-stone-400 whitespace-nowrap">
                                      Cap ₱{record.budget}
                                    </span>
                                  </div>
                                  <div>
                                    {record.excess && record.excess > 0 ? (
                                      <span className="inline-block whitespace-nowrap text-[10px] font-bold bg-amber-50 text-amber-900 px-1.5 py-0.5 rounded border border-amber-300">
                                        +₱{record.excess.toLocaleString()}
                                      </span>
                                    ) : (
                                      <span className="whitespace-nowrap text-[10px] font-semibold text-emerald-700">
                                        ₱0 excess
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-stone-400 whitespace-nowrap">Cap ₱{record.budget}</span>
                              )}
                            </td>

                            {/* 4. Picked By Dropdown + Warnings */}
                            <td className="py-3 px-2 min-w-0">
                              <select
                                aria-label={`Picked by for ${record.recipientName}`}
                                value={draft.pickerId ?? ''}
                                onChange={(e) =>
                                  updateDraftField(record, 'pickerId', e.target.value || null)
                                }
                                className="w-full min-w-0 min-h-[36px] px-2 py-1.5 rounded-lg border border-stone-300 bg-white text-[11px] font-semibold text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]"
                              >
                                <option value="">Unassigned</option>
                                {roster.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                              </select>
                              {warnings.isSelfPick && (
                                <p className="mt-1 text-[10px] font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded px-1.5 py-1 break-words leading-tight">
                                  ⚠ Self-pick
                                </p>
                              )}
                              {warnings.duplicateRecipients.length > 0 && (
                                <p className="mt-1 text-[10px] font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded px-1.5 py-1 break-words leading-tight">
                                  ⚠ {pickerName} also picked: {warnings.duplicateRecipients.join(', ')}
                                </p>
                              )}
                            </td>

                            {/* 5. Fulfillment Status */}
                            <td className="py-3 px-2 min-w-0">
                              <select
                                aria-label={`Fulfillment status for ${record.recipientName}`}
                                value={draft.fulfillmentStatus}
                                onChange={(e) =>
                                  updateDraftField(
                                    record,
                                    'fulfillmentStatus',
                                    e.target.value as FulfillmentStatusValue
                                  )
                                }
                                className={`w-full min-w-0 min-h-[36px] px-2 py-1.5 rounded-lg border text-[11px] font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] ${getFulfillmentBadgeClasses(
                                  draft.fulfillmentStatus
                                )}`}
                              >
                                {FULFILLMENT_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </td>

                            {/* 6. Organizer Outcome */}
                            <td className="py-3 px-2 min-w-0">
                              <select
                                aria-label={`Organizer outcome for ${record.recipientName}`}
                                value={draft.organizerOutcome}
                                onChange={(e) =>
                                  updateDraftField(
                                    record,
                                    'organizerOutcome',
                                    e.target.value as OrganizerOutcomeValue
                                  )
                                }
                                className={`w-full min-w-0 min-h-[36px] px-2 py-1.5 rounded-lg border text-[11px] font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a] ${getOutcomeBadgeClasses(
                                  draft.organizerOutcome
                                )}`}
                              >
                                {ORGANIZER_OUTCOME_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </td>

                            {/* 7. Organizer Notes */}
                            <td className="py-3 px-2 min-w-0">
                              <textarea
                                aria-label={`Organizer notes for ${record.recipientName}`}
                                rows={2}
                                value={draft.notes}
                                onChange={(e) => updateDraftField(record, 'notes', e.target.value)}
                                placeholder="Optional notes (min 3 chars)..."
                                maxLength={1000}
                                className="w-full min-w-0 px-2 py-1.5 rounded-lg border border-stone-300 bg-white text-[11px] text-stone-900 leading-snug resize-y focus:outline-hidden focus:ring-2 focus:ring-[#0f4c3a]"
                              />
                              {displayError && (
                                <p role="alert" className="mt-1 text-[10px] font-semibold text-rose-700 break-words leading-tight">
                                  {displayError}
                                </p>
                              )}
                              {rowConflict[record.recipientId] && (
                                <div
                                  role="alert"
                                  className="mt-1.5 bg-amber-50 border border-amber-400 rounded-lg p-2 space-y-1.5 text-[10px] text-amber-950"
                                >
                                  <p className="font-semibold leading-tight break-words">
                                    ⚠ {rowConflict[record.recipientId].message}
                                  </p>
                                  {rowConflict[record.recipientId].latestSaved && (
                                    <p className="text-amber-900 bg-white/80 rounded px-1.5 py-1 border border-amber-200 leading-tight break-words">
                                      Latest:{' '}
                                      <strong>
                                        {rowConflict[record.recipientId].latestSaved!.pickerId
                                          ? rosterById.get(
                                              rowConflict[record.recipientId].latestSaved!.pickerId!
                                            )?.name ||
                                            rowConflict[record.recipientId].latestSaved!.pickerId
                                          : 'Unassigned'}
                                      </strong>{' '}
                                      •{' '}
                                      {getFulfillmentStatusLabel(
                                        rowConflict[record.recipientId].latestSaved!.fulfillmentStatus
                                      )}{' '}
                                      •{' '}
                                      {getOrganizerOutcomeLabel(
                                        rowConflict[record.recipientId].latestSaved!.organizerOutcome
                                      )}
                                    </p>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => void applyLatestConflictRecord(record.recipientId)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-700 hover:bg-amber-800 text-white text-[10px] font-bold cursor-pointer transition-colors"
                                  >
                                    <RefreshCw className="w-3 h-3 shrink-0" />
                                    <span>Load Latest Record</span>
                                  </button>
                                </div>
                              )}
                            </td>

                            {/* 8. Save / Quick Actions / Last Updated */}
                            <td className="py-3 px-2.5 text-right min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-end gap-1">
                                {savedFlash && !dirty && (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Saved
                                  </span>
                                )}
                                {dirty && (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => discardDraft(record.recipientId)}
                                    className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-semibold cursor-pointer"
                                  >
                                    Discard
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={saving || !dirty || !notesValidation.isValid}
                                  onClick={() => void executeSave(record, draft, 'manual')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0f4c3a] hover:bg-[#0a3528] disabled:bg-stone-300 text-white text-[11px] font-bold cursor-pointer disabled:cursor-not-allowed"
                                >
                                  {saving ? (
                                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                                  ) : (
                                    <Save className="w-3 h-3 shrink-0" />
                                  )}
                                  <span>Save</span>
                                </button>
                              </div>

                              {/* Compact Quick Action Chips */}
                              <div className="flex flex-wrap justify-end gap-1">
                                {CHRISTMAS_QUICK_ACTIONS.map((action) => (
                                  <button
                                    key={action.id}
                                    type="button"
                                    disabled={saving}
                                    onClick={() => handleQuickActionClick(record, action)}
                                    title={action.description}
                                    className="px-1.5 py-1 rounded bg-[#FAF7F2] hover:bg-amber-100 text-stone-700 border border-[#e5ded3] text-[10px] font-semibold cursor-pointer disabled:opacity-50 leading-none"
                                  >
                                    {action.shortLabel}
                                  </button>
                                ))}
                              </div>

                              <div className="space-y-0.5 text-[10px] text-stone-400">
                                <div className="leading-tight break-words">
                                  {record.updatedAt
                                    ? formatPhilippineTimestamp(record.updatedAt)
                                    : 'Not yet updated'}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleHistory(record.recipientId)}
                                  className="text-stone-600 hover:text-stone-900 font-semibold underline cursor-pointer"
                                >
                                  {isHistoryOpen ? 'Hide History' : 'History'}
                                </button>
                              </div>
                            </td>
                          </tr>

                          {/* Expandable History Row in Table View */}
                          {isHistoryOpen && (
                            <tr className="bg-stone-50">
                              <td colSpan={8} className="px-4 py-3">
                                <div className="space-y-2">
                                  <div className="text-[11px] font-bold text-stone-700 flex items-center gap-1.5">
                                    <History className="w-3.5 h-3.5" />
                                    <span>Change History for {record.recipientName}</span>
                                  </div>
                                  {loadingHistoryId === record.recipientId ? (
                                    <div className="flex items-center gap-2 text-stone-500 text-xs">
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      <span>Loading history...</span>
                                    </div>
                                  ) : historyError[record.recipientId] ? (
                                    <p className="text-rose-700 text-xs">
                                      {historyError[record.recipientId]}
                                    </p>
                                  ) : (historyCache[record.recipientId] || []).length === 0 ? (
                                    <p className="text-stone-500 text-xs italic">
                                      No saved changes recorded yet.
                                    </p>
                                  ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                      {(historyCache[record.recipientId] || [])
                                        .slice(0, 6)
                                        .map((entry) => (
                                          <div
                                            key={entry.id}
                                            className="bg-white rounded-lg border border-stone-200 p-2 text-[11px] space-y-0.5 break-words"
                                          >
                                            <div className="flex flex-wrap items-center justify-between gap-1 text-stone-500">
                                              <span className="font-semibold text-stone-700">
                                                {entry.actionSource.startsWith('quick:')
                                                  ? `Quick Action (${entry.actionSource.replace('quick:', '')})`
                                                  : 'Manual Save'}
                                              </span>
                                              <span>{formatPhilippineTimestamp(entry.changedAt)}</span>
                                            </div>
                                            <div className="text-stone-700">
                                              Picker:{' '}
                                              <strong>
                                                {entry.newPickerId
                                                  ? rosterById.get(entry.newPickerId)?.name ||
                                                    entry.newPickerId
                                                  : 'Unassigned'}
                                              </strong>{' '}
                                              • Fulfillment:{' '}
                                              <strong>
                                                {getFulfillmentStatusLabel(
                                                  entry.newFulfillmentStatus
                                                )}
                                              </strong>{' '}
                                              • Outcome:{' '}
                                              <strong>
                                                {getOrganizerOutcomeLabel(
                                                  entry.newOrganizerOutcome
                                                )}
                                              </strong>
                                            </div>
                                            {entry.newNotes && (
                                              <div className="text-stone-600 italic">
                                                &ldquo;{entry.newNotes}&rdquo;
                                              </div>
                                            )}
                                          </div>
                                        ))}
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        <BackToTopButton variant="section" />
      </main>

      {/* Unsaved Changes Confirmation Dialog (Refresh, Lock, Leave, Export) */}
      {pendingUnsavedConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-confirm-title"
          className="fixed inset-0 z-60 bg-stone-950/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <h2 id="unsaved-confirm-title">
                  {pendingUnsavedConfirm.kind === 'export'
                    ? 'Unsaved Changes Not Included in Export'
                    : 'You Have Unsaved Changes'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPendingUnsavedConfirm(null)}
                aria-label="Cancel action"
                className="p-1 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-stone-700 space-y-2.5 leading-relaxed">
              {pendingUnsavedConfirm.kind === 'export' ? (
                <p>
                  You currently have <strong>{unsavedCount}</strong> recipient{' '}
                  {unsavedCount === 1 ? 'record' : 'records'} with unsaved edits.{' '}
                  <strong>
                    {(pendingUnsavedConfirm.exportFormat || 'xlsx').toUpperCase()} exports include saved database records only
                  </strong>
                  —unsaved edits will not appear in the downloaded file.
                </p>
              ) : pendingUnsavedConfirm.kind === 'refresh' ? (
                <p>
                  You have <strong>{unsavedCount}</strong> recipient{' '}
                  {unsavedCount === 1 ? 'record' : 'records'} with unsaved edits. Refreshing now will reload from Supabase and <strong>discard all unsaved changes</strong>.
                </p>
              ) : pendingUnsavedConfirm.kind === 'lock' ? (
                <p>
                  You have <strong>{unsavedCount}</strong> recipient{' '}
                  {unsavedCount === 1 ? 'record' : 'records'} with unsaved edits. Locking the tracker will end your session and <strong>discard all unsaved changes</strong>.
                </p>
              ) : (
                <p>
                  You have <strong>{unsavedCount}</strong> recipient{' '}
                  {unsavedCount === 1 ? 'record' : 'records'} with unsaved edits. Leaving this page will <strong>discard all unsaved changes</strong>.
                </p>
              )}

              {dirtyRecords.length > 0 && (
                <div className="bg-[#FAF7F2] rounded-xl border border-[#e5ded3] p-2.5 text-[11px] text-stone-700">
                  <span className="font-bold text-stone-500 uppercase tracking-wider text-[10px] block mb-0.5">
                    Unsaved Recipients
                  </span>
                  <span>
                    {dirtyRecords
                      .slice(0, 6)
                      .map((r) => r.recipientName)
                      .join(', ')}
                    {dirtyRecords.length > 6 ? ` + ${dirtyRecords.length - 6} more` : ''}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingUnsavedConfirm(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-50 cursor-pointer"
              >
                {pendingUnsavedConfirm.kind === 'export'
                  ? 'Cancel & Save First'
                  : 'Cancel & Keep Editing'}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmUnsavedAction()}
                className={`min-h-[42px] px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer ${
                  pendingUnsavedConfirm.kind === 'export'
                    ? 'bg-[#0f4c3a] hover:bg-[#0a3528]'
                    : 'bg-rose-700 hover:bg-rose-800'
                }`}
              >
                {pendingUnsavedConfirm.kind === 'export'
                  ? 'Export Saved Records Only'
                  : pendingUnsavedConfirm.kind === 'refresh'
                  ? 'Discard & Refresh'
                  : pendingUnsavedConfirm.kind === 'lock'
                  ? 'Discard & Lock'
                  : 'Discard & Go to Main Page'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session Expired In-Place Reauthentication Modal (Preserves ALL Unsaved Drafts) */}
      {sessionExpiredModal.open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-expired-reauth-title"
          className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-stone-900 text-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-700 space-y-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 bg-amber-500/20 text-amber-300 text-[11px] font-bold px-2.5 py-1 rounded-full border border-amber-500/30">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Session Expired — Drafts Preserved</span>
              </div>
              <h2 id="session-expired-reauth-title" className="text-xl font-black tracking-tight text-white">
                Re-enter Organizer Passphrase
              </h2>
              <p className="text-stone-300 text-xs leading-relaxed">
                {sessionExpiredModal.message}
              </p>
            </div>

            {unsavedCount > 0 && (
              <div className="bg-amber-950/60 border border-amber-700/70 rounded-xl p-3 text-xs text-amber-100">
                <strong>{unsavedCount}</strong> unsaved recipient{' '}
                {unsavedCount === 1 ? 'edit is' : 'edits are'} safely preserved in this tab. After unlocking, review and tap <strong>Save</strong> manually to commit.
              </div>
            )}

            <form onSubmit={handleReauthenticate} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="reauth-organizer-passphrase"
                  className="block text-xs font-bold uppercase tracking-wider text-stone-300"
                >
                  Organizer Passphrase
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="reauth-organizer-passphrase"
                    type="password"
                    value={reauthPassphrase}
                    onChange={(e) => setReauthPassphrase(e.target.value)}
                    placeholder="Enter organizer passphrase..."
                    disabled={isReauthenticating}
                    autoComplete="current-password"
                    className="w-full pl-9 pr-4 py-3 bg-stone-800 border border-stone-700 rounded-xl text-white text-sm placeholder-stone-500 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {reauthError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 bg-rose-950/70 border border-rose-800 text-rose-200 text-xs p-3 rounded-xl"
                >
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{reauthError}</span>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <button
                  type="submit"
                  disabled={isReauthenticating}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 bg-[#0f4c3a] hover:bg-[#0a3528] disabled:bg-stone-800 text-white font-bold py-2.5 px-4 rounded-xl text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {isReauthenticating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                      <span>Verifying Passphrase...</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="w-4 h-4 text-amber-400" />
                      <span>Restore Session &amp; Keep Drafts</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isReauthenticating}
                  onClick={requestLock}
                  className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-stone-800 hover:bg-rose-950 text-stone-300 hover:text-rose-200 text-xs font-semibold border border-stone-700 transition-colors cursor-pointer"
                >
                  Lock Tracker Instead
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Action Overwrite Confirmation Dialog */}
      {pendingQuickConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-action-confirm-title"
          className="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <h2 id="quick-action-confirm-title">Confirm Quick Action Change</h2>
              </div>
              <button
                type="button"
                onClick={() => setPendingQuickConfirm(null)}
                aria-label="Cancel quick action"
                className="p-1 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-stone-700 space-y-2">
              <p>
                Apply <strong>{pendingQuickConfirm.action.label}</strong> to{' '}
                <strong>{pendingQuickConfirm.record.recipientName}</strong>? This will replace existing non-default status values:
              </p>
              <div className="bg-[#FAF7F2] rounded-xl border border-[#e5ded3] p-3 space-y-1">
                <div>
                  Fulfillment:{' '}
                  <strong>
                    {getFulfillmentStatusLabel(pendingQuickConfirm.record.fulfillmentStatus)}
                  </strong>{' '}
                  &rarr;{' '}
                  <strong className="text-[#0f4c3a]">
                    {getFulfillmentStatusLabel(pendingQuickConfirm.draft.fulfillmentStatus)}
                  </strong>
                </div>
                <div>
                  Outcome:{' '}
                  <strong>
                    {getOrganizerOutcomeLabel(pendingQuickConfirm.record.organizerOutcome)}
                  </strong>{' '}
                  &rarr;{' '}
                  <strong className="text-[#0f4c3a]">
                    {getOrganizerOutcomeLabel(pendingQuickConfirm.draft.organizerOutcome)}
                  </strong>
                </div>
              </div>
              <p className="text-[11px] text-stone-500">
                You can still edit either dropdown manually afterward.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingQuickConfirm(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmQuickAction()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold cursor-pointer"
              >
                Confirm &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Wishlist Image Preview Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="bg-stone-900 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-stone-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-stone-800 text-white">
              <span className="text-xs font-semibold truncate pr-3">
                {previewImage.title} — {previewImage.recipientName}
              </span>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label="Close image preview"
                className="p-1 rounded-full text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 bg-stone-950 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-[75vh] max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
