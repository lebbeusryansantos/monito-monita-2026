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
  const [activeSubTab, setActiveSubTab] = useState<'pending' | 'roster' | 'fulfillment' | 'settings'>('pending');
  const [rejectingParticipantId, setRejectingParticipantId] = useState<string | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState<string>('');

  // Segregate participants by status
  const pendingParticipants = participants.filter(
    (p) => p.activeWishlist?.status === 'pending'
  );
  const approvedParticipants = participants.filter(
    (p) => p.activeWishlist?.status === 'approved'
  );
  const rejectedParticipants = participants.filter(
    (p) => p.activeWishlist?.status === 'rejected'
  );
  const noSubmissionParticipants = participants.filter((p) => !p.activeWishlist);

  // Total excess calculated across all approved wishlists
  const totalApprovedExcess = approvedParticipants.reduce(
    (sum, p) => sum + (p.activeWishlist?.excess ?? 0),
    0
  );

  const handleConfirmReject = (participantId: string) => {
    onRejectWishlist(
      participantId,
      rejectionReasonInput.trim() || 'Please check specifications, pricing, and store link.'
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
              Review submissions, enforce ₱500 fiscal policies, and conduct confidential Revelation Day compliance audits.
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
            <span className="text-[10px] text-stone-500">10 family clusters</span>
          </div>

          <div className="bg-stone-800/60 p-3.5 rounded-2xl border border-stone-700/60">
            <span className="text-[11px] text-amber-400 uppercase font-bold block">
              Pending Review
            </span>
            <div className="text-2xl font-black text-amber-300 mt-1">
              {pendingParticipants.length}
            </div>
            <span className="text-[10px] text-amber-200/60">Requires approval</span>
          </div>

          <div className="bg-stone-800/60 p-3.5 rounded-2xl border border-stone-700/60">
            <span className="text-[11px] text-emerald-400 uppercase font-bold block">
              Approved Live
            </span>
            <div className="text-2xl font-black text-emerald-300 mt-1">
              {approvedParticipants.length}
            </div>
            <span className="text-[10px] text-emerald-200/60">Visible to family</span>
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
          onClick={() => setActiveSubTab('pending')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl transition-colors ${
            activeSubTab === 'pending'
              ? 'bg-white text-stone-900 border-t-2 border-[#991b1b] shadow-2xs'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Clock className="w-4 h-4 text-amber-600" />
          <span>Pending Approvals Queue</span>
          {pendingParticipants.length > 0 && (
            <span className="bg-amber-100 text-amber-900 text-xs px-2 py-0.5 rounded-full font-bold">
              {pendingParticipants.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveSubTab('roster')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl transition-colors ${
            activeSubTab === 'roster'
              ? 'bg-white text-stone-900 border-t-2 border-[#0f4c3a] shadow-2xs'
              : 'text-stone-500 hover:text-stone-800'
          }`}
        >
          <Gift className="w-4 h-4 text-emerald-700" />
          <span>Full Participant Roster</span>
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

      {/* --- SUB TAB 1: PENDING APPROVALS QUEUE --- */}
      {activeSubTab === 'pending' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-stone-900">
              Submissions Awaiting Organizer Approval ({pendingParticipants.length})
            </h2>
            <span className="text-xs text-stone-500">
              Approved items immediately publish to the family catalog.
            </span>
          </div>

          {pendingParticipants.length > 0 ? (
            <div className="space-y-4">
              {pendingParticipants.map((p) => {
                const item = p.activeWishlist!;
                const isRevision = !!item.previousApprovedVersion;

                return (
                  <div
                    key={p.id}
                    className="bg-white rounded-2xl p-5 border border-[#e5ded3] shadow-sm space-y-4"
                  >
                    {/* Header line */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="bg-amber-100 text-amber-900 font-bold text-xs px-2.5 py-1 rounded-lg border border-amber-300">
                          {p.groupName}
                        </span>
                        <span className="font-extrabold text-base text-stone-900">
                          {p.name}
                        </span>
                        {isRevision ? (
                          <span className="inline-flex items-center gap-1 bg-sky-100 text-sky-800 text-[11px] font-bold px-2 py-0.5 rounded-md border border-sky-300">
                            <RotateCcw className="w-3 h-3 text-sky-600" />
                            Revised Submission
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded-md border border-emerald-300">
                            New Initial Submission
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-stone-400">
                        Submitted: {new Date(item.submittedAt).toLocaleDateString()}
                      </span>
                    </div>

                    {/* Version Continuity Banner (If revision) */}
                    {isRevision && (
                      <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 text-xs text-sky-900">
                        <strong className="block text-sky-950 font-bold">
                          Version Continuity Active for this participant:
                        </strong>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1.5">
                          <div className="bg-white/80 p-2 rounded-lg border border-sky-200">
                            <span className="text-[10px] uppercase font-bold text-stone-400 block">
                              Currently Visible to Family:
                            </span>
                            <span className="font-bold text-stone-800">
                              {item.previousApprovedVersion?.giftName}
                            </span>
                            <span className="text-stone-500 block">
                              ₱{item.previousApprovedVersion?.totalCost} (Excess: ₱{item.previousApprovedVersion?.excess})
                            </span>
                          </div>
                          <div className="bg-amber-50/80 p-2 rounded-lg border border-amber-300">
                            <span className="text-[10px] uppercase font-bold text-amber-700 block">
                              New Revision Awaiting Approval:
                            </span>
                            <span className="font-bold text-amber-950">
                              {item.giftName}
                            </span>
                            <span className="text-amber-800 block">
                              ₱{item.totalCost} (Excess: ₱{item.excess})
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Gift Details Body */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Photo */}
                      {item.imageUrl ? (
                        <div className="h-36 rounded-xl overflow-hidden bg-stone-100 border border-stone-200">
                          <img
                            src={item.imageUrl}
                            alt={item.giftName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="h-36 rounded-xl bg-stone-100 border border-dashed border-stone-300 flex items-center justify-center text-xs text-stone-400">
                          No photo attached
                        </div>
                      )}

                      {/* Info & Specs */}
                      <div className="md:col-span-2 space-y-2 text-xs">
                        <div>
                          <span className="text-stone-400 font-bold block uppercase text-[10px]">
                            Proposed Gift Item:
                          </span>
                          <span className="text-base font-bold text-stone-900 block">
                            {item.giftName}
                          </span>
                        </div>

                        {item.specifications && (
                          <div>
                            <span className="text-stone-400 font-bold block uppercase text-[10px]">
                              Specifications:
                            </span>
                            <span className="text-stone-700 bg-stone-50 p-1.5 rounded block border border-stone-200">
                              {item.specifications}
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-3 gap-2 bg-[#FAF7F2] p-2.5 rounded-xl border border-stone-200 text-stone-800">
                          <div>
                            <span className="text-[10px] text-stone-400 block font-bold">Price</span>
                            <span className="font-bold">₱{item.unitPrice} × {item.quantity}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-stone-400 block font-bold">Total Cost</span>
                            <span className="font-extrabold">₱{item.totalCost}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-stone-400 block font-bold">Excess</span>
                            <span className={`font-bold ${item.excess > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                              ₱{item.excess}
                            </span>
                          </div>
                        </div>

                        {item.procurementSource && (
                          <div className="pt-1">
                            <span className="text-stone-400 font-bold block uppercase text-[10px]">
                              Procurement Source:
                            </span>
                            {item.procurementSource.startsWith('http') ? (
                              <a
                                href={item.procurementSource}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-rose-700 hover:underline font-medium text-xs break-all"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>{item.procurementSource}</span>
                              </a>
                            ) : (
                              <span className="text-stone-800">{item.procurementSource}</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-end gap-2">
                      <button
                        onClick={() => setRejectingParticipantId(p.id)}
                        className="px-4 py-2 bg-stone-100 hover:bg-rose-50 text-stone-700 hover:text-rose-700 text-xs font-bold rounded-xl transition-colors border border-stone-200 hover:border-rose-300 flex items-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4 text-rose-600" />
                        <span>Reject with Note...</span>
                      </button>

                      <button
                        onClick={() => onApproveWishlist(p.id)}
                        className="px-5 py-2 bg-[#0f4c3a] hover:bg-[#0a3528] text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4 text-amber-300" />
                        <span>Approve for Family Catalog</span>
                      </button>
                    </div>

                    {/* Rejection Note Input Modal / Expand */}
                    {rejectingParticipantId === p.id && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2 text-xs">
                        <label className="block font-bold text-rose-900">
                          Provide Rejection Reason for {p.name}:
                        </label>
                        <input
                          type="text"
                          value={rejectionReasonInput}
                          onChange={(e) => setRejectionReasonInput(e.target.value)}
                          placeholder="e.g. Please specify size/color; online link is broken."
                          className="w-full px-3 py-2 rounded-lg border border-rose-300 text-stone-900 bg-white"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setRejectingParticipantId(null)}
                            className="px-3 py-1 bg-stone-200 text-stone-700 rounded-lg font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleConfirmReject(p.id)}
                            className="px-3 py-1 bg-rose-700 hover:bg-rose-800 text-white rounded-lg font-bold"
                          >
                            Confirm Rejection
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-10 text-center border border-dashed border-stone-300 space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h3 className="text-base font-bold text-stone-800">
                All Submissions are Up-to-Date!
              </h3>
              <p className="text-xs text-stone-500">
                There are no pending requests or unreviewed revisions in the queue.
              </p>
            </div>
          )}
        </div>
      )}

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
                  <th className="py-3 px-4">Status</th>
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
                          {item?.status === 'approved' && (
                            <span className="text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-emerald-200">
                              Approved
                            </span>
                          )}
                          {item?.status === 'pending' && (
                            <span className="text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-amber-200">
                              Pending
                            </span>
                          )}
                          {item?.status === 'rejected' && (
                            <span className="text-rose-800 bg-rose-50 px-2 py-0.5 rounded-full font-bold text-[10px] border border-rose-200">
                              Rejected
                            </span>
                          )}
                          {!item && (
                            <span className="text-stone-400 bg-stone-100 px-2 py-0.5 rounded-full font-medium text-[10px]">
                              Empty
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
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
