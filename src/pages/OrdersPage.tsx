import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, Check, X, PackageCheck, Printer } from 'lucide-react';
import { useProcureX } from '@/store/ProcureXContext';
import { calcPoReceiptSummary, calcPoTotals, formatDisplayDate, formatMoney } from '@/domain/rules';
import { printTableReport } from '@/utils/export';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';
import type { PurchaseOrder } from '@/types/procurement';

export function OrdersPage() {
  const {
    state,
    activeRoleDef,
    getSupplierAlias,
    getDeptName,
    getRfqRef,
    decidePoApprovalStep,
  } = useProcureX();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const currency = state.settings.currency;
  const [selectedPo, setSelectedPo] = useState<PurchaseOrder | null>(null);
  const [comment, setComment] = useState('');

  useEffect(() => {
    const focusId = searchParams.get('focus');
    if (focusId) {
      const found = state.purchaseOrders.find((p) => p.id === focusId);
      if (found) setSelectedPo(found);
      searchParams.delete('focus');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, state.purchaseOrders]);

  const handlePrint = (po: PurchaseOrder) => {
    const totals = calcPoTotals(po);
    printTableReport(
      `Purchase Order — ${po.poCode}`,
      `Supplier: ${getSupplierAlias(po.supplierId)} | Dept: ${getDeptName(po.departmentId)} | Status: ${po.status}`,
      ['Item Description', 'Ordered Qty', 'Unit Rate Snapshot', 'Tax %', 'Fees', 'Total'],
      [
        [
          po.itemDescription,
          `${po.orderedQty} ${po.unit}`,
          formatMoney(po.unitPriceSnapshot, currency),
          `${po.taxRateSnapshot}%`,
          formatMoney(po.feesSnapshot, currency),
          formatMoney(totals.total, currency),
        ],
      ],
      state.settings.companyName,
      `Powered by Legendary One • ${state.settings.invoiceFooterNote}`
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">04. Approval Chains & Purchase Orders</h1>
        <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Multi-step approvals with locked quote price snapshots, revision history, and GRN tracking.
        </p>
      </div>

      <div className="surface-card overflow-hidden">
        <div tabIndex={0} role="region" aria-label="Purchase orders table" className="table-wrapper">
          <table className="procurex-table">
            <thead>
              <tr>
                <th>PO Code</th>
                <th>Supplier & Source RFQ</th>
                <th>Item / Ordered Qty</th>
                <th>Price Snapshot</th>
                <th>Total Value</th>
                <th>Received</th>
                <th>Expected</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {state.purchaseOrders.map((po) => {
                const totals = calcPoTotals(po);
                const rec = calcPoReceiptSummary(po, state.receipts);
                return (
                  <tr key={po.id}>
                    <td className="font-mono text-xs font-bold whitespace-nowrap" style={{ color: 'var(--brand-text)' }}>
                      {po.poCode}
                    </td>
                    <td>
                      <div className="font-semibold">{getSupplierAlias(po.supplierId)}</div>
                      <div className="font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        RFQ: {getRfqRef(po.rfqId)}
                      </div>
                    </td>
                    <td>
                      <div className="font-medium max-w-[220px] truncate">{po.itemDescription}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {po.orderedQty} {po.unit}
                      </div>
                    </td>
                    <td className="text-xs whitespace-nowrap">
                      {formatMoney(po.unitPriceSnapshot, currency)}/{po.unit}
                    </td>
                    <td className="text-xs font-bold whitespace-nowrap">{formatMoney(totals.total, currency)}</td>
                    <td className="text-xs whitespace-nowrap">
                      <span className="font-semibold">{rec.totalAccepted}</span> / {po.orderedQty}
                      {rec.outstandingQty > 0 && (
                        <div className="text-[10px]" style={{ color: 'var(--warning)' }}>
                          {rec.outstandingQty} pending
                        </div>
                      )}
                    </td>
                    <td className="text-xs whitespace-nowrap">{formatDisplayDate(po.expectedDate, state.settings.dateFormat)}</td>
                    <td><StatusBadge status={po.status} /></td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => setSelectedPo(po)} className="p-1.5 rounded-lg cursor-pointer" style={{ color: 'var(--text-secondary)' }} title="Inspect approval chain">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => handlePrint(po)} className="p-1.5 rounded-lg cursor-pointer" style={{ color: 'var(--text-secondary)' }} title="Print PO">
                          <Printer className="w-4 h-4" />
                        </button>
                        {(po.status === 'Issued' || po.status === 'Partially Received') && (
                          <button
                            type="button"
                            onClick={() => navigate(`/receipts?fromPo=${po.id}`)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                            style={{ backgroundColor: 'var(--mint-soft)', color: 'var(--mint)' }}
                          >
                            <PackageCheck className="w-3.5 h-3.5" /> Receive
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* PO Detail & Approval Chain Modal */}
      <Modal
        open={!!selectedPo}
        onClose={() => setSelectedPo(null)}
        title={selectedPo?.poCode ?? 'Purchase Order'}
        subtitle={selectedPo?.itemDescription}
      >
        {selectedPo && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <StatusBadge status={selectedPo.status} />
              <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                Revision v{selectedPo.version} • {selectedPo.paymentTerms}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl surface-subtle text-xs">
              <div><span style={{ color: 'var(--text-muted)' }}>Supplier:</span> <div className="font-semibold">{getSupplierAlias(selectedPo.supplierId)}</div></div>
              <div><span style={{ color: 'var(--text-muted)' }}>Department:</span> <div className="font-semibold">{getDeptName(selectedPo.departmentId)}</div></div>
              <div><span style={{ color: 'var(--text-muted)' }}>Unit Price Snapshot:</span> <div className="font-semibold">{formatMoney(selectedPo.unitPriceSnapshot, currency)}</div></div>
              <div><span style={{ color: 'var(--text-muted)' }}>Grand Total:</span> <div className="font-bold">{formatMoney(calcPoTotals(selectedPo).total, currency)}</div></div>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                Approval Chain
              </div>
              <div className="space-y-2">
                {selectedPo.approvalChain.map((step, idx) => (
                  <div key={idx} className="p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div>
                      <div className="font-bold">Step {idx + 1}: {step.approverName}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Role: {step.role.replace('_', ' ')} {step.decidedAt ? `• ${step.decidedAt}` : ''}
                      </div>
                      {step.comment && <div className="mt-1 italic" style={{ color: 'var(--text-secondary)' }}>“{step.comment}”</div>}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={step.status} />
                      {step.status === 'Pending' && activeRoleDef.permissions.posApprove && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              decidePoApprovalStep(selectedPo.id, idx, 'Approved', comment);
                              setComment('');
                              setSelectedPo(null);
                            }}
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
                            title="Approve step"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              decidePoApprovalStep(selectedPo.id, idx, 'Rejected', comment);
                              setComment('');
                              setSelectedPo(null);
                            }}
                            className="p-1.5 rounded-lg cursor-pointer"
                            style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                            title="Reject step"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {activeRoleDef.permissions.posApprove && selectedPo.status === 'Pending Approval' && (
                <input
                  className="input-field mt-2 text-xs"
                  placeholder="Optional approval/rejection comment…"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              )}
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-muted)' }}>Audit Revisions</div>
              <div className="space-y-1.5">
                {selectedPo.revisions.map((r) => (
                  <div key={r.version} className="text-xs p-2 rounded-lg surface-subtle flex justify-between">
                    <span><strong>v{r.version}</strong> {r.summary}</span>
                    <span style={{ color: 'var(--text-muted)' }}>{r.updatedAt}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
