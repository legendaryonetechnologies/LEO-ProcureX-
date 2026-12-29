import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Eye, Check, X, ArrowRight, Archive, Building, RotateCcw } from 'lucide-react';
import { useProcureX } from '@/store/ProcureXContext';
import { formatDisplayDate, formatMoney, todayIso } from '@/domain/rules';
import { StatusBadge } from '@/components/StatusBadge';
import { Modal } from '@/components/Modal';
import type { Priority, Requisition, RequisitionStatus, UnitType } from '@/types/procurement';

const UNITS: UnitType[] = ['Nos', 'Set', 'Box', 'Kg', 'Litre', 'Meter', 'Lot', 'License'];

export function RequisitionsPage() {
  const {
    state,
    activeRoleDef,
    getDeptName,
    getRfqRef,
    createRequisition,
    transitionRequisition,
    upsertDepartment,
    showToast,
  } = useProcureX();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const currency = state.settings.currency;

  const [tab, setTab] = useState<'requisitions' | 'departments'>('requisitions');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | RequisitionStatus>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [deptOpen, setDeptOpen] = useState(false);
  const [selectedReq, setSelectedReq] = useState<Requisition | null>(null);

  useEffect(() => {
    const focusId = searchParams.get('focus');
    if (focusId) {
      const found = state.requisitions.find((r) => r.id === focusId);
      if (found) {
        setTab('requisitions');
        setSelectedReq(found);
      }
      searchParams.delete('focus');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, state.requisitions]);

  // Requisition form
  const [title, setTitle] = useState('');
  const [departmentId, setDepartmentId] = useState(state.departments[0]?.id ?? '');
  const [requesterName, setRequesterName] = useState(activeRoleDef.userName);
  const [itemService, setItemService] = useState('');
  const [specificationNote, setSpecificationNote] = useState('');
  const [qty, setQty] = useState(10);
  const [unit, setUnit] = useState<UnitType>('Nos');
  const [estimatedBudget, setEstimatedBudget] = useState(50000);
  const [requiredDate, setRequiredDate] = useState(todayIso());
  const [priority, setPriority] = useState<Priority>('Medium');
  const [formErr, setFormErr] = useState('');

  // Department form
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptSite, setDeptSite] = useState('Chennai – Guindy');
  const [deptHead, setDeptHead] = useState('');
  const [deptBudget, setDeptBudget] = useState(1000000);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.requisitions.filter((r) => {
      const okStatus = statusFilter === 'All' || r.status === statusFilter;
      const okQuery =
        !q ||
        r.refCode.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.itemService.toLowerCase().includes(q) ||
        r.requesterName.toLowerCase().includes(q) ||
        getDeptName(r.departmentId).toLowerCase().includes(q);
      return okStatus && okQuery;
    });
  }, [state.requisitions, statusFilter, search, getDeptName]);

  const handleCreateReq = (submitImmediately: boolean) => {
    const res = createRequisition({
      title,
      departmentId,
      requesterName,
      itemService,
      specificationNote,
      qty: Number(qty),
      unit,
      estimatedBudget: Number(estimatedBudget),
      requiredDate,
      priority,
      submitImmediately,
    });
    if (!res.ok) {
      setFormErr(res.error ?? 'Invalid requisition details.');
      return;
    }
    setFormErr('');
    setTitle('');
    setItemService('');
    setSpecificationNote('');
    setCreateOpen(false);
  };

  const handleSaveDept = (e: React.FormEvent) => {
    e.preventDefault();
    const res = upsertDepartment({
      code: deptCode.trim().toUpperCase(),
      name: deptName.trim(),
      site: deptSite.trim(),
      headName: deptHead.trim() || 'TBD',
      allocatedBudget: Math.max(0, Number(deptBudget)),
      active: true,
    });
    if (!res.ok) {
      showToast(res.error ?? 'Could not save department', 'danger');
      return;
    }
    setDeptCode('');
    setDeptName('');
    setDeptHead('');
    setDeptOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">01. Requisition & Department Registry</h1>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Structured source requests with department budget linkage, revisions, and approval workflow.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setDeptOpen(true)} className="btn-secondary text-xs">
            <Building className="w-4 h-4" />
            Add Department
          </button>
          <button
            type="button"
            disabled={!activeRoleDef.permissions.requisitionsCreate}
            onClick={() => {
              setRequesterName(activeRoleDef.userName);
              setCreateOpen(true);
            }}
            className="btn-primary text-xs"
          >
            <Plus className="w-4 h-4" />
            New Requisition
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b pb-2" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={() => setTab('requisitions')}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: tab === 'requisitions' ? 'var(--brand-soft)' : 'transparent',
            color: tab === 'requisitions' ? 'var(--brand-text)' : 'var(--text-secondary)',
          }}
        >
          Requisitions ({state.requisitions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('departments')}
          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: tab === 'departments' ? 'var(--brand-soft)' : 'transparent',
            color: tab === 'departments' ? 'var(--brand-text)' : 'var(--text-secondary)',
          }}
        >
          Department Registry ({state.departments.length})
        </button>
      </div>

      {tab === 'requisitions' ? (
        <>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by PRQ code, title, item, department, requester…"
              className="input-field max-w-sm"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | RequisitionStatus)}
              className="input-field max-w-[200px]"
            >
              <option value="All">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Submitted">Submitted</option>
              <option value="Budget Review">Budget Review</option>
              <option value="Approved">Approved</option>
              <option value="RFQ Created">RFQ Created</option>
              <option value="Rejected">Rejected</option>
              <option value="Archived">Archived</option>
            </select>
          </div>

          <div className="surface-card overflow-hidden">
            <div tabIndex={0} role="region" aria-label="Requisitions table" className="table-wrapper">
              <table className="procurex-table">
                <thead>
                  <tr>
                    <th>Ref ID</th>
                    <th>Requisition / Item</th>
                    <th>Department</th>
                    <th>Requester</th>
                    <th>Qty / Unit</th>
                    <th>Est. Budget</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Required</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="text-center py-8" style={{ color: 'var(--text-secondary)' }}>
                        No requisitions match your filters.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((r) => (
                      <tr key={r.id}>
                        <td className="font-mono text-xs font-bold whitespace-nowrap" style={{ color: 'var(--brand-text)' }}>
                          {r.refCode}
                        </td>
                        <td>
                          <div className="font-semibold">{r.title}</div>
                          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            {r.itemService}
                          </div>
                        </td>
                        <td className="text-xs">{getDeptName(r.departmentId)}</td>
                        <td className="text-xs">{r.requesterName}</td>
                        <td className="text-xs font-medium whitespace-nowrap">
                          {r.qty} {r.unit}
                        </td>
                        <td className="text-xs font-bold whitespace-nowrap">
                          {formatMoney(r.estimatedBudget, currency)}
                        </td>
                        <td>
                          <StatusBadge status={r.priority} />
                        </td>
                        <td>
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="text-xs whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                          {formatDisplayDate(r.requiredDate, state.settings.dateFormat)}
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedReq(r)}
                              className="p-1.5 rounded-lg cursor-pointer"
                              style={{ color: 'var(--text-secondary)' }}
                              title="View detail & revisions"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {(r.status === 'Submitted' || r.status === 'Budget Review') &&
                              activeRoleDef.permissions.requisitionsApprove && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => transitionRequisition(r.id, 'Approved', 'Approved by manager')}
                                    className="p-1.5 rounded-lg cursor-pointer"
                                    style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
                                    title="Approve"
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => transitionRequisition(r.id, 'Rejected', 'Rejected on review')}
                                    className="p-1.5 rounded-lg cursor-pointer"
                                    style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                                    title="Reject"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            {r.status === 'Draft' && (
                              <button
                                type="button"
                                onClick={() => transitionRequisition(r.id, 'Submitted', 'Submitted for budget review')}
                                className="px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                                style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-text)' }}
                              >
                                Submit
                              </button>
                            )}
                            {r.status === 'Approved' && (
                              <button
                                type="button"
                                onClick={() => navigate(`/suppliers?tab=rfqs&fromReq=${r.id}`)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                                style={{ backgroundColor: 'var(--mint-soft)', color: 'var(--mint)' }}
                              >
                                Create RFQ <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                            {r.status === 'Archived' ? (
                              <button
                                type="button"
                                onClick={() => transitionRequisition(r.id, 'Draft', 'Restored from archive')}
                                className="p-1.5 rounded-lg cursor-pointer"
                                style={{ color: 'var(--mint)' }}
                                title="Restore"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              activeRoleDef.permissions.archiveRecords &&
                              r.status !== 'RFQ Created' && (
                                <button
                                  type="button"
                                  onClick={() => transitionRequisition(r.id, 'Archived', 'Archived')}
                                  className="p-1.5 rounded-lg cursor-pointer"
                                  style={{ color: 'var(--text-muted)' }}
                                  title="Archive"
                                >
                                  <Archive className="w-3.5 h-3.5" />
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {state.departments.map((d) => {
            const deptReqCount = state.requisitions.filter((r) => r.departmentId === d.id).length;
            return (
              <div key={d.id} className="surface-card p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold" style={{ color: 'var(--brand-text)' }}>{d.code}</span>
                  <StatusBadge status={d.active ? 'Active' : 'Inactive'} />
                </div>
                <h3 className="text-base font-bold">{d.name}</h3>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Site: {d.site} • Head: {d.headName}
                </div>
                <div className="pt-2 border-t flex items-center justify-between text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span>Allocated Budget</span>
                  <span className="font-bold">{formatMoney(d.allocatedBudget, currency)}</span>
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {deptReqCount} linked requisition(s)
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Requisition Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Purchase Requisition" subtitle={`Auto-approved under ${formatMoney(state.settings.autoApproveLimit, currency)} when submitted.`}>
        <div className="space-y-4">
          {formErr && (
            <div className="p-2.5 rounded-lg text-xs font-medium" style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}>
              {formErr}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Requisition Title *</label>
            <input className="input-field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Hydraulic Seal Kit — Press #2" autoFocus />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Department *</label>
              <select className="input-field" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                {state.departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.site})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Requester Name *</label>
              <input className="input-field" value={requesterName} onChange={(e) => setRequesterName(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Item / Service *</label>
            <input className="input-field" value={itemService} onChange={(e) => setItemService(e.target.value)} placeholder="Exact item or service name" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Specification Note</label>
            <textarea className="input-field" rows={2} value={specificationNote} onChange={(e) => setSpecificationNote(e.target.value)} placeholder="Technical specs, tolerance, brand-equivalent notes…" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Quantity *</label>
              <input type="number" min={1} className="input-field" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Unit</label>
              <select className="input-field" value={unit} onChange={(e) => setUnit(e.target.value as UnitType)}>
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Est. Budget ({currency})</label>
              <input type="number" min={0} className="input-field" value={estimatedBudget} onChange={(e) => setEstimatedBudget(Number(e.target.value))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Required Date</label>
              <input type="date" className="input-field" value={requiredDate} onChange={(e) => setRequiredDate(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Priority</label>
              <select className="input-field" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
                <option>Urgent</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="button" className="btn-secondary" onClick={() => handleCreateReq(false)}>Save Draft</button>
            <button type="button" className="btn-primary" onClick={() => handleCreateReq(true)}>Save & Submit</button>
          </div>
        </div>
      </Modal>

      {/* Department Modal */}
      <Modal open={deptOpen} onClose={() => setDeptOpen(false)} title="Add Department">
        <form onSubmit={handleSaveDept} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Code *</label>
              <input className="input-field" value={deptCode} onChange={(e) => setDeptCode(e.target.value)} placeholder="e.g. RND" required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Allocated Budget ({currency})</label>
              <input type="number" min={0} className="input-field" value={deptBudget} onChange={(e) => setDeptBudget(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Department Name *</label>
            <input className="input-field" value={deptName} onChange={(e) => setDeptName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Site Location</label>
              <input className="input-field" value={deptSite} onChange={(e) => setDeptSite(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Department Head</label>
              <input className="input-field" value={deptHead} onChange={(e) => setDeptHead(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setDeptOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Save Department</button>
          </div>
        </form>
      </Modal>

      {/* Detail & Revision History Modal */}
      <Modal open={!!selectedReq} onClose={() => setSelectedReq(null)} title={selectedReq?.refCode ?? ''} subtitle={selectedReq?.title}>
        {selectedReq && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <StatusBadge status={selectedReq.status} />
              <StatusBadge status={selectedReq.priority} />
              {selectedReq.linkedRfqId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedReq(null);
                    navigate(`/comparisons?rfq=${selectedReq.linkedRfqId}`);
                  }}
                  className="text-xs font-mono px-2.5 py-0.5 rounded-full cursor-pointer"
                  style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-text)' }}
                >
                  Linked RFQ: {getRfqRef(selectedReq.linkedRfqId)} →
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl surface-subtle text-xs">
              <div><span style={{ color: 'var(--text-muted)' }}>Department:</span> <div className="font-semibold">{getDeptName(selectedReq.departmentId)}</div></div>
              <div><span style={{ color: 'var(--text-muted)' }}>Requester:</span> <div className="font-semibold">{selectedReq.requesterName}</div></div>
              <div><span style={{ color: 'var(--text-muted)' }}>Qty / Unit:</span> <div className="font-semibold">{selectedReq.qty} {selectedReq.unit}</div></div>
              <div><span style={{ color: 'var(--text-muted)' }}>Estimated Budget:</span> <div className="font-bold">{formatMoney(selectedReq.estimatedBudget, currency)}</div></div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-muted)' }}>Specification</div>
              <p className="text-xs p-3 rounded-xl surface-subtle">{selectedReq.specificationNote || 'No specification note entered.'}</p>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-muted)' }}>Revision History (v{selectedReq.version})</div>
              <div className="space-y-2">
                {selectedReq.revisions.map((rev) => (
                  <div key={rev.version} className="p-2.5 rounded-lg border text-xs flex justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div>
                      <span className="font-mono font-bold mr-2">v{rev.version}</span>
                      <span>{rev.summary}</span>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>{rev.updatedBy} • {rev.updatedAt}</div>
                    </div>
                    {rev.snapshotAmount !== undefined && <span className="font-semibold whitespace-nowrap">{formatMoney(rev.snapshotAmount, currency)}</span>}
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
