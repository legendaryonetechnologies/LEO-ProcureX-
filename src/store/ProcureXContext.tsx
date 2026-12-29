import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_PROCUREX_STATE, SCHEMA_VERSION } from '@/data/seedData';
import { ROLES } from '@/domain/permissions';
import { calcInvoiceTotals, calcPoReceiptSummary, evaluateThreeWayMatch, round2, todayIso } from '@/domain/rules';
import type {
  ActivityLog,
  Department,
  InvoiceRecord,
  OrgSettings,
  PaymentEntry,
  POStatus,
  Priority,
  ProcureXState,
  PurchaseOrder,
  Receipt,
  Requisition,
  RequisitionStatus,
  RFQ,
  RFQStatus,
  RoleId,
  Supplier,
  SupplierQuote,
  ThemePreference,
  UnitType,
} from '@/types/procurement';

const STORAGE_KEY = 'leo-procurex-v2-store';
const COLOR_SCHEME_KEY = 'leo-procurex-color-scheme';

function applyThemeToMeta(theme: ThemePreference) {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', theme === 'system' ? 'light dark' : theme);
  }
  try {
    if (theme === 'system') localStorage.removeItem(COLOR_SCHEME_KEY);
    else localStorage.setItem(COLOR_SCHEME_KEY, theme);
  } catch {
    // Ignore restricted storage
  }
}

function nowTimestamp(): string {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
}

export function validateBackupState(raw: unknown): { valid: true; state: ProcureXState } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Backup file must contain a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const requiredArrays = ['departments', 'requisitions', 'suppliers', 'rfqs', 'quotes', 'purchaseOrders', 'receipts', 'invoices'];
  for (const key of requiredArrays) {
    if (!Array.isArray(obj[key])) {
      return { valid: false, error: `Missing or invalid collection: "${key}".` };
    }
  }
  if (!obj.settings || typeof obj.settings !== 'object') {
    return { valid: false, error: 'Missing "settings" configuration object.' };
  }
  return { valid: true, state: { ...(obj as unknown as ProcureXState), schemaVersion: SCHEMA_VERSION } };
}

function loadInitialState(): ProcureXState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_PROCUREX_STATE;
    const parsed = JSON.parse(raw);
    const check = validateBackupState(parsed);
    return check.valid ? check.state : INITIAL_PROCUREX_STATE;
  } catch {
    return INITIAL_PROCUREX_STATE;
  }
}

interface ToastState {
  message: string;
  type: 'success' | 'info' | 'warning' | 'danger';
}

interface ProcureXContextValue {
  state: ProcureXState;
  activeRoleDef: (typeof ROLES)[RoleId];
  toast: ToastState | null;
  dismissToast: () => void;
  showToast: (message: string, type?: ToastState['type']) => void;
  setActiveRole: (role: RoleId) => void;

  // Lookup helpers
  getDeptName: (id: string) => string;
  getSupplierAlias: (id: string) => string;
  getReqRef: (id: string) => string;
  getRfqRef: (id: string) => string;
  getPoCode: (id: string) => string;
  getGrnCode: (id: string) => string;

  // Departments
  upsertDepartment: (dept: Omit<Department, 'id'> & { id?: string }) => { ok: boolean; error?: string };

  // Requisitions
  createRequisition: (input: {
    title: string;
    departmentId: string;
    requesterName: string;
    itemService: string;
    specificationNote: string;
    qty: number;
    unit: UnitType;
    estimatedBudget: number;
    requiredDate: string;
    priority: Priority;
    notes?: string;
    submitImmediately?: boolean;
  }) => { ok: boolean; id?: string; error?: string };
  updateRequisition: (id: string, updates: Partial<Requisition>, revisionSummary: string) => void;
  transitionRequisition: (id: string, status: RequisitionStatus, note?: string) => void;

