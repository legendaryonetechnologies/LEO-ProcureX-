import React, { useState } from 'react';
import { Monitor, Sun, Moon, Download, Upload, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { ROLE_LIST } from '@/domain/permissions';
import { useProcureX, validateBackupState } from '@/store/ProcureXContext';
import type { CurrencyCode, ProcureXState, ThemePreference } from '@/types/procurement';

export function SettingsPage() {
  const { state, activeRoleDef, updateSettings, restoreState, resetDemoData, showToast } = useProcureX();
  const [companyName, setCompanyName] = useState(state.settings.companyName);
  const [siteLocation, setSiteLocation] = useState(state.settings.siteLocation);
  const [currency, setCurrency] = useState<CurrencyCode>(state.settings.currency);
  const [dateFormat, setDateFormat] = useState(state.settings.dateFormat);
  const [taxRate, setTaxRate] = useState(state.settings.defaultTaxRate);
  const [autoApproveLimit, setAutoApproveLimit] = useState(state.settings.autoApproveLimit);
  const [tolerancePct, setTolerancePct] = useState(state.settings.tolerancePct);
  const [priceWeight, setPriceWeight] = useState(state.settings.scoringWeights.priceWeight);
  const [deliveryWeight, setDeliveryWeight] = useState(state.settings.scoringWeights.deliveryWeight);
  const [ratingWeight, setRatingWeight] = useState(state.settings.scoringWeights.ratingWeight);

  const [pendingRestore, setPendingRestore] = useState<ProcureXState | null>(null);
  const [restoreError, setRestoreError] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      companyName: companyName.trim() || state.settings.companyName,
      siteLocation: siteLocation.trim(),
      currency,
      dateFormat,
      defaultTaxRate: Number(taxRate),
      autoApproveLimit: Number(autoApproveLimit),
      tolerancePct: Number(tolerancePct),
      scoringWeights: {
        priceWeight: Number(priceWeight),
        deliveryWeight: Number(deliveryWeight),
        ratingWeight: Number(ratingWeight),
      },
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leo-procurex-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSON backup downloaded.');
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreError('');
    setPendingRestore(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = validateBackupState(parsed);
        if (!res.valid) {
          setRestoreError(res.error);
        } else {
          setPendingRestore(res.state);
        }
      } catch {
        setRestoreError('Invalid JSON file. Existing data was not modified.');
      }
    };
    reader.readAsText(file);
  };

  const themes: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
    { value: 'system', label: 'System', icon: Monitor },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
  ];

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Settings, Rules & Role Matrix</h1>
        <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          All configuration and role controls are frontend-only local storage settings for demonstration.
        </p>
      </div>

      {/* Appearance */}
      <div className="surface-card p-5 space-y-3">
        <h2 className="text-sm font-bold">Theme Preference</h2>
        <div className="grid grid-cols-3 gap-3 max-w-md">
          {themes.map(({ value, label, icon: Icon }) => {
            const active = state.settings.theme === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => updateSettings({ theme: value })}
                className="p-3 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--brand-soft)' : 'var(--bg-surface-2)',
                  borderColor: active ? 'var(--brand)' : 'var(--border-subtle)',
                  color: active ? 'var(--brand-text)' : 'var(--text-primary)',
                }}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Business & Rules */}
      <form onSubmit={handleSave} className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Business Profile & Comparison Rules</h2>
          {!activeRoleDef.permissions.settingsManage && (
            <span className="text-[11px] font-semibold" style={{ color: 'var(--warning)' }}>
              Switch to Purchasing Manager to edit
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">Company Name</label>
            <input className="input-field" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Primary Site</label>
            <input className="input-field" value={siteLocation} onChange={(e) => setSiteLocation(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Default Currency (Demo)</label>
            <select className="input-field" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Date Format</label>
            <select className="input-field" value={dateFormat} onChange={(e) => setDateFormat(e.target.value as 'DD/MM/YYYY' | 'YYYY-MM-DD')}>
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Auto-Approve Requisition Limit</label>
            <input type="number" min={0} className="input-field" value={autoApproveLimit} onChange={(e) => setAutoApproveLimit(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">3-Way Match Tolerance (%)</label>
            <input type="number" min={0} step="0.5" className="input-field" value={tolerancePct} onChange={(e) => setTolerancePct(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Default Tax Rate (%)</label>
            <input type="number" min={0} step="0.5" className="input-field" value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} />
          </div>
        </div>
        <div className="p-3.5 rounded-xl surface-subtle space-y-2">
          <div className="text-xs font-bold">Quote Comparison Arithmetic Weights</div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] mb-1">Price Weight</label>
              <input type="number" min={0} className="input-field" value={priceWeight} onChange={(e) => setPriceWeight(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-[11px] mb-1">Delivery Weight</label>
              <input type="number" min={0} className="input-field" value={deliveryWeight} onChange={(e) => setDeliveryWeight(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-[11px] mb-1">Rating Weight</label>
              <input type="number" min={0} className="input-field" value={ratingWeight} onChange={(e) => setRatingWeight(Number(e.target.value))} />
            </div>
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={!activeRoleDef.permissions.settingsManage} className="btn-primary text-xs">
            <Save className="w-4 h-4" /> Save Configuration
          </button>
        </div>
      </form>

      {/* Role Permission Matrix */}
      <div className="surface-card overflow-hidden">
        <div className="px-5 py-3.5 border-b flex items-center gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <ShieldCheck className="w-4 h-4" style={{ color: 'var(--mint)' }} />
          <div>
            <h2 className="text-sm font-bold">Simulated Role Permission Matrix</h2>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Frontend-only demonstration permissions — not production authentication or security.
            </p>
          </div>
        </div>
        <div tabIndex={0} role="region" aria-label="Role permission matrix" className="table-wrapper">
          <table className="procurex-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Req Create</th>
                <th>Req Approve</th>
                <th>RFQs</th>
                <th>Award Quote</th>
                <th>PO Approve</th>
                <th>Receipts</th>
                <th>Invoices</th>
                <th>Payments</th>
                <th>Export</th>
                <th>Settings</th>
              </tr>
            </thead>
            <tbody>
              {ROLE_LIST.map((r) => (
                <tr key={r.id}>
                  <td className="font-semibold whitespace-nowrap">{r.label}</td>
                  {[
                    r.permissions.requisitionsCreate,
                    r.permissions.requisitionsApprove,
                    r.permissions.rfqsManage,
                    r.permissions.quotesSelect,
                    r.permissions.posApprove,
                    r.permissions.receiptsManage,
                    r.permissions.invoicesManage,
                    r.permissions.paymentsPost,
                    r.permissions.reportsExport,
                    r.permissions.settingsManage,
                  ].map((ok, i) => (
                    <td key={i} className="text-center font-bold" style={{ color: ok ? 'var(--mint)' : 'var(--text-muted)' }}>
                      {ok ? '✓' : '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Backup / Restore / Reset */}
      <div className="surface-card p-5 space-y-4">
        <h2 className="text-sm font-bold">Local Data Backup, Restore & Reset</h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={handleExportJson} className="btn-secondary text-xs">
            <Download className="w-4 h-4" /> Export JSON Backup
          </button>
          <label className="btn-secondary text-xs cursor-pointer">
            <Upload className="w-4 h-4" /> Import & Preview Backup
            <input type="file" accept="application/json" onChange={handleFilePick} className="sr-only" />
          </label>
          <button type="button" onClick={resetDemoData} className="btn-secondary text-xs" style={{ color: 'var(--danger)' }}>
            <RotateCcw className="w-4 h-4" /> Reset Demo Data
          </button>
        </div>

        {restoreError && (
          <div className="p-3 rounded-xl text-xs" style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}>
            {restoreError}
          </div>
        )}

        {pendingRestore && (
          <div className="p-4 rounded-xl border space-y-3 text-xs" style={{ backgroundColor: 'var(--mint-soft)', borderColor: 'var(--mint-solid)' }}>
            <div className="font-bold">Backup preview validated successfully:</div>
            <div>
              {pendingRestore.requisitions.length} requisitions • {pendingRestore.suppliers.length} suppliers •{' '}
              {pendingRestore.rfqs.length} RFQs • {pendingRestore.quotes.length} quotes •{' '}
              {pendingRestore.purchaseOrders.length} POs • {pendingRestore.receipts.length} GRNs •{' '}
              {pendingRestore.invoices.length} invoices
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  restoreState(pendingRestore);
                  setPendingRestore(null);
                }}
                className="btn-mint text-xs"
              >
                Confirm Restore
              </button>
              <button type="button" onClick={() => setPendingRestore(null)} className="btn-secondary text-xs">
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
