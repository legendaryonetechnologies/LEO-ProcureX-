import { useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Clock,
  FileCheck2,
  PackageCheck,
  TrendingDown,
  AlertTriangle,
  ArrowRight,
  Plus,
  Building2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useProcureX } from '@/store/ProcureXContext';
import { calcInvoiceTotals, calcPoReceiptSummary, calcPoTotals, calcQuoteTotals, formatCompactMoney, formatMoney } from '@/domain/rules';
import { StatusBadge } from '@/components/StatusBadge';

const PIE_COLORS = ['#4338ca', '#10b981', '#0ea5e9', '#f59e0b', '#6366f1', '#ec4899'];

export function DashboardPage() {
  const { state, getDeptName, getSupplierAlias, activeRoleDef, transitionRequisition } = useProcureX();
  const navigate = useNavigate();
  const currency = state.settings.currency;

  const openReqs = state.requisitions.filter(
    (r) => !['Rejected', 'Cancelled', 'Archived', 'RFQ Created'].includes(r.status)
  );
  const pendingReqApprovals = state.requisitions.filter(
    (r) => r.status === 'Submitted' || r.status === 'Budget Review'
  );
  const pendingPoApprovals = state.purchaseOrders.filter((p) => p.status === 'Pending Approval');
  const activeRfqs = state.rfqs.filter((r) => r.status !== 'Closed' && r.status !== 'Archived');
  const rfqsWithQuotes = activeRfqs.filter((r) => state.quotes.some((q) => q.rfqId === r.id)).length;

  const totalPoValue = state.purchaseOrders
    .filter((p) => p.status !== 'Reversed' && p.status !== 'Archived')
    .reduce((sum, p) => sum + calcPoTotals(p).total, 0);

  const totalReceivedQty = state.receipts.reduce((s, r) => s + r.qtyAccepted, 0);
  const openExceptions = state.receipts.filter((r) => r.status === 'Partial / Exception');
  const invDiscrepancies = state.invoices.filter((i) => i.status === 'Discrepancy');

  // Savings estimate: budget of linked requisition vs selected quote / PO total (deterministic arithmetic)
  const savingsEstimate = state.purchaseOrders
    .filter((p) => p.status !== 'Reversed' && p.status !== 'Archived')
    .reduce((sum, po) => {
      const req = state.requisitions.find((r) => r.id === po.requisitionId);
      if (!req) return sum;
      const poSubtotal = po.orderedQty * po.unitPriceSnapshot;
      const reqShareBudget = req.qty > 0 ? (req.estimatedBudget * po.orderedQty) / req.qty : 0;
      const diff = reqShareBudget - poSubtotal;
      return sum + (diff > 0 ? diff : 0);
    }, 0);

  const outstandingPayables = state.invoices
    .filter((i) => i.status !== 'Voided' && i.status !== 'Paid')
    .reduce((s, i) => s + calcInvoiceTotals(i).balanceDue, 0);

  // Spend by department chart
  const deptData = state.departments.map((d) => {
    const poSpend = state.purchaseOrders
      .filter((p) => p.departmentId === d.id && p.status !== 'Reversed')
      .reduce((s, p) => s + calcPoTotals(p).total, 0);
    return {
      name: d.code,
      fullName: d.name,
      budget: d.allocatedBudget,
      committed: Math.round(poSpend),
    };
  });

  // Status breakdown for requisitions
  const reqStatusMap = state.requisitions.reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});
  const reqStatusData = Object.entries(reqStatusMap).map(([name, value]) => ({ name, value }));

  // Best available quote per open RFQ
  const activeQuoteCount = state.quotes.length;
  const quoteTotalValue = state.quotes.reduce((s, q) => s + calcQuoteTotals(q).total, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Procurement Command Centre</h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            {state.settings.companyName} • Live operational view derived from browser-persisted records
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => navigate('/comparisons')} className="btn-secondary text-xs">
            Compare Quotes
          </button>
          <button
            type="button"
            onClick={() => navigate('/requisitions')}
            disabled={!activeRoleDef.permissions.requisitionsCreate}
            className="btn-primary text-xs"
          >
            <Plus className="w-4 h-4" />
            New Requisition
          </button>
        </div>
      </div>

      {/* 6 Product-Specific KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <button
          type="button"
          onClick={() => navigate('/requisitions')}
          className="surface-card p-4 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
            <span>Open Reqs</span>
            <ClipboardList className="w-4 h-4" style={{ color: 'var(--brand-text)' }} />
          </div>
          <div className="text-2xl font-extrabold mt-2">{openReqs.length}</div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            of {state.requisitions.length} total
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/orders')}
          className="surface-card p-4 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
            <span>Pending Approvals</span>
            <Clock className="w-4 h-4" style={{ color: 'var(--warning)' }} />
          </div>
          <div className="text-2xl font-extrabold mt-2">{pendingReqApprovals.length + pendingPoApprovals.length}</div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {pendingReqApprovals.length} req • {pendingPoApprovals.length} PO
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/suppliers')}
          className="surface-card p-4 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
            <span>RFQ Responses</span>
            <Building2 className="w-4 h-4" style={{ color: 'var(--info)' }} />
          </div>
          <div className="text-2xl font-extrabold mt-2">
            {rfqsWithQuotes}/{activeRfqs.length}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {activeQuoteCount} quotes logged
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/orders')}
          className="surface-card p-4 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
            <span>PO Value</span>
            <FileCheck2 className="w-4 h-4" style={{ color: 'var(--brand-text)' }} />
          </div>
          <div className="text-xl font-extrabold mt-2">{formatCompactMoney(totalPoValue, currency)}</div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {state.purchaseOrders.length} active orders
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/receipts')}
          className="surface-card p-4 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
            <span>Received Qty</span>
            <PackageCheck className="w-4 h-4" style={{ color: 'var(--mint)' }} />
          </div>
          <div className="text-2xl font-extrabold mt-2">{totalReceivedQty}</div>
          <div className="text-[11px] mt-1" style={{ color: openExceptions.length > 0 ? 'var(--warning)' : 'var(--mint)' }}>
            {openExceptions.length} exception(s)
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/reports')}
          className="surface-card p-4 text-left hover:-translate-y-0.5 transition-transform cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
            <span>Savings Est.*</span>
            <TrendingDown className="w-4 h-4" style={{ color: 'var(--mint)' }} />
          </div>
          <div className="text-xl font-extrabold mt-2" style={{ color: 'var(--mint)' }}>
            {formatCompactMoney(savingsEstimate, currency)}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            Budget vs PO snapshot
          </div>
        </button>
      </div>

      {/* Main Working Split: Approval Queue + Exceptions */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="surface-card xl:col-span-2 overflow-hidden">
          <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <h2 className="text-sm font-bold">Approval & Review Queue</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Requisitions and Purchase Orders awaiting action under {activeRoleDef.label} permissions
              </p>
            </div>
            <button type="button" onClick={() => navigate('/orders')} className="text-xs font-semibold flex items-center gap-1 cursor-pointer" style={{ color: 'var(--brand-text)' }}>
              Open POs <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {pendingReqApprovals.length === 0 && pendingPoApprovals.length === 0 ? (
              <div className="p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
                Approval queue is clear — no pending items require review.
              </div>
            ) : (
              <>
                {pendingReqApprovals.map((req) => (
                  <div key={req.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold" style={{ color: 'var(--brand-text)' }}>{req.refCode}</span>
                        <StatusBadge status={req.status} />
                        <StatusBadge status={req.priority} />
                      </div>
                      <div className="text-sm font-semibold mt-1 truncate">{req.title}</div>
                      <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {getDeptName(req.departmentId)} • {req.requesterName} • Est. {formatMoney(req.estimatedBudget, currency)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={!activeRoleDef.permissions.requisitionsApprove}
                        onClick={() => transitionRequisition(req.id, 'Approved', 'Approved from dashboard queue')}
                        className="btn-mint text-xs py-1.5 px-3"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/requisitions')}
                        className="btn-secondary text-xs py-1.5 px-3"
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                ))}
                {pendingPoApprovals.map((po) => {
                  const totals = calcPoTotals(po);
                  return (
                    <div key={po.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold" style={{ color: 'var(--brand-text)' }}>{po.poCode}</span>
                          <StatusBadge status={po.status} />
                        </div>
                        <div className="text-sm font-semibold mt-1 truncate">{po.itemDescription}</div>
                        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {getSupplierAlias(po.supplierId)} • {formatMoney(totals.total, currency)}
                        </div>
                      </div>
                      <button type="button" onClick={() => navigate('/orders')} className="btn-primary text-xs py-1.5 px-3 shrink-0">
                        Review Chain
                      </button>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>

        {/* Exceptions & Payables Alert Box */}
        <div className="surface-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Exceptions & Payable Watch</h2>
            <AlertTriangle className="w-4 h-4" style={{ color: 'var(--warning)' }} />
          </div>

          <div className="space-y-2.5 text-xs">
            <button
              type="button"
              onClick={() => navigate('/invoices')}
              className="w-full p-3 rounded-xl border text-left cursor-pointer"
              style={{
                backgroundColor: invDiscrepancies.length > 0 ? 'var(--danger-soft)' : 'var(--mint-soft)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="font-bold" style={{ color: invDiscrepancies.length > 0 ? 'var(--danger)' : 'var(--mint)' }}>
                {invDiscrepancies.length} Invoice Discrepanc{invDiscrepancies.length === 1 ? 'y' : 'ies'}
              </div>
              <div className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Total outstanding payable balance: <strong>{formatMoney(outstandingPayables, currency)}</strong>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('/receipts')}
              className="w-full p-3 rounded-xl border text-left cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface-2)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="font-bold">
                {openExceptions.length} Partial / Rejected Receipt(s)
              </div>
              <div className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {state.purchaseOrders.reduce((s, p) => s + calcPoReceiptSummary(p, state.receipts).outstandingQty, 0)} total units pending receipt across POs
              </div>
            </button>

            <div className="p-3 rounded-xl surface-subtle">
              <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Quote Pipeline
              </div>
              <div className="text-sm font-bold mt-1">{formatCompactMoney(quoteTotalValue, currency)}</div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Across {activeQuoteCount} submitted quotes (demo data)
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="surface-card p-5 xl:col-span-2">
          <h2 className="text-sm font-bold">Committed PO Value vs Department Budget</h2>
          <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
            Calculated live from Department Registry and active Purchase Orders
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="name" fontSize={12} stroke="var(--text-muted)" tickLine={false} axisLine={false} />
                <YAxis fontSize={11} stroke="var(--text-muted)" tickLine={false} axisLine={false} tickFormatter={(v) => `₹${Math.round(v / 100000)}L`} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', borderRadius: 10, fontSize: 12 }}
                  formatter={(val: number) => formatMoney(val, currency)}
                />
                <Bar dataKey="budget" name="Allocated Budget" fill="#c7d2fe" radius={[6, 6, 0, 0]} />
                <Bar dataKey="committed" name="PO Committed" fill="#4338ca" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card p-5">
          <h2 className="text-sm font-bold">Requisition Status Breakdown</h2>
          <p className="text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>
            Distribution across workflow stages
          </p>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={reqStatusData} dataKey="value" nameKey="name" innerRadius={46} outerRadius={70} paddingAngle={3}>
                  {reqStatusData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', borderRadius: 10, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 mt-2">
            {reqStatusData.map((s, i) => (
              <div key={s.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                  {s.name}
                </span>
                <span className="font-bold">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Audit Feed */}
      <div className="surface-card p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold">Recent Audit Activity</h2>
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>*Savings est. is local budget-vs-PO arithmetic</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {state.activities.slice(0, 6).map((a) => (
            <div key={a.id} className="p-3 rounded-xl surface-subtle text-xs">
              <div>
                <span className="font-semibold">{a.actor}</span> {a.action}{' '}
                <span className="font-mono font-bold" style={{ color: 'var(--brand-text)' }}>{a.entityRef}</span>
              </div>
              <div className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>{a.timestamp}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
