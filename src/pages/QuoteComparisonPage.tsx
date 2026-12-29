import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, CheckCircle2, FileCheck2, Info } from 'lucide-react';
import { useProcureX } from '@/store/ProcureXContext';
import { formatDisplayDate, formatMoney, scoreQuotesForRfq, todayIso } from '@/domain/rules';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';

export function QuoteComparisonPage() {
  const {
    state,
    activeRoleDef,
    getSupplierAlias,
    createQuote,
    selectWinningQuote,
    createPoFromSelectedQuote,
    showToast,
  } = useProcureX();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const currency = state.settings.currency;

  const initialRfq = searchParams.get('rfq') ?? state.rfqs[0]?.id ?? '';
  const [selectedRfqId, setSelectedRfqId] = useState(initialRfq);
  const [addQuoteOpen, setAddQuoteOpen] = useState(false);

  const rfq = state.rfqs.find((r) => r.id === selectedRfqId) ?? state.rfqs[0];
  const rfqQuotes = useMemo(
    () => (rfq ? state.quotes.filter((q) => q.rfqId === rfq.id) : []),
    [state.quotes, rfq]
  );

  const scores = useMemo(
    () => scoreQuotesForRfq(rfqQuotes, state.suppliers, state.settings.scoringWeights),
    [rfqQuotes, state.suppliers, state.settings.scoringWeights]
  );

  // Add quote form
  const [supplierId, setSupplierId] = useState(state.suppliers[0]?.id ?? '');
  const [manualRef, setManualRef] = useState('');
  const [lineSummary, setLineSummary] = useState('');
  const [unitPrice, setUnitPrice] = useState(500);
  const [deliveryDays, setDeliveryDays] = useState(7);
  const [taxRatePct, setTaxRatePct] = useState(state.settings.defaultTaxRate);
  const [fees, setFees] = useState(1000);
  const [validityDate, setValidityDate] = useState(todayIso());
  const [notes, setNotes] = useState('');

  const handleAddQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfq) return;
    const res = createQuote({
      rfqId: rfq.id,
      supplierId,
      quoteLineSummary: lineSummary.trim() || rfq.requestedLine,
      qty: rfq.qty,
      unitBasis: rfq.unit,
      unitPrice: Number(unitPrice),
      deliveryDays: Number(deliveryDays),
      taxRatePct: Number(taxRatePct),
      fees: Number(fees),
      validityDate,
      manualSubmissionRef: manualRef.trim() || `MAN-${Date.now().toString().slice(-4)}`,
      notes: notes.trim(),
    });
    if (!res.ok) {
      showToast(res.error ?? 'Could not record quote', 'danger');
      return;
    }
    setAddQuoteOpen(false);
    setLineSummary('');
    setManualRef('');
    setNotes('');
  };

  const handleCreatePo = () => {
    if (!rfq) return;
    const res = createPoFromSelectedQuote(rfq.id, todayIso());
    if (!res.ok) {
      showToast(res.error ?? 'Unable to create PO', 'danger');
      return;
    }
    navigate('/orders');
  };

  const w = state.settings.scoringWeights;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">03. Supplier Quote Comparison Matrix</h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Normalized landed unit costs, transparent arithmetic scoring, and manual award selection (no black-box AI).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!rfq || !activeRoleDef.permissions.rfqsManage}
            onClick={() => setAddQuoteOpen(true)}
            className="btn-secondary text-xs"
          >
            <Plus className="w-4 h-4" />
            Record Manual Quote
          </button>
          {rfq?.selectedQuoteId && !rfq.linkedPoId && (
            <button
              type="button"
              disabled={!activeRoleDef.permissions.posCreate}
              onClick={handleCreatePo}
              className="btn-mint text-xs"
            >
              <FileCheck2 className="w-4 h-4" />
              Create PO from Award
            </button>
          )}
        </div>
      </div>

      {/* RFQ Selector + Transparent Weights Bar */}
      <div className="surface-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <label className="text-xs font-semibold shrink-0">Active RFQ:</label>
          <select
            value={rfq?.id ?? ''}
            onChange={(e) => setSelectedRfqId(e.target.value)}
            className="input-field max-w-md"
          >
            {state.rfqs.map((r) => (
              <option key={r.id} value={r.id}>
                {r.refCode} — {r.title} ({r.qty} {r.unit})
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-xl surface-subtle">
          <Info className="w-4 h-4 shrink-0" style={{ color: 'var(--brand-text)' }} />
          <span>
            Rule weights: <strong>Price {w.priceWeight}%</strong> • <strong>Delivery {w.deliveryWeight}%</strong> •{' '}
            <strong>Rating {w.ratingWeight}%</strong>
          </span>
        </div>
      </div>

      {/* Comparison Matrix */}
      {!rfq || rfqQuotes.length === 0 ? (
        <div className="surface-card p-10 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          No supplier quotes recorded for this RFQ yet. Click <strong>Record Manual Quote</strong> to add comparable bids.
        </div>
      ) : (
        <div className="surface-card overflow-hidden">
          <div tabIndex={0} role="region" aria-label="Supplier quote comparison matrix" className="table-wrapper">
            <table className="procurex-table">
              <thead>
                <tr>
                  <th>Quote / Supplier</th>
                  <th>Qty & Basis</th>
                  <th>Unit Price</th>
                  <th>Tax % / Fees</th>
                  <th>Landed Total</th>
                  <th>Norm. Unit Cost</th>
                  <th>Delivery</th>
                  <th>Arithmetic Score</th>
                  <th>Validity</th>
                  <th>Status</th>
                  <th className="text-right">Decision</th>
                </tr>
              </thead>
              <tbody>
                {rfqQuotes.map((q) => {
                  const sc = scores[q.id];
                  const isSelected = q.status === 'Selected';
                  return (
                    <tr
                      key={q.id}
                      style={{ backgroundColor: isSelected ? 'var(--mint-soft)' : undefined }}
                    >
                      <td>
                        <div className="font-bold">{getSupplierAlias(q.supplierId)}</div>
                        <div className="font-mono text-[11px]" style={{ color: 'var(--brand-text)' }}>
                          {q.refCode} (Ref: {q.manualSubmissionRef})
                        </div>
                        <div className="text-[11px] max-w-[220px] truncate" style={{ color: 'var(--text-secondary)' }}>
                          {q.quoteLineSummary}
                        </div>
                      </td>
                      <td className="text-xs whitespace-nowrap">{q.qty} {q.unitBasis}</td>
                      <td className="text-xs font-semibold whitespace-nowrap">{formatMoney(q.unitPrice, currency)}</td>
                      <td className="text-xs whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                        {q.taxRatePct}% + {formatMoney(q.fees, currency)}
                      </td>
                      <td className="text-xs font-bold whitespace-nowrap">
                        {formatMoney(sc?.total ?? 0, currency)}
                        {sc?.isLowestPrice && (
                          <div className="text-[10px] font-bold" style={{ color: 'var(--mint)' }}>
                            Lowest Total
                          </div>
                        )}
                      </td>
                      <td className="text-xs font-semibold whitespace-nowrap">
                        {formatMoney(sc?.normalizedUnitCost ?? 0, currency)}/{q.unitBasis}
                      </td>
                      <td className="text-xs whitespace-nowrap">
                        {q.deliveryDays} days
                        {sc?.isFastestDelivery && (
                          <div className="text-[10px] font-bold" style={{ color: 'var(--brand-text)' }}>
                            Fastest
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="text-sm font-extrabold" style={{ color: 'var(--brand-text)' }}>
                          {sc?.compositeScore.toFixed(1)} / 100
                        </div>
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          P:{sc?.priceScore.toFixed(0)} D:{sc?.deliveryScore.toFixed(0)} R:{sc?.ratingScore.toFixed(0)}
                        </div>
                      </td>
                      <td className="text-xs whitespace-nowrap">{formatDisplayDate(q.validityDate, state.settings.dateFormat)}</td>
                      <td><StatusBadge status={q.status} /></td>
                      <td className="text-right">
                        {isSelected ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold" style={{ color: 'var(--mint)' }}>
                            <CheckCircle2 className="w-4 h-4" /> Selected
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!activeRoleDef.permissions.quotesSelect || Boolean(rfq.linkedPoId)}
                            onClick={() => selectWinningQuote(q.id)}
                            className="btn-primary text-xs py-1.5 px-3"
                          >
                            Select Award
                          </button>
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

      <Modal open={addQuoteOpen} onClose={() => setAddQuoteOpen(false)} title="Record Supplier Quote" subtitle={rfq ? `For ${rfq.refCode} — ${rfq.requestedLine} (${rfq.qty} ${rfq.unit})` : ''}>
        <form onSubmit={handleAddQuote} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Supplier *</label>
              <select className="input-field" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                {state.suppliers.map((s) => <option key={s.id} value={s.id}>{s.alias}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Manual Quote Ref *</label>
              <input className="input-field" value={manualRef} onChange={(e) => setManualRef(e.target.value)} placeholder="e.g. SUP/QT/2026-44" required />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Quoted Line Description</label>
            <input className="input-field" value={lineSummary} onChange={(e) => setLineSummary(e.target.value)} placeholder={rfq?.requestedLine} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Unit Price ({currency})</label>
              <input type="number" min={0} step="0.01" className="input-field" value={unitPrice} onChange={(e) => setUnitPrice(Number(e.target.value))} required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Delivery Days</label>
              <input type="number" min={0} className="input-field" value={deliveryDays} onChange={(e) => setDeliveryDays(Number(e.target.value))} required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tax (%)</label>
              <input type="number" min={0} step="0.5" className="input-field" value={taxRatePct} onChange={(e) => setTaxRatePct(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Fees / Freight</label>
              <input type="number" min={0} className="input-field" value={fees} onChange={(e) => setFees(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Validity Date</label>
            <input type="date" className="input-field" value={validityDate} onChange={(e) => setValidityDate(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Notes</label>
            <textarea className="input-field" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setAddQuoteOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Save Quote</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
