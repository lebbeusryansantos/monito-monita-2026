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
} from 'lucide-react';
import { Participant } from '../types';
import {
  SUBMISSION_DEADLINE_ISO,
  SUBMISSION_DEADLINE_SHORT_DATE,
  formatPhilippineTimestamp,
} from '../lib/constants/deadline';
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

export const OrganizerDashboard: React.FC<OrganizerDashboardProps> = ({
  participants,
  onApproveWishlist,
  onRejectWishlist,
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
  const [rejectingParticipantId, setRejectingParticipantId] = useState<string | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [groupFilter, setGroupFilter] = useState<string>('all');

  // Live confidential records from server-side query
  const [auditRecords, setAuditRecords] = useState<OrganizerAuditRecord[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);
  const [isMockFallback, setIsMockFallback] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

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
            isLate: p.activeWishlist.isLate,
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
    setActionNotice(null);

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

  // Handle Note Save (Friendly guidance)
  const handleConfirmSaveNote = async (participantId: string) => {
    const noteText = rejectionReasonInput.trim() || 'Please check specifications, pricing, or product link.';
    const previousNote = auditRecords.find((r) => r.participantId === participantId)?.wishlist?.organizerNote;
    setActionNotice(null);

    // Optimistic UI update
    setAuditRecords((prev) =>
      prev.map((r) =>
        r.participantId === participantId && r.wishlist
          ? { ...r, wishlist: { ...r.wishlist, organizerNote: noteText } }
          : r
      )
    );

    // Call parent handler for memory state
    onRejectWishlist(participantId, noteText);
    setRejectingParticipantId(null);
    setRejectionReasonInput('');

    // Persist via protected Server Action if not in mock fallback
    if (!isMockFallback) {
      try {
        const res = await saveOrganizerNoteAction({
          participantId,
          note: noteText,
        });

        if (!res.success && res.code !== 'UNCONFIGURED') {
          // Roll back optimistic state on persistence failure
          setAuditRecords((prev) =>
            prev.map((r) =>
              r.participantId === participantId && r.wishlist
                ? { ...r, wishlist: { ...r.wishlist, organizerNote: previousNote } }
                : r
            )
          );
          if (previousNote) {
            onRejectWishlist(participantId, previousNote);
          } else {
            onApproveWishlist(participantId);
          }

          if (res.code === 'UNAUTHORIZED') {
            setIsAuthenticated(false);
            setAuthError('Session expired. Please unlock again to save changes.');
          } else {
            setActionNotice(`Could not save organizer note: ${res.message}`);
          }
        }
      } catch {
        setAuditRecords((prev) =>
          prev.map((r) =>
            r.participantId === participantId && r.wishlist
              ? { ...r, wishlist: { ...r.wishlist, organizerNote: previousNote } }
              : r
          )
        );
        if (previousNote) {
          onRejectWishlist(participantId, previousNote);
        } else {
          onApproveWishlist(participantId);
        }
        setActionNotice('Could not save organizer note due to a network or server error. Changes were reverted.');
      }
    }
  };

  // Handle Clear Note
  const handleClearNote = async (participantId: string) => {
    const previousNote = auditRecords.find((r) => r.participantId === participantId)?.wishlist?.organizerNote;
    setActionNotice(null);

    // Optimistic UI update
    setAuditRecords((prev) =>
      prev.map((r) =>
        r.participantId === participantId && r.wishlist
          ? { ...r, wishlist: { ...r.wishlist, organizerNote: undefined } }
          : r
      )
    );

    // Call parent handler
    onApproveWishlist(participantId);

    // Persist via protected Server Action if not in mock fallback
    if (!isMockFallback) {
      try {
        const res = await saveOrganizerNoteAction({
          participantId,
          note: null,
        });

        if (!res.success && res.code !== 'UNCONFIGURED') {
          // Roll back optimistic state on persistence failure
          setAuditRecords((prev) =>
            prev.map((r) =>
              r.participantId === participantId && r.wishlist
                ? { ...r, wishlist: { ...r.wishlist, organizerNote: previousNote } }
                : r
            )
          );
          if (previousNote) {
            onRejectWishlist(participantId, previousNote);
          }

          if (res.code === 'UNAUTHORIZED') {
            setIsAuthenticated(false);
            setAuthError('Session expired. Please unlock again to save changes.');
          } else {
            setActionNotice(`Could not clear organizer note: ${res.message}`);
          }
        }
      } catch {
        setAuditRecords((prev) =>
          prev.map((r) =>
            r.participantId === participantId && r.wishlist
              ? { ...r, wishlist: { ...r.wishlist, organizerNote: previousNote } }
              : r
          )
        );
        if (previousNote) {
          onRejectWishlist(participantId, previousNote);
        }
        setActionNotice('Could not clear organizer note due to a network or server error. Changes were reverted.');
      }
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
        setActionNotice(`(Local Preview) Wishlist for ${pendingDeleteTarget.participantName} was deleted.`);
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
          setActionNotice(`(Local Preview) Wishlist for ${pendingDeleteTarget.participantName} was deleted.`);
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
      setActionNotice(res.message);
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
    setActionNotice(null);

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
            setActionNotice(`Could not update fulfillment status: ${res.message}`);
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
        setActionNotice('Could not update fulfillment status due to a network or server error. Changes were reverted.');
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

  const filteredRosterRecords = displayRecords.filter((p) => {
    const matchesGroup = groupFilter === 'all' || p.groupId === groupFilter;
    const query = searchFilter.trim().toLowerCase();
    const matchesSearch =
      !query ||
      p.name.toLowerCase().includes(query) ||
      p.groupName.toLowerCase().includes(query);
    return matchesGroup && matchesSearch;
  });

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

        {/* Action Notice Alert (e.g. note saving feedback/warnings) */}
        {actionNotice && (
          <div className="bg-amber-900/60 border border-amber-600/80 rounded-xl p-3 text-xs text-amber-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{actionNotice}</span>
            </div>
            <button
              onClick={() => setActionNotice(null)}
              className="text-amber-300 hover:text-white font-bold ml-2 cursor-pointer"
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
          <div className="p-3.5 sm:p-4 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm sm:text-base font-bold text-stone-900">
              Master Participant Roster (
              {filteredRosterRecords.length === displayRecords.length
                ? `${displayRecords.length} Total`
                : `${filteredRosterRecords.length} of ${displayRecords.length}`}
              )
            </h2>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                aria-label="Filter roster by family group"
                className="px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs bg-white text-stone-700 font-medium cursor-pointer"
              >
                <option value="all">All Family Groups</option>
                {rosterGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Filter roster..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Mobile Roster Cards View (< md) - Zero buttons off-screen */}
          <div className="md:hidden divide-y divide-stone-100">
            {filteredRosterRecords.map((p, idx) => {
                const item = p.wishlist;
                return (
                  <div key={p.participantId} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono text-stone-400">#{idx + 1}</span>
                          <span className="font-bold text-stone-900 text-sm">{p.name}</span>
                        </div>
                        <span className="text-xs text-stone-500">{p.groupName}</span>
                      </div>
                      <div className="text-right">
                        {item ? (
                          <div className="space-y-1 flex flex-col items-end">
                            <div className="flex items-center gap-1">
                              <span className="text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-emerald-200">
                                Live
                              </span>
                              {item.isLate ? (
                                <span className="text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-amber-200/80 inline-flex items-center gap-0.5">
                                  <Clock className="w-2.5 h-2.5 text-amber-700" /> Late
                                </span>
                              ) : (
                                <span className="text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold text-[10px] border border-emerald-300 inline-flex items-center gap-0.5">
                                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-700" /> On Time
                                </span>
                              )}
                            </div>
                            {item.submittedAt && (
                              <span className="text-[9px] text-stone-400 block">
                                {formatPhilippineTimestamp(item.submittedAt)}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="text-stone-400 bg-stone-100 px-2 py-0.5 rounded-full font-medium text-[10px]">
                              Awaiting Entry
                            </span>
                            {new Date() > new Date(SUBMISSION_DEADLINE_ISO) && (
                              <span className="text-rose-900 bg-rose-100 px-2 py-0.5 rounded-full font-bold text-[9px] border border-rose-300 block mt-0.5">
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
                          <span className="font-semibold text-stone-900 block mt-0.5">
                            {item.giftName}
                          </span>
                        ) : (
                          <span className="text-stone-400 italic">No entry yet</span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-stone-200">
                        <div>
                          <span className="text-[10px] text-stone-400 block">Cost:</span>
                          <span className="font-bold text-stone-900">
                            {item ? `₱${item.totalCost.toLocaleString()}` : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-stone-400 block">Excess:</span>
                          {item && item.excess > 0 ? (
                            <span className="font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                              +₱{item.excess}
                            </span>
                          ) : item ? (
                            <span className="text-emerald-700 font-medium">₱0</span>
                          ) : (
                            '—'
                          )}
                        </div>
                      </div>

                      {item?.imageUrl && (
                        <div className="pt-1 border-t border-stone-200 flex items-center justify-between">
                          <span className="text-[10px] text-stone-400">Attached Photo:</span>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImageModal({
                                imageUrl: item.imageUrl!,
                                giftName: item.giftName,
                                participantName: p.name,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded border border-amber-300 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3 text-amber-700" />
                            <span>View Photo</span>
                          </button>
                        </div>
                      )}

                      {item?.editorAcknowledgment && (
                        <div className="pt-1 border-t border-stone-200">
                          <span className="text-[10px] text-stone-400 block mb-0.5">Edit Acknowledgment:</span>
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

                    {/* Organizer Note & Force Delete Actions */}
                    <div className="pt-1 flex flex-col gap-2">
                      {item ? (
                        <>
                          {item.organizerNote ? (
                            <div className="bg-amber-50 p-2.5 rounded-lg border border-amber-200 space-y-1.5">
                              <span className="text-amber-900 block text-xs font-medium">
                                <strong>Note:</strong> {item.organizerNote}
                              </span>
                              <button
                                onClick={() => handleClearNote(p.participantId)}
                                className="text-xs text-rose-700 hover:text-rose-900 font-semibold underline cursor-pointer"
                              >
                                Clear note
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setRejectingParticipantId(p.participantId);
                                setRejectionReasonInput('');
                              }}
                              className="w-full py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-semibold cursor-pointer text-center"
                            >
                              + Add Organizer Note...
                            </button>
                          )}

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
                        </>
                      ) : null}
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
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Family Group</th>
                  <th className="py-3 px-4">Desired Gift Item</th>
                  <th className="py-3 px-4">Picture</th>
                  <th className="py-3 px-4">Cost</th>
                  <th className="py-3 px-4">Excess</th>
                  <th className="py-3 px-4">Submission Status & Timing</th>
                  <th className="py-3 px-4">Organizer Note / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredRosterRecords.map((p, idx) => {
                    const item = p.wishlist;
                    return (
                      <tr key={p.participantId} className="hover:bg-stone-50 transition-colors">
                        <td className="py-3 px-4 font-mono text-stone-400">{idx + 1}</td>
                        <td className="py-3 px-4 font-bold text-stone-900">{p.name}</td>
                        <td className="py-3 px-4 text-stone-600">{p.groupName}</td>
                        <td className="py-3 px-4">
                          {item ? (
                            <span className="font-medium text-stone-800 line-clamp-1">
                              {item.giftName}
                            </span>
                          ) : (
                            <span className="text-stone-400 italic">No entry yet</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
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
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-semibold cursor-pointer transition shadow-2xs"
                              title={`View photo for ${p.name}`}
                            >
                              <Eye className="w-3.5 h-3.5 text-amber-700" />
                              <span>View</span>
                            </button>
                          ) : (
                            <span className="text-stone-300 text-xs">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold text-stone-900">
                          {item ? `₱${item.totalCost.toLocaleString()}` : '—'}
                        </td>
                        <td className="py-3 px-4">
                          {item && item.excess > 0 ? (
                            <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                              +₱{item.excess}
                            </span>
                          ) : item ? (
                            <span className="text-emerald-700 font-medium">₱0</span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {item ? (
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-emerald-200">
                                  Live in Catalog
                                </span>
                                {item.isLate ? (
                                  <span className="text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-amber-200/80 inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-amber-700" />
                                    <span>Late</span>
                                  </span>
                                ) : (
                                  <span className="text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold text-[10px] border border-emerald-300 inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                                    <span>On Time</span>
                                  </span>
                                )}
                              </div>
                              {item.submittedAt && (
                                <span className="text-[10px] text-stone-500 block">
                                  Submitted: {formatPhilippineTimestamp(item.submittedAt)}
                                </span>
                              )}
                              {item.editorAcknowledgment && (
                                <div
                                  className="text-[10px] font-medium px-2 py-0.5 rounded border leading-tight mt-1"
                                  style={{
                                    backgroundColor: item.editorAcknowledgment === 'self' ? '#ecfdf5' : '#fffbeb',
                                    borderColor: item.editorAcknowledgment === 'self' ? '#a7f3d0' : '#fde68a',
                                    color: item.editorAcknowledgment === 'self' ? '#065f46' : '#92400e',
                                  }}
                                  title="Acknowledgment recorded before editing. Not verified identity."
                                >
                                  <span>
                                    {item.editorAcknowledgment === 'self'
                                      ? '✓ Self-acknowledged by participant'
                                      : '✓ Acknowledged on behalf'}
                                  </span>
                                  {item.editorAcknowledgedAt && (
                                    <span className="block text-[9px] opacity-75">
                                      {formatPhilippineTimestamp(item.editorAcknowledgedAt)}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div>
                              <span className="text-stone-400 bg-stone-100 px-2 py-0.5 rounded-full font-medium text-[10px]">
                                Awaiting Entry
                              </span>
                              {new Date() > new Date(SUBMISSION_DEADLINE_ISO) && (
                                <span className="text-rose-900 bg-rose-100 px-2 py-0.5 rounded-full font-bold text-[10px] border border-rose-300 block mt-1 w-fit">
                                  Overdue
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {item ? (
                            <div className="space-y-1.5">
                              {item.organizerNote ? (
                                <div className="space-y-1">
                                  <span
                                    className="text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 block text-[10px] max-w-xs truncate"
                                    title={item.organizerNote}
                                  >
                                    Note: {item.organizerNote}
                                  </span>
                                  <button
                                    onClick={() => handleClearNote(p.participantId)}
                                    className="text-[10px] text-stone-500 hover:text-stone-800 underline cursor-pointer"
                                  >
                                    Clear note
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => {
                                    setRejectingParticipantId(p.participantId);
                                    setRejectionReasonInput('');
                                  }}
                                  className="text-[11px] text-stone-500 hover:text-amber-700 font-medium hover:underline cursor-pointer block"
                                >
                                  + Add Note...
                                </button>
                              )}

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
                                className="inline-flex items-center gap-1 text-[11px] text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded border border-rose-200 transition-colors font-semibold cursor-pointer"
                                title={`Force delete ${p.name}'s wishlist`}
                              >
                                <Trash2 className="w-3 h-3 text-rose-600" />
                                <span>Force Delete</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-stone-300 text-[10px]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          {/* Note Input Box */}
          {rejectingParticipantId && (
            <div className="p-4 bg-amber-50 border-t border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex-1 space-y-1">
                <strong className="text-amber-950 font-bold block">
                  Add Friendly Organizer Note for{' '}
                  {displayRecords.find((p) => p.participantId === rejectingParticipantId)?.name}:
                </strong>
                <input
                  type="text"
                  value={rejectionReasonInput}
                  onChange={(e) => setRejectionReasonInput(e.target.value)}
                  placeholder="e.g. Please check color/size specifications or update store link."
                  className="w-full px-3 py-1.5 rounded-lg border border-amber-300 text-stone-900 bg-white text-xs"
                />
              </div>
              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  onClick={() => {
                    setRejectingParticipantId(null);
                    setRejectionReasonInput('');
                  }}
                  className="px-3 py-1.5 bg-stone-200 text-stone-700 rounded-lg font-semibold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleConfirmSaveNote(rejectingParticipantId)}
                  className="px-3 py-1.5 bg-[#0f4c3a] hover:bg-[#0a3528] text-white rounded-lg font-bold text-xs cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            </div>
          )}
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

      {/* Back to Top Navigation */}
      <BackToTopButton variant="section" />
    </div>
  );
};
