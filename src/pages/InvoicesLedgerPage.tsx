import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, CreditCard, CheckCircle2, Ban, Search, Eye } from 'lucide-react';
import { useProcureX } from '@/store/ProcureXContext';
import { calcInvoiceTotals, evaluateThreeWayMatch, formatDisplayDate, formatMoney, round2, todayIso } from '@/domain/rules';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';
import type { InvoiceRecord, InvoiceStatus } from '@/types/procurement';

export function InvoicesLedgerPage() {
  const {
    state,
    activeRoleDef,
    getPoCode,
    getGrnCode,
    getSupplierAlias,
    createInvoice,
    approveInvoice,
    postPayment,
    voidInvoice,
    showToast,
  } = useProcureX();
  const [searchParams, setSearchParams] = useSearchParams();
  const currency = state.settings.currency;

  const [tab, setTab] = useState<'invoices' | 'ledger'>('invoices');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | InvoiceStatus>('All');
  const [invOpen, setInvOpen] = useState(Boolean(searchParams.get('fromPo')));
  const [payTarget, setPayTarget] = useState<InvoiceRecord | null>(null);
  const [detailInv, setDetailInv] = useState<InvoiceRecord | null>(null);

  // Invoice form
  const [poId, setPoId] = useState(searchParams.get('fromPo') ?? state.purchaseOrders[0]?.id ?? '');
  const [receiptId, setReceiptId] = useState(searchParams.get('fromGrn') ?? state.receipts[0]?.id ?? '');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [qtyBilled, setQtyBilled] = useState(50);
  const [rateBilled, setRateBilled] = useState(500);
  const [taxBilled, setTaxBilled] = useState(0);
  const [feesBilled, setFeesBilled] = useState(0);
  const [dueDate, setDueDate] = useState(todayIso());

  // Focus from global search
  useEffect(() => {
    const focusId = searchParams.get('focus');
    if (focusId) {
      const found = state.invoices.find((i) => i.id === focusId);
      if (found) {
        setTab('invoices');
        setDetailInv(found);
      }
      searchParams.delete('focus');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, state.invoices]);

  // Auto-populate rate/qty/tax/fees when PO or GRN changes inside Log Invoice modal
  useEffect(() => {
    if (!invOpen) return;
    const po = state.purchaseOrders.find((p) => p.id === poId);
    if (!po) return;
    const grn = state.receipts.find((r) => r.id === receiptId && r.poId === po.id);
    const q = grn ? grn.qtyAccepted : po.orderedQty;
    setQtyBilled(q);
    setRateBilled(po.unitPriceSnapshot);
    setTaxBilled(round2((q * po.unitPriceSnapshot * po.taxRateSnapshot) / 100));
    setFeesBilled(po.feesSnapshot);
  }, [invOpen, poId, receiptId, state.purchaseOrders, state.receipts]);

  // Payment form
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState('Demo NEFT Entry');
  const [payRef, setPayRef] = useState('');

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.invoices.filter((inv) => {
      const okStatus = statusFilter === 'All' || inv.status === statusFilter;
      const okQuery =
        !q ||
        inv.invoiceRef.toLowerCase().includes(q) ||
        getSupplierAlias(inv.supplierId).toLowerCase().includes(q) ||
        getPoCode(inv.poId).toLowerCase().includes(q);
      return okStatus && okQuery;
    });
  }, [state.invoices, search, statusFilter, getSupplierAlias, getPoCode]);

  const supplierLedger = useMemo(() => {
    return state.suppliers.map((sup) => {
      const invs = state.invoices.filter((i) => i.supplierId === sup.id && i.status !== 'Voided');
      const totalBilled = invs.reduce((s, i) => s + calcInvoiceTotals(i).total, 0);
      const totalPaid = invs.reduce((s, i) => s + calcInvoiceTotals(i).paidAmount, 0);
      const balance = Math.max(0, totalBilled - totalPaid);
      return { supplier: sup, count: invs.length, totalBilled, totalPaid, balance };
    }).filter((row) => row.count > 0 || row.totalBilled > 0);
  }, [state.suppliers, state.invoices]);

  const handleLogInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createInvoice({
      invoiceRef,
      poId,
      receiptId,
      qtyBilled: Number(qtyBilled),
      rateBilled: Number(rateBilled),
      taxBilled: Number(taxBilled),
      feesBilled: Number(feesBilled),
      invoiceDate: todayIso(),
      dueDate,
    });
    if (!res.ok) {
      showToast(res.error ?? 'Invoice error', 'danger');
      return;
    }
    setInvOpen(false);
    setInvoiceRef('');
  };

  const handlePostPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const res = postPayment(payTarget.id, {
      date: todayIso(),
      amount: Number(payAmount),
      method: payMethod,
      reference: payRef.trim() || `DEMO-PAY-${Date.now().toString().slice(-4)}`,
      note: 'Local ledger demonstration entry only.',
    });
    if (!res.ok) {
      showToast(res.error ?? 'Payment error', 'danger');
      return;
    }
    setPayTarget(null);
    setPayRef('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">06. Invoice Match & Supplier Ledger</h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Demo three-way match (PO ↔ GRN ↔ Invoice) and payable balances — no live banking or tax filing.
          </p>
        </div>
        <button
          type="button"
          disabled={!activeRoleDef.permissions.invoicesManage}
          onClick={() => setInvOpen(true)}
          className="btn-primary text-xs"
        >
          <Plus className="w-4 h-4" />
          Log Supplier Invoice
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('invoices')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: tab === 'invoices' ? 'var(--brand-soft)' : 'transparent',
              color: tab === 'invoices' ? 'var(--brand-text)' : 'var(--text-secondary)',
            }}
          >
            Invoices & 3-Way Match ({state.invoices.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('ledger')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: tab === 'ledger' ? 'var(--brand-soft)' : 'transparent',
              color: tab === 'ledger' ? 'var(--brand-text)' : 'var(--text-secondary)',
            }}
          >
            Supplier Payable Ledger ({supplierLedger.length})
          </button>
        </div>

        {tab === 'invoices' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search invoice, PO, supplier…"
                className="input-field pl-8 py-1.5 text-xs w-52"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | InvoiceStatus)}
              className="input-field py-1.5 text-xs w-auto"
              aria-label="Filter invoices by status"
            >
              <option value="All">All Statuses</option>
              <option value="Pending Match">Pending Match</option>
              <option value="Matched">Matched</option>
              <option value="Discrepancy">Discrepancy</option>
              <option value="Approved for Payment">Approved for Payment</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Paid">Paid</option>
              <option value="Voided">Voided</option>
            </select>
          </div>
        )}
      </div>

      {tab === 'invoices' ? (
        <div className="surface-card overflow-hidden">
          <div tabIndex={0} role="region" aria-label="Invoices table" className="table-wrapper">
            <table className="procurex-table">
              <thead>
                <tr>
                  <th>Invoice Ref</th>
                  <th>Supplier / Links</th>
                  <th>Qty × Rate</th>
                  <th>Total</th>
                  <th>Paid / Due</th>
                  <th>Discrepancy Note</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
                      No invoices match your search or status filter.
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv) => {
                  const t = calcInvoiceTotals(inv);
                  return (
                    <tr key={inv.id}>
                      <td className="font-mono text-xs font-bold whitespace-nowrap" style={{ color: 'var(--brand-text)' }}>
                        {inv.invoiceRef}
                      </td>
                      <td>
                        <div className="font-semibold">{getSupplierAlias(inv.supplierId)}</div>
                        <div className="font-mono text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                          {getPoCode(inv.poId)} • {getGrnCode(inv.receiptId)}
                        </div>
                      </td>
                      <td className="text-xs whitespace-nowrap">
                        {inv.qtyBilled} × {formatMoney(inv.rateBilled, currency)}
                      </td>
                      <td className="text-xs font-bold whitespace-nowrap">{formatMoney(t.total, currency)}</td>
                      <td className="text-xs whitespace-nowrap">
                        <div style={{ color: 'var(--mint)' }}>Paid: {formatMoney(t.paidAmount, currency)}</div>
                        <div className="font-bold">Due: {formatMoney(t.balanceDue, currency)}</div>
                      </td>
                      <td className="text-xs max-w-[220px]" style={{ color: 'var(--text-secondary)' }}>
                        {inv.discrepancyNote}
                      </td>
                      <td>
                        <StatusBadge status={inv.status} />
                        <div className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>
                          Due {formatDisplayDate(inv.dueDate, state.settings.dateFormat)}
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailInv(inv)}
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ color: 'var(--text-secondary)' }}
                            title="Inspect 3-way match & payments"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {(inv.status === 'Matched' || inv.status === 'Discrepancy') && activeRoleDef.permissions.invoicesManage && (
                            <button
                              type="button"
                              onClick={() => approveInvoice(inv.id, 'Approved')}
                              className="p-1.5 rounded-lg cursor-pointer"
                              style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
                              title="Approve for payment"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          {t.balanceDue > 0 && inv.status !== 'Voided' && activeRoleDef.permissions.paymentsPost && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayTarget(inv);
                                setPayAmount(t.balanceDue);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                              style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-text)' }}
                            >
                              <CreditCard className="w-3.5 h-3.5" /> Record Pay
                            </button>
                          )}
                          {inv.status !== 'Voided' && inv.status !== 'Paid' && activeRoleDef.permissions.archiveRecords && (
                            <button
                              type="button"
                              onClick={() => voidInvoice(inv.id)}
                              className="p-1.5 rounded-lg cursor-pointer"
                              style={{ color: 'var(--text-muted)' }}
                              title="Void invoice (retains audit record)"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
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
      ) : (
        <div className="surface-card overflow-hidden">
          <div tabIndex={0} role="region" aria-label="Supplier payable ledger" className="table-wrapper">
            <table className="procurex-table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Invoices</th>
                  <th>Total Billed</th>
                  <th>Total Demo Paid</th>
                  <th>Payable Balance</th>
                </tr>
              </thead>
              <tbody>
                {supplierLedger.map((row) => (
                  <tr key={row.supplier.id}>
                    <td>
                      <div className="font-semibold">{row.supplier.alias}</div>
                      <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{row.supplier.location}</div>
                    </td>
                    <td className="text-xs font-bold">{row.count}</td>
                    <td className="text-xs font-semibold">{formatMoney(row.totalBilled, currency)}</td>
                    <td className="text-xs font-semibold" style={{ color: 'var(--mint)' }}>{formatMoney(row.totalPaid, currency)}</td>
                    <td className="text-xs font-extrabold">{formatMoney(row.balance, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Log Invoice Modal */}
      <Modal open={invOpen} onClose={() => setInvOpen(false)} title="Log Supplier Invoice" subtitle="Runs automatic 3-way match against PO rate and accepted GRN qty.">
        <form onSubmit={handleLogInvoice} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">Invoice Reference *</label>
            <input className="input-field" value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)} placeholder="e.g. INV-SUP-2026-01" required />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Purchase Order *</label>
              <select className="input-field" value={poId} onChange={(e) => setPoId(e.target.value)}>
                {state.purchaseOrders.map((p) => <option key={p.id} value={p.id}>{p.poCode} — {p.itemDescription}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Goods Receipt (GRN)</label>
              <select className="input-field" value={receiptId} onChange={(e) => setReceiptId(e.target.value)}>
                {state.receipts.map((r) => <option key={r.id} value={r.id}>{r.grnCode} ({r.qtyAccepted} accepted)</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Qty Billed</label>
              <input type="number" min={1} className="input-field" value={qtyBilled} onChange={(e) => setQtyBilled(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Rate ({currency})</label>
              <input type="number" min={0} step="0.01" className="input-field" value={rateBilled} onChange={(e) => setRateBilled(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tax Billed</label>
              <input type="number" min={0} step="0.01" className="input-field" value={taxBilled} onChange={(e) => setTaxBilled(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Fees / Freight</label>
              <input type="number" min={0} step="0.01" className="input-field" value={feesBilled} onChange={(e) => setFeesBilled(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Due Date</label>
            <input type="date" className="input-field" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setInvOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Log & Run 3-Way Match</button>
          </div>
        </form>
      </Modal>

      {/* Record Demo Payment Modal */}
      <Modal open={!!payTarget} onClose={() => setPayTarget(null)} title="Record Demo Payment Entry" subtitle={`Local ledger entry only for ${payTarget?.invoiceRef} — no live banking transaction.`}>
        <form onSubmit={handlePostPayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Amount ({currency})</label>
              <input type="number" min={0.01} step="0.01" className="input-field" value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Method Label</label>
              <select className="input-field" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                <option>Demo NEFT Entry</option>
                <option>Demo RTGS Entry</option>
                <option>Demo Cheque Entry</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Reference Number</label>
            <input className="input-field" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="DEMO-REF-001" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setPayTarget(null)}>Cancel</button>
            <button type="submit" className="btn-mint">Post Demo Payment</button>
          </div>
        </form>
      </Modal>
      {/* Invoice Detail & 3-Way Match Modal */}
      <Modal
        open={!!detailInv}
        onClose={() => setDetailInv(null)}
        title={detailInv ? `Invoice ${detailInv.invoiceRef}` : 'Invoice Details'}
        subtitle={detailInv ? `${getSupplierAlias(detailInv.supplierId)} • Linked to ${getPoCode(detailInv.poId)} & ${getGrnCode(detailInv.receiptId)}` : undefined}
      >
        {detailInv && (() => {
          const po = state.purchaseOrders.find((p) => p.id === detailInv.poId);
          const grn = state.receipts.find((r) => r.id === detailInv.receiptId);
          const match = evaluateThreeWayMatch(detailInv, po, grn, state.settings.tolerancePct);
          const t = calcInvoiceTotals(detailInv);
          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3 p-3 rounded-xl surface-subtle">
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Total Billed</div>
                  <div className="text-sm font-bold mt-0.5">{formatMoney(t.total, currency)}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Demo Paid</div>
                  <div className="text-sm font-bold mt-0.5" style={{ color: 'var(--mint)' }}>{formatMoney(t.paidAmount, currency)}</div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Balance Due</div>
                  <div className="text-sm font-bold mt-0.5">{formatMoney(t.balanceDue, currency)}</div>
                </div>
              </div>

              <div className="p-3 rounded-xl border space-y-1.5" style={{ borderColor: match.isMatched ? 'var(--mint)' : 'var(--warning)' }}>
                <div className="font-bold">3-Way Match Verification ({match.isMatched ? 'Matched' : 'Variance Detected'})</div>
                {match.isMatched ? (
                  <p style={{ color: 'var(--text-secondary)' }}>Quantity, unit rate, and total align within the configured {state.settings.tolerancePct}% tolerance.</p>
                ) : (
                  <ul className="list-disc pl-4 space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {match.reasons.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                )}
              </div>

              <div>
                <div className="font-bold mb-1.5">Local Demo Payment History ({detailInv.payments.length})</div>
                {detailInv.payments.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>No demo payment entries recorded yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {detailInv.payments.map((p) => (
                      <div key={p.id} className="flex items-center justify-between p-2 rounded-lg surface-subtle">
                        <div>
                          <div className="font-semibold">{p.method} • <span className="font-mono">{p.reference}</span></div>
                          <div style={{ color: 'var(--text-muted)' }}>{formatDisplayDate(p.date, state.settings.dateFormat)}</div>
                        </div>
                        <div className="font-bold" style={{ color: 'var(--mint)' }}>{formatMoney(p.amount, currency)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button type="button" className="btn-secondary" onClick={() => setDetailInv(null)}>Close</button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
