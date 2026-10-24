'use client';

import React, { useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  Eye,
  AlertCircle,
  Calendar,
  Gift,
  Search,
  ExternalLink,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Participant, WishlistItem } from '../types';

interface OrganizerDashboardProps {
  participants: Participant[];
  onApproveWishlist: (participantId: string) => void;
  onRejectWishlist: (participantId: string, reason: string) => void;
  onToggleFulfillment: (participantId: string, status: boolean) => void;
  onUpdatePickedBy: (participantId: string, donorName: string) => void;
}

export const OrganizerDashboard: React.FC<OrganizerDashboardProps> = ({
  participants,
  onApproveWishlist,
  onRejectWishlist,
  onToggleFulfillment,
  onUpdatePickedBy,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'roster' | 'fulfillment' | 'settings'>('roster');
  const [rejectingParticipantId, setRejectingParticipantId] = useState<string | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState<string>('');

  // Segregate participants by status
  const submittedParticipants = participants.filter((p) => !!p.activeWishlist);
  const noSubmissionParticipants = participants.filter((p) => !p.activeWishlist);

  // Total excess calculated across all submitted wishlists
  const totalApprovedExcess = submittedParticipants.reduce(
    (sum, p) => sum + (p.activeWishlist?.excess ?? 0),
    0
  );

  const handleConfirmReject = (participantId: string) => {
    onRejectWishlist(
      participantId,
      rejectionReasonInput.trim() || 'Please check specifications, pricing, or product link.'
    );
    setRejectingParticipantId(null);
    setRejectionReasonInput('');
  };

  return (
    <div className="space-y-6">
      {/* Organizer Header */}
      <div className="bg-stone-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-stone-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 bg-amber-500/20 text-amber-300 text-xs font-bold px-3 py-1 rounded-full border border-amber-500/30">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>Head Organizer & Secretary Privilege</span>
            </div>
            <h1 className="text-3xl font-black tracking-tight font-sans">
              Organizer Control Center
            </h1>
            <p className="text-stone-400 text-xs sm:text-sm">
              Review submissions, monitor ₱500 fiscal policies, and conduct confidential Revelation Day compliance audits.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-stone-800/80 px-4 py-2.5 rounded-xl border border-stone-700 text-xs">
            <Calendar className="w-4 h-4 text-amber-400" />
            <div>
              <span className="text-stone-400 text-[10px] block uppercase font-bold">Planned Freeze</span>
              <span className="font-bold text-stone-200">Dec 24, 2026 • 11:59 PM</span>
            </div>
          </div>
        </div>

        {/* High Level Metrics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="bg-stone-800/60 p-3.5 rounded-2xl border border-stone-700/60">
            <span className="text-[11px] text-stone-400 uppercase font-bold block">
              Total Roster
            </span>
            <div className="text-2xl font-black text-white mt-1">
              {participants.length}
            </div>
            <span className="text-[10px] text-stone-500">11 family groups</span>
          </div>

          <div className="bg-stone-800/60 p-3.5 rounded-2xl border border-stone-700/60">
            <span className="text-[11px] text-emerald-400 uppercase font-bold block">
              Wishlists Shared
            </span>
            <div className="text-2xl font-black text-emerald-300 mt-1">
              {submittedParticipants.length}
            </div>
            <span className="text-[10px] text-emerald-200/60">Live in family catalog</span>
          </div>

          <div className="bg-stone-800/60 p-3.5 rounded-2xl border border-stone-700/60">
            <span className="text-[11px] text-amber-400 uppercase font-bold block">
              Awaiting Entry
            </span>
            <div className="text-2xl font-black text-amber-300 mt-1">
              {noSubmissionParticipants.length}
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

      {/* Sub Tabs Navigation */}
      <div className="flex border-b border-stone-300 gap-2 overflow-x-auto pb-1 text-sm font-semibold">
        <button
          onClick={() => setActiveSubTab('roster')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl transition-colors ${
            activeSubTab === 'roster'
              ? 'bg-white text-stone-900 border-t-2 border-[#0f4c3a] shadow-2xs'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Gift className="w-4 h-4 text-emerald-700" />
          <span>Wishlist Roster & Monitor</span>
          <span className="text-xs text-stone-400 font-normal">({participants.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('fulfillment')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl transition-colors ${
            activeSubTab === 'fulfillment'
              ? 'bg-white text-stone-900 border-t-2 border-amber-600 shadow-2xs'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Lock className="w-4 h-4 text-amber-500" />
          <span>Confidential Fulfillment</span>
          <span className="bg-amber-100 text-amber-900 text-[10px] font-bold px-1.5 py-0.5 rounded-sm">
            Secret
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('settings')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl transition-colors ${
            activeSubTab === 'settings'
              ? 'bg-white text-stone-900 border-t-2 border-stone-800 shadow-2xs'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Calendar className="w-4 h-4 text-stone-600" />
          <span>2026 Rules & Config</span>
        </button>
      </div>

      {/* --- SUB TAB 2: FULL PARTICIPANT ROSTER --- */}
      {activeSubTab === 'roster' && (
        <div className="bg-white rounded-2xl shadow-xs border border-[#e5ded3] overflow-hidden">
          <div className="p-4 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-stone-900">
              Master Participant Roster ({participants.length} Total)
            </h2>
            <div className="relative w-full sm:w-64">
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

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F2] text-stone-600 font-bold uppercase tracking-wider border-b border-stone-200">
                <tr>
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Family Group</th>
                  <th className="py-3 px-4">Desired Gift Item</th>
                  <th className="py-3 px-4">Cost</th>
                  <th className="py-3 px-4">Excess</th>
                  <th className="py-3 px-4">Catalog Status</th>
                  <th className="py-3 px-4">Organizer Note / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {participants
                  .filter(
                    (p) =>
                      !searchFilter ||
                      p.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
                      p.groupName.toLowerCase().includes(searchFilter.toLowerCase())
                  )
                  .map((p, idx) => {
                    const item = p.activeWishlist;
                    return (
                      <tr key={p.id} className="hover:bg-stone-50 transition-colors">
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
                            <span className="text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-emerald-200">
                              Live in Catalog
                            </span>
                          ) : (
                            <span className="text-stone-400 bg-stone-100 px-2 py-0.5 rounded-full font-medium text-[10px]">
                              Awaiting Entry
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {item ? (
                            item.rejectionReason ? (
                              <div className="space-y-1">
                                <span className="text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 block text-[10px] max-w-xs truncate" title={item.rejectionReason}>
                                  Note: {item.rejectionReason}
                                </span>
                                <button
                                  onClick={() => onApproveWishlist(p.id)}
                                  className="text-[10px] text-stone-500 hover:text-stone-800 underline cursor-pointer"
                                >
                                  Clear note
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => {
                                  setRejectingParticipantId(p.id);
                                  setRejectionReasonInput('');
                                }}
                                className="text-[11px] text-stone-500 hover:text-amber-700 font-medium hover:underline cursor-pointer"
                              >
                                + Add Note...
                              </button>
                            )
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
                  Add Friendly Organizer Note for {participants.find((p) => p.id === rejectingParticipantId)?.name}:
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
                  onClick={() => handleConfirmReject(rejectingParticipantId)}
                  className="px-3 py-1.5 bg-[#0f4c3a] hover:bg-[#0a3528] text-white rounded-lg font-bold text-xs cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- SUB TAB 3: CONFIDENTIAL FULFILLMENT TRACKER --- */}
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
                This table is strictly sequestered from the family catalog. It corresponds to the 2025 "GRANTED ON THE DAY ITSELF?" and "PICKED BY" tracking. Use this during the Dec 25 ceremony to audit gift handovers and record donors.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-xs border border-[#e5ded3] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] text-stone-600 font-bold uppercase tracking-wider border-b border-stone-200">
                  <tr>
                    <th className="py-3 px-4">Recipient Name</th>
                    <th className="py-3 px-4">Family Group</th>
                    <th className="py-3 px-4">Approved Gift</th>
                    <th className="py-3 px-4 text-center">Granted on Dec 25?</th>
                    <th className="py-3 px-4">Secret Donor ("Picked By")</th>
                    <th className="py-3 px-4">Compliance Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {participants.map((p) => {
                    const item = p.activeWishlist;
                    const f = p.fulfillment;
                    const isGranted = f?.grantedOnTheDay;

                    return (
                      <tr key={p.id} className="hover:bg-amber-50/20 transition-colors">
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
                            onClick={() => onToggleFulfillment(p.id, !isGranted)}
                            className={`px-2.5 py-1 rounded-full font-bold text-[11px] transition-colors border ${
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
                          <input
                            type="text"
                            value={f?.pickedBy || ''}
                            onChange={(e) => onUpdatePickedBy(p.id, e.target.value)}
                            placeholder="Enter Donor..."
                            className="px-2 py-1 border border-stone-300 rounded text-xs w-36 bg-white focus:ring-1 focus:ring-amber-500 font-semibold"
                          />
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

      {/* --- SUB TAB 4: 2026 RULES & CONFIG --- */}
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
                  Submission Freeze Lockout Date:
                </label>
                <input
                  type="text"
                  disabled
                  value="December 24, 2026 @ 11:59 PM (Configurable)"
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
                Excess formula enforced: <code>max(0, Total Cost - ₱500)</code>. Requestor covers all surplus. Vouchers used by the donor do not reduce requestor excess liability.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