  // Suppliers & RFQs
  upsertSupplier: (input: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => { ok: boolean; error?: string };
  createRfq: (input: {
    requisitionId: string;
    title: string;
    requestedLine: string;
    qty: number;
    unit: UnitType;
    supplierIds: string[];
    dueDate: string;
    terms: string;
    notes?: string;
  }) => { ok: boolean; id?: string; error?: string };
  updateRfqStatus: (rfqId: string, status: RFQStatus) => void;

  // Quotes & Comparison
  createQuote: (input: {
    rfqId: string;
    supplierId: string;
    quoteLineSummary: string;
    qty: number;
    unitBasis: UnitType;
    unitPrice: number;
    deliveryDays: number;
    taxRatePct: number;
    fees: number;
    validityDate: string;
    manualSubmissionRef: string;
    notes: string;
  }) => { ok: boolean; id?: string; error?: string };
  selectWinningQuote: (quoteId: string) => { ok: boolean; error?: string };

  // Purchase Orders & Approvals
  createPoFromSelectedQuote: (rfqId: string, expectedDate: string) => { ok: boolean; id?: string; error?: string };
  decidePoApprovalStep: (poId: string, stepIndex: number, decision: 'Approved' | 'Rejected', comment?: string) => void;
  updatePoStatus: (poId: string, status: POStatus) => void;

  // Receipts & Exceptions
  createReceipt: (input: {
    poId: string;
    lineDescription: string;
    qtyReceived: number;
    qtyAccepted: number;
    qtyRejected: number;
    receiptDate: string;
    deliveryRef: string;
    discrepancyNote: string;
    reviewDecision: Receipt['reviewDecision'];
  }) => { ok: boolean; id?: string; error?: string };
  updateReceiptReview: (receiptId: string, decision: Receipt['reviewDecision'], note: string) => void;

  // Invoices & Supplier Ledger
  createInvoice: (input: {
    invoiceRef: string;
    poId: string;
    receiptId: string;
    qtyBilled: number;
    rateBilled: number;
    taxBilled: number;
    feesBilled: number;
    invoiceDate: string;
    dueDate: string;
    discrepancyNote?: string;
  }) => { ok: boolean; id?: string; error?: string };
  approveInvoice: (invoiceId: string, status: 'Approved' | 'Hold') => void;
  postPayment: (invoiceId: string, entry: Omit<PaymentEntry, 'id'>) => { ok: boolean; error?: string };
  voidInvoice: (invoiceId: string) => void;

  // Settings & Backup
  updateSettings: (partial: Partial<OrgSettings>) => void;
  restoreState: (next: ProcureXState) => void;
  resetDemoData: () => void;
}

const ProcureXContext = createContext<ProcureXContextValue | null>(null);

export function ProcureXProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ProcureXState>(loadInitialState);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    applyThemeToMeta(state.settings.theme);
  }, [state.settings.theme]);

  const showToast = useCallback((message: string, type: ToastState['type'] = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((c) => (c?.message === message ? null : c));
    }, 3400);
  }, []);

  const activeRoleDef = ROLES[state.activeRole];

  const appendActivity = useCallback(
    (
      prev: ProcureXState,
      action: string,
      entityType: string,
      entityId: string,
      entityRef: string,
      detail?: string
    ): ActivityLog[] => [
      {
        id: `ACT-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        timestamp: nowTimestamp(),
        actor: ROLES[prev.activeRole].userName,
        role: prev.activeRole,
        action,
        entityType,
        entityId,
        entityRef,
        detail,
      },
      ...prev.activities.slice(0, 49),
    ],
    []
  );

  const setActiveRole = useCallback(
    (role: RoleId) => {
      setState((prev) => ({ ...prev, activeRole: role }));
      showToast(`Switched demo role to ${ROLES[role].label} (simulated frontend permissions).`, 'info');
    },
    [showToast]
  );

  // Lookups
  const getDeptName = useCallback((id: string) => state.departments.find((d) => d.id === id)?.name ?? 'Unknown Dept', [state.departments]);
  const getSupplierAlias = useCallback((id: string) => state.suppliers.find((s) => s.id === id)?.alias ?? 'Unknown Supplier', [state.suppliers]);
  const getReqRef = useCallback((id: string) => state.requisitions.find((r) => r.id === id)?.refCode ?? id, [state.requisitions]);
  const getRfqRef = useCallback((id: string) => state.rfqs.find((r) => r.id === id)?.refCode ?? id, [state.rfqs]);
  const getPoCode = useCallback((id: string) => state.purchaseOrders.find((p) => p.id === id)?.poCode ?? id, [state.purchaseOrders]);
  const getGrnCode = useCallback((id: string) => state.receipts.find((r) => r.id === id)?.grnCode ?? id, [state.receipts]);

  // Departments
  const upsertDepartment = useCallback(
    (dept: Omit<Department, 'id'> & { id?: string }) => {
      if (!dept.name.trim() || !dept.code.trim()) {
        return { ok: false, error: 'Department name and code are required.' };
      }
      setState((prev) => {
        if (dept.id) {
          return {
            ...prev,
            departments: prev.departments.map((d) => (d.id === dept.id ? { ...d, ...dept } : d)),
            activities: appendActivity(prev, 'updated department', 'department', dept.id, dept.code),
          };
        }
        const id = `DEPT-${Date.now()}`;
        return {
          ...prev,
          departments: [...prev.departments, { ...dept, id }],
          activities: appendActivity(prev, 'created department', 'department', id, dept.code),
        };
      });
      showToast(`Department "${dept.name}" saved.`);
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  // Requisitions
  const createRequisition = useCallback<ProcureXContextValue['createRequisition']>(
    (input) => {
      if (!input.title.trim() || !input.itemService.trim() || input.qty <= 0 || input.estimatedBudget < 0) {
        return { ok: false, error: 'Please complete title, item/service, positive qty, and valid budget.' };
      }
      const id = `REQ-${String(state.requisitions.length + 1).padStart(3, '0')}-${Math.floor(Math.random() * 90 + 10)}`;
      const today = todayIso();
      setState((prev) => {
        const refCode = `${prev.settings.numbering.reqPrefix}-2026-${String(prev.requisitions.length + 1).padStart(3, '0')}`;
        const autoApproved = input.submitImmediately && input.estimatedBudget <= prev.settings.autoApproveLimit;
        const status: RequisitionStatus = input.submitImmediately
          ? autoApproved
            ? 'Approved'
            : 'Submitted'
          : 'Draft';
        const newReq: Requisition = {
          id,
          refCode,
          title: input.title.trim(),
          departmentId: input.departmentId,
          requesterName: input.requesterName.trim() || ROLES[prev.activeRole].userName,
          itemService: input.itemService.trim(),
          specificationNote: input.specificationNote.trim(),
          qty: input.qty,
          unit: input.unit,
          estimatedBudget: input.estimatedBudget,
          requiredDate: input.requiredDate,
          priority: input.priority,
          status,
          notes: input.notes?.trim(),
          createdAt: today,
          updatedAt: today,
          version: 1,
          revisions: [
            {
              version: 1,
              updatedAt: today,
              updatedBy: input.requesterName.trim() || ROLES[prev.activeRole].userName,
              summary: autoApproved ? 'Auto-approved under policy threshold' : `Created as ${status}`,
              snapshotAmount: input.estimatedBudget,
            },
          ],
        };
        return {
          ...prev,
          requisitions: [newReq, ...prev.requisitions],
          activities: appendActivity(prev, `created requisition (${status})`, 'requisition', id, refCode),
        };
      });
      showToast('Purchase requisition saved.');
      return { ok: true, id };
    },
    [appendActivity, showToast, state.requisitions.length]
  );

  const updateRequisition = useCallback(
    (id: string, updates: Partial<Requisition>, revisionSummary: string) => {
      const today = todayIso();
      setState((prev) => ({
        ...prev,
        requisitions: prev.requisitions.map((r) => {
          if (r.id !== id) return r;
          const nextVer = r.version + 1;
          return {
            ...r,
            ...updates,
            updatedAt: today,
            version: nextVer,
            revisions: [
              ...r.revisions,
              {
                version: nextVer,
                updatedAt: today,
                updatedBy: ROLES[prev.activeRole].userName,
                summary: revisionSummary,
                snapshotAmount: updates.estimatedBudget ?? r.estimatedBudget,
              },
            ],
          };
        }),
        activities: appendActivity(prev, 'updated requisition', 'requisition', id, getReqRef(id), revisionSummary),
      }));
      showToast('Requisition updated (new revision saved).');
    },
    [appendActivity, getReqRef, showToast]
  );

  const transitionRequisition = useCallback(
    (id: string, status: RequisitionStatus, note?: string) => {
      const today = todayIso();
      setState((prev) => {
        const target = prev.requisitions.find((r) => r.id === id);
        if (!target) return prev;
        return {
          ...prev,
          requisitions: prev.requisitions.map((r) =>
            r.id === id
              ? {
                  ...r,
                  status,
                  notes: note ?? r.notes,
                  updatedAt: today,
                  version: r.version + 1,
                  revisions: [
                    ...r.revisions,
                    {
                      version: r.version + 1,
                      updatedAt: today,
                      updatedBy: ROLES[prev.activeRole].userName,
                      summary: `Status changed to ${status}${note ? `: ${note}` : ''}`,
                      snapshotAmount: r.estimatedBudget,
                    },
                  ],
                }
              : r
          ),
          activities: appendActivity(prev, `moved requisition to ${status}`, 'requisition', id, target.refCode, note),
        };
      });
      showToast(`Requisition marked ${status}.`, status === 'Rejected' ? 'warning' : 'success');
    },
    [appendActivity, showToast]
  );

  // Suppliers & RFQs
  const upsertSupplier = useCallback(
    (input: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!input.alias.trim() || !input.code.trim()) {
        return { ok: false, error: 'Supplier alias and code are required.' };
      }
      const today = todayIso();
      setState((prev) => {
        if (input.id) {
          return {
            ...prev,
            suppliers: prev.suppliers.map((s) =>
              s.id === input.id ? { ...s, ...input, updatedAt: today } : s
            ),
            activities: appendActivity(prev, 'updated supplier', 'supplier', input.id, input.alias),
          };
        }
        const id = `SUP-${String(prev.suppliers.length + 1).padStart(2, '0')}`;
        return {
          ...prev,
          suppliers: [{ ...input, id, createdAt: today, updatedAt: today }, ...prev.suppliers],
          activities: appendActivity(prev, 'added supplier', 'supplier', id, input.alias),
        };
      });
      showToast(`Supplier "${input.alias}" saved.`);
      return { ok: true };
    },
    [appendActivity, showToast]
  );

  const createRfq = useCallback<ProcureXContextValue['createRfq']>(
    (input) => {
      if (!input.requisitionId || input.supplierIds.length === 0) {
        return { ok: false, error: 'Select a source requisition and at least one supplier.' };
      }
      const id = `RFQ-${String(state.rfqs.length + 1).padStart(3, '0')}-${Math.floor(Math.random() * 90 + 10)}`;
      const today = todayIso();
      setState((prev) => {
        const refCode = `${prev.settings.numbering.rfqPrefix}-2026-${String(prev.rfqs.length + 1).padStart(3, '0')}`;
        const newRfq: RFQ = {
          id,
          refCode,
          ...input,
          status: 'Issued',
          createdAt: today,
          updatedAt: today,
        };
        return {
          ...prev,
          rfqs: [newRfq, ...prev.rfqs],
          requisitions: prev.requisitions.map((r) =>
            r.id === input.requisitionId
              ? { ...r, status: 'RFQ Created', linkedRfqId: id, updatedAt: today }
              : r
          ),
          activities: appendActivity(
            prev,
            `created multi-supplier RFQ (${input.supplierIds.length} suppliers)`,
            'rfq',
            id,
            refCode
          ),
        };
      });
      showToast('Multi-supplier RFQ created (local demo record — no real emails sent).');
      return { ok: true, id };
    },
    [appendActivity, showToast, state.rfqs.length]
  );

  const updateRfqStatus = useCallback(
    (rfqId: string, status: RFQStatus) => {
      const today = todayIso();
      setState((prev) => {
        const rfq = prev.rfqs.find((r) => r.id === rfqId);
        return {
          ...prev,
          rfqs: prev.rfqs.map((r) => (r.id === rfqId ? { ...r, status, updatedAt: today } : r)),
          activities: appendActivity(prev, `set RFQ status to ${status}`, 'rfq', rfqId, rfq?.refCode ?? rfqId),
        };
      });
      showToast(`RFQ updated to ${status}.`);
    },
    [appendActivity, showToast]
  );

  // Quotes
  const createQuote = useCallback<ProcureXContextValue['createQuote']>(
    (input) => {
      if (input.qty <= 0 || input.unitPrice < 0 || input.deliveryDays < 0) {
        return { ok: false, error: 'Quantity must be > 0 and price/delivery days must be nonnegative.' };
      }
      const id = `QTN-${String(state.quotes.length + 1).padStart(3, '0')}-${Math.floor(Math.random() * 90 + 10)}`;
      const today = todayIso();
      setState((prev) => {
        const refCode = `${prev.settings.numbering.quotePrefix}-2026-${String(prev.quotes.length + 1).padStart(3, '0')}`;
        const newQuote: SupplierQuote = {
          id,
          refCode,
          ...input,
          status: 'Submitted',
          createdAt: today,
          updatedAt: today,
        };
        return {
          ...prev,
          quotes: [newQuote, ...prev.quotes],
          rfqs: prev.rfqs.map((r) =>
            r.id === input.rfqId && (r.status === 'Issued' || r.status === 'Collecting Quotes')
              ? { ...r, status: 'Evaluation', updatedAt: today }
              : r
          ),
          activities: appendActivity(prev, 'recorded manual supplier quote', 'quote', id, refCode),
        };
      });
      showToast('Supplier quote recorded for comparison.');
      return { ok: true, id };
    },
    [appendActivity, showToast, state.quotes.length]
  );

  const selectWinningQuote = useCallback(
    (quoteId: string) => {
      const quote = state.quotes.find((q) => q.id === quoteId);
      if (!quote) return { ok: false, error: 'Quote not found.' };
      const today = todayIso();
      setState((prev) => ({
        ...prev,
        quotes: prev.quotes.map((q) => {
          if (q.rfqId !== quote.rfqId) return q;
          return {
            ...q,
            status: q.id === quoteId ? 'Selected' : 'Declined',
            updatedAt: today,
          };
        }),
        rfqs: prev.rfqs.map((r) =>
          r.id === quote.rfqId
            ? { ...r, selectedQuoteId: quoteId, status: 'Awarded', updatedAt: today }
            : r
        ),
        activities: appendActivity(prev, 'manually selected winning quote', 'quote', quoteId, quote.refCode),
      }));
      showToast(`Quote ${quote.refCode} selected. Ready to create Purchase Order.`);
      return { ok: true };
    },
    [appendActivity, showToast, state.quotes]
  );

  // Purchase Orders
  const createPoFromSelectedQuote = useCallback<ProcureXContextValue['createPoFromSelectedQuote']>(
    (rfqId, expectedDate) => {
      const rfq = state.rfqs.find((r) => r.id === rfqId);
      if (!rfq || !rfq.selectedQuoteId) {
        return { ok: false, error: 'Please select a winning quote on this RFQ first.' };
      }
      if (rfq.linkedPoId) {
        return { ok: false, error: `PO already exists for this RFQ (${getPoCode(rfq.linkedPoId)}).` };
      }
      const quote = state.quotes.find((q) => q.id === rfq.selectedQuoteId);
      const req = state.requisitions.find((r) => r.id === rfq.requisitionId);
      const sup = quote ? state.suppliers.find((s) => s.id === quote.supplierId) : undefined;
      if (!quote || !req) return { ok: false, error: 'Missing linked quote or requisition.' };

      const id = `PO-${String(state.purchaseOrders.length + 1).padStart(3, '0')}-${Math.floor(Math.random() * 90 + 10)}`;
      const today = todayIso();
      const snapshotAmt = round2(quote.qty * quote.unitPrice * (1 + quote.taxRatePct / 100) + quote.fees);

      setState((prev) => {
        const poCode = `${prev.settings.numbering.poPrefix}-2026-${String(prev.purchaseOrders.length + 1).padStart(3, '0')}`;
        const newPo: PurchaseOrder = {
          id,
          poCode,
          requisitionId: req.id,
          rfqId: rfq.id,
          quoteId: quote.id,
          supplierId: quote.supplierId,
          departmentId: req.departmentId,
          itemDescription: rfq.requestedLine,
          orderedQty: quote.qty,
          unit: quote.unitBasis,
          unitPriceSnapshot: quote.unitPrice,
          taxRateSnapshot: quote.taxRatePct,
          feesSnapshot: quote.fees,
          expectedDate,
          paymentTerms: sup?.paymentTerms ?? 'Net 30',
          status: 'Pending Approval',
          approvalChain: [
            { role: 'department_approver', approverName: ROLES.department_approver.userName, status: 'Pending' },
            { role: 'purchasing_manager', approverName: ROLES.purchasing_manager.userName, status: 'Pending' },
          ],
          createdAt: today,
          updatedAt: today,
          version: 1,
          revisions: [
            {
              version: 1,
              updatedAt: today,
              updatedBy: ROLES[prev.activeRole].userName,
              summary: `Created from selected quote ${quote.refCode} (price snapshot locked)`,
              snapshotAmount: snapshotAmt,
            },
          ],
        };
        return {
          ...prev,
          purchaseOrders: [newPo, ...prev.purchaseOrders],
          rfqs: prev.rfqs.map((r) => (r.id === rfqId ? { ...r, linkedPoId: id, updatedAt: today } : r)),
          activities: appendActivity(prev, 'created Purchase Order from selected quote', 'po', id, poCode),
        };
      });
      showToast('Purchase Order created with locked price snapshot.');
      return { ok: true, id };
    },
    [appendActivity, getPoCode, showToast, state.purchaseOrders.length, state.quotes, state.requisitions, state.rfqs, state.suppliers]
  );

  const decidePoApprovalStep = useCallback(
    (poId: string, stepIndex: number, decision: 'Approved' | 'Rejected', comment?: string) => {
      const today = todayIso();
      setState((prev) => {
        const po = prev.purchaseOrders.find((p) => p.id === poId);
        if (!po) return prev;
        const updatedChain = po.approvalChain.map((step, idx) =>
          idx === stepIndex
            ? { ...step, status: decision, decidedAt: today, comment: comment?.trim() || undefined }
            : step
        );
        const anyRejected = updatedChain.some((s) => s.status === 'Rejected');
        const allApproved = updatedChain.every((s) => s.status === 'Approved');
        const nextStatus: POStatus = anyRejected ? 'Reversed' : allApproved ? 'Issued' : 'Pending Approval';
        return {
          ...prev,
          purchaseOrders: prev.purchaseOrders.map((p) =>
            p.id === poId
              ? {
                  ...p,
                  approvalChain: updatedChain,
                  status: nextStatus,
                  updatedAt: today,
                  version: p.version + 1,
                  revisions: [
                    ...p.revisions,
                    {
                      version: p.version + 1,
                      updatedAt: today,
                      updatedBy: ROLES[prev.activeRole].userName,
                      summary: `Approval step ${stepIndex + 1} ${decision}${nextStatus === 'Issued' ? ' — PO Issued' : ''}`,
                    },
                  ],
                }
              : p
          ),
          activities: appendActivity(
            prev,
            `${decision.toLowerCase()} PO approval step ${stepIndex + 1}`,
            'po',
            poId,
            po.poCode,
            comment
          ),
        };
      });
      showToast(`Approval step recorded (${decision}).`, decision === 'Rejected' ? 'warning' : 'success');
    },
    [appendActivity, showToast]
  );

  const updatePoStatus = useCallback(
    (poId: string, status: POStatus) => {
      const today = todayIso();
      setState((prev) => {
        const po = prev.purchaseOrders.find((p) => p.id === poId);
        return {
          ...prev,
          purchaseOrders: prev.purchaseOrders.map((p) =>
            p.id === poId ? { ...p, status, updatedAt: today } : p
          ),
          activities: appendActivity(prev, `updated PO status to ${status}`, 'po', poId, po?.poCode ?? poId),
        };
      });
      showToast(`PO status updated to ${status}.`);
    },
    [appendActivity, showToast]
  );

  // Receipts
  const createReceipt = useCallback<ProcureXContextValue['createReceipt']>(
    (input) => {
      const po = state.purchaseOrders.find((p) => p.id === input.poId);
      if (!po) return { ok: false, error: 'Linked Purchase Order not found.' };
      if (input.qtyReceived <= 0) return { ok: false, error: 'Quantity received must be greater than zero.' };
      if (input.qtyAccepted < 0 || input.qtyRejected < 0) {
        return { ok: false, error: 'Accepted and rejected quantities cannot be negative.' };
      }
      if (input.qtyAccepted + input.qtyRejected !== input.qtyReceived) {
        return { ok: false, error: 'Accepted + Rejected must equal Qty Received.' };
      }
      const summary = calcPoReceiptSummary(po, state.receipts);
      if (input.qtyAccepted > summary.outstandingQty) {
        return {
          ok: false,
          error: `Accepted qty (${input.qtyAccepted}) exceeds PO outstanding qty (${summary.outstandingQty}).`,
        };
      }

      const id = `GRN-${String(state.receipts.length + 1).padStart(3, '0')}-${Math.floor(Math.random() * 90 + 10)}`;
      const today = todayIso();
      const newAcceptedTotal = summary.totalAccepted + input.qtyAccepted;
      const nextPoStatus: POStatus = newAcceptedTotal >= po.orderedQty ? 'Received' : 'Partially Received';
      const status: Receipt['status'] =
        input.qtyRejected > 0 || newAcceptedTotal < po.orderedQty ? 'Partial / Exception' : 'Accepted';

      setState((prev) => {
        const grnCode = `${prev.settings.numbering.grnPrefix}-2026-${String(prev.receipts.length + 1).padStart(3, '0')}`;
        const newReceipt: Receipt = {
          id,
          grnCode,
          ...input,
          status,
          createdAt: today,
          updatedAt: today,
        };
        return {
          ...prev,
          receipts: [newReceipt, ...prev.receipts],
          purchaseOrders: prev.purchaseOrders.map((p) =>
            p.id === po.id ? { ...p, status: nextPoStatus, updatedAt: today } : p
          ),
          activities: appendActivity(
            prev,
            `recorded receipt (${input.qtyAccepted} accepted, ${input.qtyRejected} rejected)`,
            'receipt',
            id,
            grnCode
          ),
        };
      });
      showToast(`Goods Receipt recorded. PO updated to ${nextPoStatus}.`);
      return { ok: true, id };
    },
    [appendActivity, showToast, state.purchaseOrders, state.receipts]
  );

  const updateReceiptReview = useCallback(
    (receiptId: string, decision: Receipt['reviewDecision'], note: string) => {
      const today = todayIso();
      setState((prev) => {
        const r = prev.receipts.find((x) => x.id === receiptId);
        return {
          ...prev,
          receipts: prev.receipts.map((x) =>
            x.id === receiptId
              ? {
                  ...x,
                  reviewDecision: decision,
                  discrepancyNote: note || x.discrepancyNote,
                  status: decision === 'Accepted' ? 'Accepted' : decision === 'Return Requested' ? 'Returned' : x.status,
                  updatedAt: today,
                }
              : x
          ),
          activities: appendActivity(prev, `reviewed receipt: ${decision}`, 'receipt', receiptId, r?.grnCode ?? receiptId),
        };
      });
      showToast(`Receipt review saved (${decision}).`);
    },
    [appendActivity, showToast]
  );

  // Invoices
  const createInvoice = useCallback<ProcureXContextValue['createInvoice']>(
    (input) => {
      const po = state.purchaseOrders.find((p) => p.id === input.poId);
      if (!po) return { ok: false, error: 'Linked PO not found.' };
      if (!input.invoiceRef.trim()) return { ok: false, error: 'Invoice reference is required.' };
      if (state.invoices.some((i) => i.invoiceRef.toLowerCase() === input.invoiceRef.trim().toLowerCase())) {
        return { ok: false, error: 'Duplicate invoice reference detected.' };
      }
      const receipt = state.receipts.find((r) => r.id === input.receiptId);
      const id = `INV-${String(state.invoices.length + 1).padStart(3, '0')}-${Math.floor(Math.random() * 90 + 10)}`;
      const today = todayIso();
      const draftInv: InvoiceRecord = {
        id,
        invoiceRef: input.invoiceRef.trim(),
        poId: po.id,
        receiptId: input.receiptId,
        supplierId: po.supplierId,
        qtyBilled: input.qtyBilled,
        rateBilled: input.rateBilled,
        taxBilled: input.taxBilled,
        feesBilled: input.feesBilled,
        invoiceDate: input.invoiceDate,
        dueDate: input.dueDate,
        status: 'Pending Match',
        discrepancyNote: input.discrepancyNote ?? '',
        approvalStatus: 'Pending',
        payments: [],
        createdAt: today,
        updatedAt: today,
      };
      const match = evaluateThreeWayMatch(draftInv, po, receipt, state.settings.tolerancePct);
      draftInv.status = match.isMatched ? 'Matched' : 'Discrepancy';
      draftInv.approvalStatus = match.isMatched ? 'Pending' : 'Hold';
      if (!draftInv.discrepancyNote) {
        draftInv.discrepancyNote = match.isMatched
          ? 'Three-way match passed (PO, GRN, Invoice verified).'
          : match.reasons.join(' ');
      }

      setState((prev) => ({
        ...prev,
        invoices: [draftInv, ...prev.invoices],
        activities: appendActivity(
          prev,
          `logged invoice (${draftInv.status})`,
          'invoice',
          id,
          draftInv.invoiceRef
        ),
      }));
      showToast(`Invoice logged — ${draftInv.status}.`, match.isMatched ? 'success' : 'warning');
      return { ok: true, id };
    },
    [appendActivity, showToast, state.invoices, state.purchaseOrders, state.receipts, state.settings.tolerancePct]
  );

  const approveInvoice = useCallback(
    (invoiceId: string, status: 'Approved' | 'Hold') => {
      const today = todayIso();
      setState((prev) => {
        const inv = prev.invoices.find((i) => i.id === invoiceId);
        return {
          ...prev,
          invoices: prev.invoices.map((i) =>
            i.id === invoiceId
              ? {
                  ...i,
                  approvalStatus: status,
                  status: status === 'Approved' ? 'Approved for Payment' : 'Discrepancy',
                  updatedAt: today,
                }
              : i
          ),
          activities: appendActivity(prev, `set invoice approval to ${status}`, 'invoice', invoiceId, inv?.invoiceRef ?? invoiceId),
        };
      });
      showToast(`Invoice ${status === 'Approved' ? 'approved for payment' : 'placed on hold'}.`);
    },
    [appendActivity, showToast]
  );

  const postPayment = useCallback<ProcureXContextValue['postPayment']>(
    (invoiceId, entry) => {
      const inv = state.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      if (entry.amount <= 0) return { ok: false, error: 'Payment amount must be greater than zero.' };
      const totals = calcInvoiceTotals(inv);
      if (entry.amount > totals.balanceDue + 0.01) {
        return { ok: false, error: `Payment exceeds balance due (${totals.balanceDue.toFixed(2)}).` };
      }
      const today = todayIso();
      const newPay: PaymentEntry = { ...entry, id: `PAY-${Date.now()}` };
      const newBalance = Math.max(0, round2(totals.balanceDue - entry.amount));
      const nextStatus: InvoiceRecord['status'] = newBalance <= 0.01 ? 'Paid' : 'Partially Paid';

      setState((prev) => ({
        ...prev,
        invoices: prev.invoices.map((i) =>
          i.id === invoiceId
            ? { ...i, payments: [...i.payments, newPay], status: nextStatus, updatedAt: today }
            : i
        ),
        activities: appendActivity(
          prev,
          `recorded demo payment entry (${nextStatus})`,
          'invoice',
          invoiceId,
          inv.invoiceRef,
          entry.reference
        ),
      }));
      showToast('Demo payment entry recorded (local ledger only — no banking transaction).');
      return { ok: true };
    },
    [appendActivity, showToast, state.invoices]
  );

  const voidInvoice = useCallback(
    (invoiceId: string) => {
      const today = todayIso();
      setState((prev) => {
        const inv = prev.invoices.find((i) => i.id === invoiceId);
        return {
          ...prev,
          invoices: prev.invoices.map((i) => (i.id === invoiceId ? { ...i, status: 'Voided', updatedAt: today } : i)),
          activities: appendActivity(prev, 'voided invoice', 'invoice', invoiceId, inv?.invoiceRef ?? invoiceId),
        };
      });
      showToast('Invoice marked voided (audit record retained).', 'warning');
    },
    [appendActivity, showToast]
  );

  const updateSettings = useCallback(
    (partial: Partial<OrgSettings>) => {
      setState((prev) => ({ ...prev, settings: { ...prev.settings, ...partial } }));
      if (partial.theme) applyThemeToMeta(partial.theme);
      showToast('Settings saved.');
    },
    [showToast]
  );

  const restoreState = useCallback(
    (next: ProcureXState) => {
      setState(next);
      applyThemeToMeta(next.settings.theme);
      showToast('Backup restored successfully.');
    },
    [showToast]
  );

  const resetDemoData = useCallback(() => {
    setState(INITIAL_PROCUREX_STATE);
    applyThemeToMeta('system');
    showToast('Demo data reset to initial fixtures.', 'info');
  }, [showToast]);

  const value = useMemo<ProcureXContextValue>(
    () => ({
      state,
      activeRoleDef,
      toast,
      dismissToast: () => setToast(null),
      showToast,
      setActiveRole,
      getDeptName,
      getSupplierAlias,
      getReqRef,
      getRfqRef,
      getPoCode,
      getGrnCode,
      upsertDepartment,
      createRequisition,
      updateRequisition,
      transitionRequisition,
      upsertSupplier,
      createRfq,
      updateRfqStatus,
      createQuote,
      selectWinningQuote,
      createPoFromSelectedQuote,
      decidePoApprovalStep,
      updatePoStatus,
      createReceipt,
      updateReceiptReview,
      createInvoice,
      approveInvoice,
      postPayment,
      voidInvoice,
      updateSettings,
      restoreState,
      resetDemoData,
    }),
    [
      state,
      activeRoleDef,
      toast,
      showToast,
      setActiveRole,
      getDeptName,
      getSupplierAlias,
      getReqRef,
      getRfqRef,
      getPoCode,
      getGrnCode,
      upsertDepartment,
      createRequisition,
      updateRequisition,
      transitionRequisition,
      upsertSupplier,
      createRfq,
      updateRfqStatus,
      createQuote,
      selectWinningQuote,
      createPoFromSelectedQuote,
      decidePoApprovalStep,
      updatePoStatus,
      createReceipt,
      updateReceiptReview,
      createInvoice,
      approveInvoice,
      postPayment,
      voidInvoice,
      updateSettings,
      restoreState,
      resetDemoData,
    ]
  );

  return <ProcureXContext.Provider value={value}>{children}</ProcureXContext.Provider>;
}

export function useProcureX() {
  const ctx = useContext(ProcureXContext);
  if (!ctx) throw new Error('useProcureX must be used inside ProcureXProvider');
  return ctx;
}
