import { useMemo, useState } from 'react';
import { Download, Printer, FileSpreadsheet, Search } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useProcureX } from '@/store/ProcureXContext';
import { calcInvoiceTotals, calcPoTotals, formatMoney } from '@/domain/rules';
import { exportToCsv, exportToExcel, printTableReport } from '@/utils/export';

export function ReportsPage() {
  const { state, activeRoleDef, getDeptName, getSupplierAlias } = useProcureX();
  const currency = state.settings.currency;
  const [reportType, setReportType] = useState<'spend' | 'leadtime' | 'payables'>('spend');
  const [search, setSearch] = useState('');

  const spendRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.purchaseOrders
      .map((po) => {
        const t = calcPoTotals(po);
        return {
          PO: po.poCode,
          Department: getDeptName(po.departmentId),
          Supplier: getSupplierAlias(po.supplierId),
          Item: po.itemDescription,
          Qty: `${po.orderedQty} ${po.unit}`,
          Total: t.total,
          Status: po.status,
        };
      })
      .filter((r) => !q || Object.values(r).some((v) => String(v).toLowerCase().includes(q)));
  }, [state.purchaseOrders, getDeptName, getSupplierAlias, search]);

  const leadTimeRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.suppliers
      .map((s) => {
        const quotes = state.quotes.filter((qObj) => qObj.supplierId === s.id);
        const avgDays =
          quotes.length > 0
            ? Number((quotes.reduce((sum, qObj) => sum + qObj.deliveryDays, 0) / quotes.length).toFixed(1))
            : 0;
        return {
          Supplier: s.alias,
          Category: s.category,
          Location: s.location,
          QuotesSubmitted: quotes.length,
          AvgLeadTimeDays: avgDays,
          Rating: s.rating,
        };
      })
      .filter((r) => !q || Object.values(r).some((v) => String(v).toLowerCase().includes(q)));
  }, [state.suppliers, state.quotes, search]);

  const payableRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.invoices
      .map((i) => {
        const t = calcInvoiceTotals(i);
        return {
          Invoice: i.invoiceRef,
          Supplier: getSupplierAlias(i.supplierId),
          Total: t.total,
          Paid: t.paidAmount,
          BalanceDue: t.balanceDue,
          Status: i.status,
        };
      })
      .filter((r) => !q || Object.values(r).some((v) => String(v).toLowerCase().includes(q)));
  }, [state.invoices, getSupplierAlias, search]);

  const spendByDept = useMemo(() => {
    const map: Record<string, number> = {};
    spendRows.forEach((r) => {
      map[r.Department] = (map[r.Department] ?? 0) + r.Total;
    });
    return Object.entries(map).map(([Department, Total]) => ({ Department, Total }));
  }, [spendRows]);

  const totalSpend = spendRows.reduce((s, r) => s + r.Total, 0);
  const totalBilled = payableRows.reduce((s, r) => s + r.Total, 0);
  const totalPaid = payableRows.reduce((s, r) => s + r.Paid, 0);
  const totalDue = payableRows.reduce((s, r) => s + r.BalanceDue, 0);

  const activeRows: Record<string, unknown>[] =
    reportType === 'spend' ? spendRows : reportType === 'leadtime' ? leadTimeRows : payableRows;

  const handlePrint = () => {
    if (activeRows.length === 0) return;
    const headers = Object.keys(activeRows[0]);
    const body = activeRows.map((r) => headers.map((h) => String((r as Record<string, unknown>)[h] ?? '')));
    printTableReport(
      reportType === 'spend' ? 'PO Spend Summary Report' : reportType === 'leadtime' ? 'Supplier Lead-Time Report' : 'Payables & Match Summary',
      `Currency: ${currency} • Exported from live browser state`,
      headers,
      body,
      state.settings.companyName
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Reports & Procurement Analytics</h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Export filtered operational summaries to CSV, Excel (.xls), or printable PDF.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!activeRoleDef.permissions.reportsExport}
            onClick={() => exportToCsv(activeRows, `leo-procurex-${reportType}`)}
            className="btn-secondary text-xs"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            disabled={!activeRoleDef.permissions.reportsExport}
            onClick={() => exportToExcel(activeRows, reportType, `leo-procurex-${reportType}`)}
            className="btn-secondary text-xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
          </button>
          <button type="button" onClick={handlePrint} className="btn-primary text-xs">
            <Printer className="w-3.5 h-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-2">
          {[
            { id: 'spend', label: 'PO Spend Summary' },
            { id: 'leadtime', label: 'Supplier Lead Times' },
            { id: 'payables', label: 'Invoice Payables' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setReportType(t.id as 'spend' | 'leadtime' | 'payables')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: reportType === t.id ? 'var(--brand-soft)' : 'transparent',
                color: reportType === t.id ? 'var(--brand-text)' : 'var(--text-secondary)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter report rows…"
            className="input-field pl-8 py-1.5 text-xs w-56"
          />
        </div>
      </div>

      {/* Dynamic Filtered Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {reportType === 'spend' ? (
          <>
            <div className="surface-card p-3.5"><div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Filtered POs</div><div className="text-lg font-bold">{spendRows.length}</div></div>
            <div className="surface-card p-3.5"><div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Total PO Value</div><div className="text-lg font-bold" style={{ color: 'var(--brand-text)' }}>{formatMoney(totalSpend, currency)}</div></div>
          </>
        ) : reportType === 'leadtime' ? (
          <>
            <div className="surface-card p-3.5"><div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Suppliers Listed</div><div className="text-lg font-bold">{leadTimeRows.length}</div></div>
            <div className="surface-card p-3.5"><div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Active Quotes</div><div className="text-lg font-bold" style={{ color: 'var(--mint)' }}>{leadTimeRows.reduce((s, r) => s + r.QuotesSubmitted, 0)}</div></div>
          </>
        ) : (
          <>
            <div className="surface-card p-3.5"><div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Filtered Invoices</div><div className="text-lg font-bold">{payableRows.length}</div></div>
            <div className="surface-card p-3.5"><div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Total Billed</div><div className="text-lg font-bold">{formatMoney(totalBilled, currency)}</div></div>
            <div className="surface-card p-3.5"><div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Total Paid</div><div className="text-lg font-bold" style={{ color: 'var(--mint)' }}>{formatMoney(totalPaid, currency)}</div></div>
            <div className="surface-card p-3.5"><div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Balance Due</div><div className="text-lg font-bold" style={{ color: 'var(--warning)' }}>{formatMoney(totalDue, currency)}</div></div>
          </>
        )}
      </div>

      {reportType === 'spend' && spendByDept.length > 0 && (
        <div className="surface-card p-5">
          <h2 className="text-sm font-bold mb-3">Committed PO Spend by Department</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={spendByDept}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="Department" fontSize={11} stroke="var(--text-muted)" />
                <YAxis fontSize={11} stroke="var(--text-muted)" />
                <Tooltip formatter={(val: number) => formatMoney(val, currency)} contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="Total" name="Committed PO Spend" fill="#4338ca" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {reportType === 'payables' && payableRows.length > 0 && (
        <div className="surface-card p-5">
          <h2 className="text-sm font-bold mb-3">Payable Balance Due by Invoice</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={payableRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="Invoice" fontSize={11} stroke="var(--text-muted)" />
                <YAxis fontSize={11} stroke="var(--text-muted)" />
                <Tooltip formatter={(val: number) => formatMoney(val, currency)} contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="Paid" name="Paid" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="BalanceDue" name="Balance Due" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {reportType === 'leadtime' && (
        <div className="surface-card p-5">
          <h2 className="text-sm font-bold mb-3">Average Quoted Lead Time (Days)</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={leadTimeRows.filter((r) => r.QuotesSubmitted > 0)}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis dataKey="Supplier" fontSize={11} stroke="var(--text-muted)" />
                <YAxis fontSize={11} stroke="var(--text-muted)" />
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="AvgLeadTimeDays" name="Avg Days" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="surface-card overflow-hidden">
        <div tabIndex={0} role="region" aria-label="Report data table" className="table-wrapper">
          <table className="procurex-table">
            <thead>
              <tr>
                {activeRows.length > 0 && Object.keys(activeRows[0]).map((h) => <th key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {activeRows.map((row, idx) => (
                <tr key={idx}>
                  {Object.entries(row).map(([k, v]) => (
                    <td key={k} className="text-xs">
                      {typeof v === 'number' && (k === 'Total' || k === 'Paid' || k === 'BalanceDue')
                        ? formatMoney(v, currency)
                        : String(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
