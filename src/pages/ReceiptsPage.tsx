import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, ReceiptIndianRupee, Search } from 'lucide-react';
import { useProcureX } from '@/store/ProcureXContext';
import { calcPoReceiptSummary, formatDisplayDate, todayIso } from '@/domain/rules';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';
import type { Receipt, ReceiptStatus } from '@/types/procurement';

export function ReceiptsPage() {
  const { state, activeRoleDef, getPoCode, createReceipt, updateReceiptReview, showToast } = useProcureX();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ReceiptStatus>('All');

  useEffect(() => {
    const focusId = searchParams.get('focus');
    if (focusId) {
      const found = state.receipts.find((r) => r.id === focusId);
      if (found) setSearch(found.grnCode);
      searchParams.delete('focus');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, state.receipts]);

  const filteredReceipts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.receipts.filter((r) => {
      const okStatus = statusFilter === 'All' || r.status === statusFilter;
      const okQuery =
        !q ||
        r.grnCode.toLowerCase().includes(q) ||
        getPoCode(r.poId).toLowerCase().includes(q) ||
        r.deliveryRef.toLowerCase().includes(q) ||
        r.lineDescription.toLowerCase().includes(q);
      return okStatus && okQuery;
    });
  }, [state.receipts, search, statusFilter, getPoCode]);

  const receivablePos = state.purchaseOrders.filter((p) => p.status !== 'Reversed' && p.status !== 'Archived');
  const [open, setOpen] = useState(Boolean(searchParams.get('fromPo')));
  const [poId, setPoId] = useState(searchParams.get('fromPo') ?? receivablePos[0]?.id ?? '');
  const [qtyReceived, setQtyReceived] = useState(10);
  const [qtyAccepted, setQtyAccepted] = useState(10);
  const [qtyRejected, setQtyRejected] = useState(0);
  const [deliveryRef, setDeliveryRef] = useState('');
  const [receiptDate, setReceiptDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [reviewDecision, setReviewDecision] = useState<Receipt['reviewDecision']>('Accepted');

  const selectedPo = state.purchaseOrders.find((p) => p.id === poId);
  const poSummary = selectedPo ? calcPoReceiptSummary(selectedPo, state.receipts) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPo) return;
    const res = createReceipt({
      poId: selectedPo.id,
      lineDescription: selectedPo.itemDescription,
      qtyReceived: Number(qtyReceived),
      qtyAccepted: Number(qtyAccepted),
      qtyRejected: Number(qtyRejected),
      receiptDate,
      deliveryRef: deliveryRef.trim() || `DC-${Date.now().toString().slice(-4)}`,
      discrepancyNote: note.trim() || (Number(qtyRejected) > 0 ? 'Damaged/rejected units logged.' : 'All units inspected OK.'),
      reviewDecision,
    });
    if (!res.ok) {
      showToast(res.error ?? 'Receipt validation failed', 'danger');
      return;
    }
    setOpen(false);
    setDeliveryRef('');
    setNote('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">05. Receipt & Exceptions (GRN)</h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Log partial/full deliveries, accept or reject units, and reconcile PO outstanding quantities.
          </p>
        </div>
        <button
          type="button"
          disabled={!activeRoleDef.permissions.receiptsManage}
          onClick={() => setOpen(true)}
          className="btn-primary text-xs"
        >
          <Plus className="w-4 h-4" />
          Record Receipt (GRN)
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search GRN, PO, DC ref…"
            className="input-field pl-8 py-1.5 text-xs w-56"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | ReceiptStatus)}
          className="input-field py-1.5 text-xs w-auto"
          aria-label="Filter receipts by status"
        >
          <option value="All">All Statuses</option>
          <option value="Open">Open</option>
          <option value="Accepted">Accepted</option>
          <option value="Partial / Exception">Partial / Exception</option>
          <option value="Returned">Returned</option>
          <option value="Closed">Closed</option>
        </select>
      </div>

      {/* Receipt Table */}
      <div className="surface-card overflow-hidden">
        <div tabIndex={0} role="region" aria-label="Receipts and exceptions table" className="table-wrapper">
          <table className="procurex-table">
            <thead>
              <tr>
                <th>GRN Code</th>
                <th>PO</th>
                <th>Line / Delivery Ref</th>
                <th>Rec / Acc / Rej</th>
                <th>Date</th>
                <th>Discrepancy Note</th>
                <th>Review Decision</th>
                <th>Status</th>
                <th className="text-right">Next</th>
              </tr>
            </thead>
            <tbody>
              {filteredReceipts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
                    No goods receipts match your search or filter.
                  </td>
                </tr>
              ) : (
                filteredReceipts.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono text-xs font-bold whitespace-nowrap" style={{ color: 'var(--brand-text)' }}>
                    {r.grnCode}
                  </td>
                  <td className="font-mono text-xs whitespace-nowrap">{getPoCode(r.poId)}</td>
                  <td>
                    <div className="font-semibold">{r.lineDescription}</div>
                    <div className="font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      DC: {r.deliveryRef}
                    </div>
                  </td>
                  <td className="text-xs whitespace-nowrap font-semibold">
                    {r.qtyReceived} / <span style={{ color: 'var(--mint)' }}>{r.qtyAccepted}</span> /{' '}
                    <span style={{ color: r.qtyRejected > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
                      {r.qtyRejected}
                    </span>
                  </td>
                  <td className="text-xs whitespace-nowrap">{formatDisplayDate(r.receiptDate, state.settings.dateFormat)}</td>
                  <td className="text-xs max-w-[240px]" style={{ color: 'var(--text-secondary)' }}>
                    {r.discrepancyNote}
                  </td>
                  <td>
                    <select
                      disabled={!activeRoleDef.permissions.receiptsManage}
                      value={r.reviewDecision}
                      onChange={(e) => updateReceiptReview(r.id, e.target.value as Receipt['reviewDecision'], r.discrepancyNote)}
                      className="text-[11px] font-semibold rounded-lg px-2 py-1 border"
                      style={{
                        backgroundColor: 'var(--bg-surface-2)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="Pending Review">Pending Review</option>
                      <option value="Accepted">Accepted</option>
                      <option value="Return Requested">Return Requested</option>
                      <option value="Credit Expected">Credit Expected</option>
                    </select>
                  </td>
                  <td><StatusBadge status={r.status} /></td>
                  <td className="text-right">
                    <button
                      type="button"
                      onClick={() => navigate(`/invoices?fromGrn=${r.id}&fromPo=${r.poId}`)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-text)' }}
                    >
                      <ReceiptIndianRupee className="w-3.5 h-3.5" /> Match Inv
                    </button>
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Record Goods Receipt (GRN)" subtitle="Accepted + Rejected must equal Qty Received and cannot exceed PO outstanding qty.">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Purchase Order *</label>
            <select className="input-field" value={poId} onChange={(e) => setPoId(e.target.value)}>
              {receivablePos.map((p) => {
                const s = calcPoReceiptSummary(p, state.receipts);
                return (
                  <option key={p.id} value={p.id}>
                    {p.poCode} — {p.itemDescription} ({s.outstandingQty} {p.unit} remaining)
                  </option>
                );
              })}
            </select>
            {poSummary && (
              <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                Ordered: {selectedPo?.orderedQty} • Already accepted: {poSummary.totalAccepted} • Outstanding: <strong>{poSummary.outstandingQty}</strong>
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Qty Received *</label>
              <input type="number" min={1} className="input-field" value={qtyReceived} onChange={(e) => {
                const v = Number(e.target.value);
                setQtyReceived(v);
                setQtyAccepted(Math.max(0, v - qtyRejected));
              }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Qty Accepted</label>
              <input type="number" min={0} className="input-field" value={qtyAccepted} onChange={(e) => {
                const a = Number(e.target.value);
                setQtyAccepted(a);
                setQtyRejected(Math.max(0, qtyReceived - a));
              }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Qty Rejected</label>
              <input type="number" min={0} className="input-field" value={qtyRejected} onChange={(e) => setQtyRejected(Number(e.target.value))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Delivery Challan Ref *</label>
              <input className="input-field" value={deliveryRef} onChange={(e) => setDeliveryRef(e.target.value)} placeholder="DC-SUP-001" required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Receipt Date</label>
              <input type="date" className="input-field" value={receiptDate} onChange={(e) => setReceiptDate(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Review Decision</label>
            <select className="input-field" value={reviewDecision} onChange={(e) => setReviewDecision(e.target.value as Receipt['reviewDecision'])}>
              <option value="Accepted">Accepted</option>
              <option value="Pending Review">Pending Review</option>
              <option value="Return Requested">Return Requested</option>
              <option value="Credit Expected">Credit Expected</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Inspection / Discrepancy Note</label>
            <textarea className="input-field" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Log packaging damage, short qty, or quality note…" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Save GRN</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
