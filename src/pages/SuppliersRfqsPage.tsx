import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Scale, Star, MapPin, Mail, Phone, Search, Power, Pencil } from 'lucide-react';
import { useProcureX } from '@/store/ProcureXContext';
import { formatDisplayDate, todayIso } from '@/domain/rules';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';
import type { RFQStatus, Supplier } from '@/types/procurement';

export function SuppliersRfqsPage() {
  const { state, activeRoleDef, getSupplierAlias, getReqRef, upsertSupplier, createRfq, updateRfqStatus, showToast } = useProcureX();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'rfqs' | 'suppliers'>(searchParams.get('tab') === 'rfqs' || searchParams.get('fromReq') ? 'rfqs' : 'suppliers');
  const [rfqOpen, setRfqOpen] = useState(Boolean(searchParams.get('fromReq')));
  const [supOpen, setSupOpen] = useState(false);
  const [editingSupId, setEditingSupId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [rfqStatusFilter, setRfqStatusFilter] = useState<'All' | RFQStatus>('All');
  const [catFilter, setCatFilter] = useState('All');

  // Focus from global search
  useEffect(() => {
    const focusId = searchParams.get('focus');
    if (focusId) {
      const sup = state.suppliers.find((s) => s.id === focusId);
      if (sup) {
        setTab('suppliers');
        setSearch(sup.alias);
      }
      searchParams.delete('focus');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, state.suppliers]);

  // RFQ form
  const approvedReqs = state.requisitions.filter((r) => r.status === 'Approved' || r.status === 'RFQ Created');
  const [reqId, setReqId] = useState(searchParams.get('fromReq') ?? approvedReqs[0]?.id ?? '');
  const [rfqTitle, setRfqTitle] = useState('');
  const [selectedSuppliers, setSelectedSuppliers] = useState<string[]>(state.suppliers.filter((s) => s.active).slice(0, 2).map((s) => s.id));
  const [dueDate, setDueDate] = useState(todayIso());
  const [terms, setTerms] = useState('Delivery DDP Chennai. Show unit price, GST, and freight separately. 30-day quote validity.');

  useEffect(() => {
    const r = state.requisitions.find((x) => x.id === reqId);
    if (r) setRfqTitle(`Multi-Supplier RFQ — ${r.title}`);
  }, [reqId, state.requisitions]);

  // Supplier form
  const [code, setCode] = useState('');
  const [alias, setAlias] = useState('');
  const [legalName, setLegalName] = useState('');
  const [category, setCategory] = useState('Machining & Tooling');
  const [contactLabel, setContactLabel] = useState('Sales Desk');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('+91 ');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('Chennai, Tamil Nadu');
  const [paymentTerms, setPaymentTerms] = useState('Net 30');
  const [rating, setRating] = useState(4.5);

  const categories = useMemo(
    () => Array.from(new Set(state.suppliers.map((s) => s.category))).sort(),
    [state.suppliers]
  );

  const filteredRfqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.rfqs.filter((r) => {
      const okStatus = rfqStatusFilter === 'All' || r.status === rfqStatusFilter;
      const okQuery =
        !q ||
        r.refCode.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.requestedLine.toLowerCase().includes(q) ||
        getReqRef(r.requisitionId).toLowerCase().includes(q);
      return okStatus && okQuery;
    });
  }, [state.rfqs, rfqStatusFilter, search, getReqRef]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.suppliers.filter((s) => {
      const okCat = catFilter === 'All' || s.category === catFilter;
      const okQuery =
        !q ||
        s.code.toLowerCase().includes(q) ||
        s.alias.toLowerCase().includes(q) ||
        s.legalName.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q);
      return okCat && okQuery;
    });
  }, [state.suppliers, catFilter, search]);

  const openAddSupplier = () => {
    setEditingSupId(null);
    setCode('');
    setAlias('');
    setLegalName('');
    setCategory('Machining & Tooling');
    setContactLabel('Sales Desk');
    setContactPerson('');
    setPhone('+91 ');
    setEmail('');
    setLocation('Chennai, Tamil Nadu');
    setPaymentTerms('Net 30');
    setRating(4.5);
    setSupOpen(true);
  };

  const openEditSupplier = (s: Supplier) => {
    setEditingSupId(s.id);
    setCode(s.code);
    setAlias(s.alias);
    setLegalName(s.legalName);
    setCategory(s.category);
    setContactLabel(s.contactLabel);
    setContactPerson(s.contactPerson);
    setPhone(s.phone);
    setEmail(s.email);
    setLocation(s.location);
    setPaymentTerms(s.paymentTerms);
    setRating(s.rating);
    setSupOpen(true);
  };

  const toggleSupplierActive = (s: Supplier) => {
    upsertSupplier({
      id: s.id,
      code: s.code,
      alias: s.alias,
      legalName: s.legalName,
      category: s.category,
      contactLabel: s.contactLabel,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      location: s.location,
      paymentTerms: s.paymentTerms,
      gstLabel: s.gstLabel,
      active: !s.active,
      rating: s.rating,
    });
  };

  const toggleSupplier = (id: string) => {
    setSelectedSuppliers((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreateRfq = (e: React.FormEvent) => {
    e.preventDefault();
    const req = state.requisitions.find((x) => x.id === reqId);
    if (!req) {
      showToast('Select a valid source requisition.', 'danger');
      return;
    }
    const res = createRfq({
      requisitionId: req.id,
      title: rfqTitle.trim() || `RFQ — ${req.title}`,
      requestedLine: req.itemService,
      qty: req.qty,
      unit: req.unit,
      supplierIds: selectedSuppliers,
      dueDate,
      terms,
    });
    if (!res.ok) {
      showToast(res.error ?? 'Could not create RFQ', 'danger');
      return;
    }
    setRfqOpen(false);
    setTab('rfqs');
  };

  const handleCreateSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    const res = upsertSupplier({
      id: editingSupId ?? undefined,
      code: code.trim().toUpperCase(),
      alias: alias.trim(),
      legalName: legalName.trim() || alias.trim(),
      category,
      contactLabel,
      contactPerson: contactPerson.trim() || 'Accounts Lead',
      phone,
      email,
      location,
      paymentTerms,
      gstLabel: 'Demo Entry',
      active: editingSupId ? state.suppliers.find((s) => s.id === editingSupId)?.active ?? true : true,
      rating: Math.min(5, Math.max(1, Number(rating) || 4.5)),
    });
    if (!res.ok) {
      showToast(res.error ?? 'Could not save supplier', 'danger');
      return;
    }
    setEditingSupId(null);
    setCode('');
    setAlias('');
    setLegalName('');
    setEmail('');
    setSupOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">02. Supplier Directory & Multi-Supplier RFQs</h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Manage supplier contacts and issue local RFQ records (demonstration only — no real emails sent).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!activeRoleDef.permissions.rfqsManage}
            onClick={openAddSupplier}
            className="btn-secondary text-xs"
          >
            <Plus className="w-4 h-4" />
            Add Supplier
          </button>
          <button
            type="button"
            disabled={!activeRoleDef.permissions.rfqsManage}
            onClick={() => setRfqOpen(true)}
            className="btn-primary text-xs"
          >
            <Plus className="w-4 h-4" />
            Create Multi-Supplier RFQ
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('rfqs')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: tab === 'rfqs' ? 'var(--brand-soft)' : 'transparent',
              color: tab === 'rfqs' ? 'var(--brand-text)' : 'var(--text-secondary)',
            }}
          >
            RFQs ({state.rfqs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('suppliers')}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: tab === 'suppliers' ? 'var(--brand-soft)' : 'transparent',
              color: tab === 'suppliers' ? 'var(--brand-text)' : 'var(--text-secondary)',
            }}
          >
            Suppliers ({state.suppliers.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'rfqs' ? 'Search RFQs…' : 'Search suppliers…'}
              className="input-field pl-8 py-1.5 text-xs w-48 sm:w-56"
            />
          </div>
          {tab === 'rfqs' ? (
            <select
              value={rfqStatusFilter}
              onChange={(e) => setRfqStatusFilter(e.target.value as 'All' | RFQStatus)}
              className="input-field py-1.5 text-xs w-auto"
              aria-label="Filter RFQs by status"
            >
              <option value="All">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Issued">Issued</option>
              <option value="Collecting Quotes">Collecting Quotes</option>
              <option value="Evaluation">Evaluation</option>
              <option value="Awarded">Awarded</option>
              <option value="Closed">Closed</option>
              <option value="Archived">Archived</option>
            </select>
          ) : (
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="input-field py-1.5 text-xs w-auto"
              aria-label="Filter suppliers by category"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {tab === 'rfqs' ? (
        <div className="surface-card overflow-hidden">
          <div tabIndex={0} role="region" aria-label="RFQ table" className="table-wrapper">
            <table className="procurex-table">
              <thead>
                <tr>
                  <th>RFQ ID</th>
                  <th>Source Req</th>
                  <th>Requested Line & Qty</th>
                  <th>Invited Suppliers</th>
                  <th>Quotes</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRfqs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
                      No RFQs match your search or status filter.
                    </td>
                  </tr>
                ) : (
                  filteredRfqs.map((rfq) => {
                    const qCount = state.quotes.filter((q) => q.rfqId === rfq.id).length;
                    return (
                      <tr key={rfq.id}>
                        <td className="font-mono text-xs font-bold" style={{ color: 'var(--brand-text)' }}>{rfq.refCode}</td>
                        <td className="font-mono text-xs">{getReqRef(rfq.requisitionId)}</td>
                        <td>
                          <div className="font-semibold">{rfq.title}</div>
                          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            {rfq.requestedLine} ({rfq.qty} {rfq.unit})
                          </div>
                        </td>
                        <td className="text-xs">
                          {rfq.supplierIds.map((sid) => getSupplierAlias(sid)).join(', ')}
                        </td>
                        <td className="text-xs font-bold">{qCount}</td>
                        <td className="text-xs whitespace-nowrap">{formatDisplayDate(rfq.dueDate, state.settings.dateFormat)}</td>
                        <td>
                          <div className="flex items-center gap-1.5">
                            <StatusBadge status={rfq.status} />
                            {activeRoleDef.permissions.rfqsManage && rfq.status !== 'Awarded' && rfq.status !== 'Archived' && (
                              <select
                                value={rfq.status}
                                onChange={(e) => updateRfqStatus(rfq.id, e.target.value as RFQStatus)}
                                className="text-[10px] rounded px-1 py-0.5 border"
                                style={{ backgroundColor: 'var(--bg-surface-2)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                                aria-label={`Update status for ${rfq.refCode}`}
                              >
                                <option value="Draft">Draft</option>
                                <option value="Issued">Issued</option>
                                <option value="Collecting Quotes">Collecting</option>
                                <option value="Evaluation">Evaluation</option>
                                <option value="Closed">Closed</option>
                              </select>
                            )}
                          </div>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => navigate(`/comparisons?rfq=${rfq.id}`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                            style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-text)' }}
                          >
                            <Scale className="w-3.5 h-3.5" /> Compare ({qCount})
                          </button>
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
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredSuppliers.length === 0 ? (
            <div className="col-span-full surface-card p-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              No suppliers match your search or category filter.
            </div>
          ) : (
            filteredSuppliers.map((s) => (
              <div key={s.id} className="surface-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {s.code} • {s.category}
                    </div>
                    <h3 className="text-base font-bold truncate mt-0.5">{s.alias}</h3>
                    <div className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>{s.legalName}</div>
                  </div>
                  <StatusBadge status={s.active ? 'Active' : 'Inactive'} />
                </div>

                <div className="flex items-center justify-between text-xs p-2.5 rounded-xl surface-subtle">
                  <span className="font-semibold flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {s.rating.toFixed(1)}
                  </span>
                  <span>{s.contactLabel}</span>
                  <span className="font-semibold">{s.paymentTerms}</span>
                </div>

                <div className="space-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <div className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 shrink-0" /> {s.location}</div>
                  <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{s.email}</span></div>
                  <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 shrink-0" /> {s.phone}</div>
                </div>

                {activeRoleDef.permissions.rfqsManage && (
                  <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => openEditSupplier(s)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                      style={{ backgroundColor: 'var(--bg-surface-2)', color: 'var(--text-secondary)' }}
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSupplierActive(s)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                      style={{
                        backgroundColor: s.active ? 'var(--danger-soft)' : 'var(--mint-soft)',
                        color: s.active ? 'var(--danger)' : 'var(--mint)',
                      }}
                    >
                      <Power className="w-3 h-3" /> {s.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Create RFQ Modal */}
      <Modal open={rfqOpen} onClose={() => setRfqOpen(false)} title="Create Multi-Supplier RFQ" subtitle="Links directly to a requisition. Simulated local RFQ record — no real emails sent.">
        <form onSubmit={handleCreateRfq} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Source Requisition *</label>
            <select className="input-field" value={reqId} onChange={(e) => setReqId(e.target.value)} required>
              {state.requisitions.filter((r) => r.status !== 'Rejected' && r.status !== 'Archived').map((r) => (
                <option key={r.id} value={r.id}>
                  {r.refCode} — {r.title} ({r.qty} {r.unit})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">RFQ Title *</label>
            <input className="input-field" value={rfqTitle} onChange={(e) => setRfqTitle(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Select Suppliers ({selectedSuppliers.length} selected)</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 rounded-xl surface-subtle">
              {state.suppliers.filter((s) => s.active).map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-xs p-1.5 rounded-lg cursor-pointer">
                  <input type="checkbox" checked={selectedSuppliers.includes(s.id)} onChange={() => toggleSupplier(s.id)} />
                  <span className="truncate font-medium">{s.alias}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Quote Due Date *</label>
            <input type="date" className="input-field" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Terms & Notes</label>
            <textarea className="input-field" rows={2} value={terms} onChange={(e) => setTerms(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setRfqOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Issue RFQ Record</button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Supplier Modal */}
      <Modal open={supOpen} onClose={() => setSupOpen(false)} title={editingSupId ? 'Edit Supplier' : 'Add Supplier'}>
        <form onSubmit={handleCreateSupplier} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Code *</label>
              <input className="input-field" value={code} onChange={(e) => setCode(e.target.value)} placeholder="S-CBE-09" required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select className="input-field" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option>Machining & Tooling</option>
                <option>Raw Materials</option>
                <option>IT & Networking</option>
                <option>QA & Testing</option>
                <option>Safety & Consumables</option>
                <option>Packaging & Logistics</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Supplier Alias *</label>
            <input className="input-field" value={alias} onChange={(e) => setAlias(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Legal Name</label>
            <input className="input-field" value={legalName} onChange={(e) => setLegalName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Contact Label</label>
              <select className="input-field" value={contactLabel} onChange={(e) => setContactLabel(e.target.value)}>
                <option>Sales Desk</option>
                <option>Key Accounts</option>
                <option>Dispatch & Quotes</option>
                <option>Accounts</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Contact Person</label>
              <input className="input-field" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input type="email" className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="quotes@example.com" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone</label>
              <input className="input-field" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Location</label>
              <input className="input-field" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Payment Terms</label>
              <select className="input-field" value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)}>
                <option>Net 15</option>
                <option>Net 30</option>
                <option>Net 45</option>
                <option>Net 60</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setSupOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Save Supplier</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
