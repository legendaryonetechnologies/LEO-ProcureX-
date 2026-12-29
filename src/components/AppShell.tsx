import React, { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Building2,
  Scale,
  FileCheck2,
  PackageCheck,
  ReceiptIndianRupee,
  BarChart3,
  Settings,
  Menu,
  X,
  Search,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { ROLE_LIST } from '@/domain/permissions';
import { useProcureX } from '@/store/ProcureXContext';
import type { RoleId } from '@/types/procurement';

const NAV_GROUPS = [
  {
    title: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Procurement Flow',
    items: [
      { to: '/requisitions', label: '01 Requisitions & Depts', icon: ClipboardList },
      { to: '/suppliers', label: '02 Suppliers & RFQs', icon: Building2 },
      { to: '/comparisons', label: '03 Quote Comparison', icon: Scale },
      { to: '/orders', label: '04 Approvals & POs', icon: FileCheck2 },
      { to: '/receipts', label: '05 Receipt & Exceptions', icon: PackageCheck },
      { to: '/invoices', label: '06 Invoices & Ledger', icon: ReceiptIndianRupee },
    ],
  },
  {
    title: 'Insights & System',
    items: [
      { to: '/reports', label: 'Reports Centre', icon: BarChart3 },
      { to: '/settings', label: 'Settings & Roles', icon: Settings },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { state, activeRoleDef, setActiveRole, updateSettings, toast, dismissToast } = useProcureX();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const pendingReqs = state.requisitions.filter(
    (r) => r.status === 'Submitted' || r.status === 'Budget Review'
  ).length;
  const pendingPos = state.purchaseOrders.filter((p) => p.status === 'Pending Approval').length;
  const openExceptions = state.receipts.filter((r) => r.status === 'Partial / Exception').length;
  const invDiscrepancies = state.invoices.filter((i) => i.status === 'Discrepancy').length;

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: { label: string; sub: string; path: string; kind: string }[] = [];

    state.requisitions.forEach((r) => {
      if (r.refCode.toLowerCase().includes(q) || r.title.toLowerCase().includes(q) || r.itemService.toLowerCase().includes(q)) {
        results.push({ label: r.refCode, sub: r.title, path: `/requisitions?focus=${r.id}`, kind: 'Requisition' });
      }
    });
    state.suppliers.forEach((s) => {
      if (s.alias.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || s.location.toLowerCase().includes(q)) {
        results.push({ label: s.alias, sub: `${s.category} • ${s.location}`, path: `/suppliers?focus=${s.id}`, kind: 'Supplier' });
      }
    });
    state.rfqs.forEach((r) => {
      if (r.refCode.toLowerCase().includes(q) || r.title.toLowerCase().includes(q)) {
        results.push({ label: r.refCode, sub: r.title, path: `/comparisons?rfq=${r.id}`, kind: 'RFQ' });
      }
    });
    state.purchaseOrders.forEach((p) => {
      if (p.poCode.toLowerCase().includes(q) || p.itemDescription.toLowerCase().includes(q)) {
        results.push({ label: p.poCode, sub: p.itemDescription, path: `/orders?focus=${p.id}`, kind: 'PO' });
      }
    });
    state.receipts.forEach((r) => {
      if (r.grnCode.toLowerCase().includes(q) || r.deliveryRef.toLowerCase().includes(q)) {
        results.push({ label: r.grnCode, sub: r.lineDescription, path: `/receipts?focus=${r.id}`, kind: 'GRN' });
      }
    });
    state.invoices.forEach((i) => {
      if (i.invoiceRef.toLowerCase().includes(q)) {
        results.push({ label: i.invoiceRef, sub: `Status: ${i.status}`, path: `/invoices?focus=${i.id}`, kind: 'Invoice' });
      }
    });

    return results.slice(0, 8);
  }, [search, state]);

  const cycleTheme = () => {
    const order = ['system', 'light', 'dark'] as const;
    const next = order[(order.indexOf(state.settings.theme) + 1) % order.length];
    updateSettings({ theme: next });
  };

  const getBadgeCount = (to: string): number => {
    if (to === '/requisitions') return pendingReqs;
    if (to === '/orders') return pendingPos;
    if (to === '/receipts') return openExceptions;
    if (to === '/invoices') return invDiscrepancies;
    return 0;
  };

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 lg:hidden no-print"
          style={{ backgroundColor: 'rgba(8, 12, 23, 0.55)' }}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen shrink-0 flex flex-col border-r transition-all duration-200 ${
          collapsed ? 'lg:w-[72px]' : 'lg:w-64'
        } w-64 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="h-16 px-4 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <NavLink to="/" onClick={() => setMobileOpen(false)} className="min-w-0">
            <BrandLogo compact={collapsed} />
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-4" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              {!collapsed && (
                <div
                  className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {group.title}
                </div>
              )}
              {group.items.map(({ to, label, icon: Icon }) => {
                const badge = getBadgeCount(to);
                const isActive = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
                return (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? label : undefined}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors"
                    style={{
                      backgroundColor: isActive ? 'var(--brand-soft)' : 'transparent',
                      color: isActive ? 'var(--brand-text)' : 'var(--text-secondary)',
                    }}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-[17px] h-[17px] shrink-0" />
                      {!collapsed && <span className="truncate">{label}</span>}
                    </span>
                    {!collapsed && badge > 0 && (
                      <span
                        className="px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                        style={{
                          backgroundColor: to === '/invoices' ? 'var(--danger-soft)' : 'var(--mint-soft)',
                          color: to === '/invoices' ? 'var(--danger)' : 'var(--mint)',
                        }}
                      >
                        {badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Collapse + Demo Role Indicator */}
        <div className="p-2.5 border-t space-y-2 shrink-0" style={{ borderColor: 'var(--border-subtle)' }}>
          {!collapsed && (
            <div className="px-3 py-2 rounded-xl surface-subtle">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--mint)' }}>
                <ShieldCheck className="w-3.5 h-3.5" />
                Demo Session
              </div>
              <div className="text-xs font-semibold mt-0.5 truncate">{activeRoleDef.userName}</div>
              <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                {activeRoleDef.label}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex w-full items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium cursor-pointer"
            style={{ color: 'var(--text-secondary)', backgroundColor: 'var(--bg-surface-2)' }}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header
          className="no-print h-16 sticky top-0 z-20 px-4 lg:px-6 flex items-center justify-between gap-3 border-b backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-surface) 90%, transparent)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2.5 flex-1 min-w-0 max-w-lg relative">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Jump to PRQ, RFQ, supplier, PO, GRN or invoice…"
                aria-label="Global record search"
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface-2)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              {searchFocused && search.trim().length >= 2 && (
                <div
                  className="absolute left-0 right-0 mt-1.5 rounded-xl border shadow-xl z-30 overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  {searchResults.length === 0 ? (
                    <div className="p-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      No matching procurement records found.
                    </div>
                  ) : (
                    searchResults.map((res, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onMouseDown={() => {
                          navigate(res.path);
                          setSearch('');
                          setSearchFocused(false);
                        }}
                        className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 border-b last:border-b-0 cursor-pointer"
                        style={{ borderColor: 'var(--border-subtle)' }}
                        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-hover)')}
                        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold font-mono" style={{ color: 'var(--brand-text)' }}>
                            {res.label}
                          </div>
                          <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                            {res.sub}
                          </div>
                        </div>
                        <span
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--mint-soft)', color: 'var(--mint)' }}
                        >
                          {res.kind}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Simulated Role Switcher */}
            <label className="hidden md:flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              <span>Role:</span>
              <select
                value={state.activeRole}
                onChange={(e) => setActiveRole(e.target.value as RoleId)}
                aria-label="Switch demo role"
                className="text-xs font-semibold rounded-xl px-2.5 py-1.5 border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface-2)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                {ROLE_LIST.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={cycleTheme}
              title={`Theme: ${state.settings.theme} (click to switch)`}
              aria-label={`Switch theme (current: ${state.settings.theme})`}
              className="p-2 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              {state.settings.theme === 'dark' ? (
                <Moon className="w-4 h-4" />
              ) : state.settings.theme === 'light' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Monitor className="w-4 h-4" />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Open activity queue"
                className="relative p-2 rounded-xl border cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <Bell className="w-4 h-4" />
                {pendingReqs + pendingPos + openExceptions + invDiscrepancies > 0 && (
                  <span
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                    style={{ backgroundColor: 'var(--mint-solid)' }}
                  />
                )}
              </button>
              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setNotifOpen(false)} aria-hidden="true" />
                  <div
                    className="absolute right-0 mt-2 w-80 rounded-2xl border shadow-xl z-20 overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
                      <span className="text-xs font-bold uppercase tracking-wider">Audit Activity</span>
                      <button type="button" onClick={() => setNotifOpen(false)} className="text-xs cursor-pointer" style={{ color: 'var(--brand-text)' }}>
                        Close
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                      {state.activities.slice(0, 8).map((a) => (
                        <div key={a.id} className="px-4 py-2.5 text-xs">
                          <div>
                            <span className="font-semibold">{a.actor}</span> {a.action}{' '}
                            <span className="font-mono font-semibold" style={{ color: 'var(--brand-text)' }}>
                              {a.entityRef}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {a.timestamp}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1480px] w-full mx-auto">{children}</main>

        <footer
          className="no-print px-6 py-3 border-t text-[11px] flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          <span>
            <strong style={{ color: 'var(--text-secondary)' }}>LEO ProcureX</strong> • Product #142 • Frontend-only local demo (no real server, emails, or payments)
          </span>
          <span>Powered by Legendary One • Where Innovation Meets Excellence</span>
        </footer>
      </div>

      {/* Live Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs sm:text-sm font-medium"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor:
              toast.type === 'danger'
                ? 'var(--danger)'
                : toast.type === 'warning'
                  ? 'var(--warning)'
                  : toast.type === 'info'
                    ? 'var(--brand)'
                    : 'var(--mint-solid)',
            color: 'var(--text-primary)',
            boxShadow: 'var(--shadow-dialog)',
          }}
        >
          {toast.type === 'warning' || toast.type === 'danger' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: toast.type === 'danger' ? 'var(--danger)' : 'var(--warning)' }} />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: toast.type === 'info' ? 'var(--brand)' : 'var(--mint)' }} />
          )}
          <span>{toast.message}</span>
          <button type="button" onClick={dismissToast} aria-label="Dismiss" className="ml-1 opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
