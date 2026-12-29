export type RoleId =
  | 'purchasing_manager'
  | 'requester'
  | 'buyer'
  | 'department_approver'
  | 'receiving_clerk'
  | 'accountant';

export type ThemePreference = 'system' | 'light' | 'dark';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type Priority = 'Low' | 'Medium' | 'High' | 'Urgent';
export type UnitType = 'Nos' | 'Set' | 'Box' | 'Kg' | 'Litre' | 'Meter' | 'Lot' | 'License';

export type RequisitionStatus =
  | 'Draft'
  | 'Submitted'
  | 'Budget Review'
  | 'Approved'
  | 'RFQ Created'
  | 'Rejected'
  | 'Cancelled'
  | 'Archived';

export type RFQStatus =
  | 'Draft'
  | 'Issued'
  | 'Collecting Quotes'
  | 'Evaluation'
  | 'Awarded'
  | 'Closed'
  | 'Archived';

export type QuoteStatus = 'Draft' | 'Submitted' | 'Shortlisted' | 'Selected' | 'Declined';

export type POStatus =
  | 'Pending Approval'
  | 'Approved'
  | 'Issued'
  | 'Partially Received'
  | 'Received'
  | 'Reversed'
  | 'Archived';

export type ReceiptStatus = 'Open' | 'Accepted' | 'Partial / Exception' | 'Returned' | 'Closed';

export type InvoiceStatus =
  | 'Pending Match'
  | 'Matched'
  | 'Discrepancy'
  | 'Approved for Payment'
  | 'Partially Paid'
  | 'Paid'
  | 'Voided';

export interface RevisionSnapshot {
  version: number;
  updatedAt: string;
  updatedBy: string;
  summary: string;
  snapshotAmount?: number;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  site: string;
  headName: string;
  allocatedBudget: number;
  active: boolean;
}

export interface Requisition {
  id: string;
  refCode: string;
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
  status: RequisitionStatus;
  notes?: string;
  linkedRfqId?: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  revisions: RevisionSnapshot[];
}

export interface Supplier {
  id: string;
  code: string;
  alias: string;
  legalName: string;
  category: string;
  contactLabel: string;
  contactPerson: string;
  phone: string;
  email: string;
  location: string;
  paymentTerms: string;
  gstLabel: string;
  active: boolean;
  rating: number;
  createdAt: string;
  updatedAt: string;
}

export interface RFQ {
  id: string;
  refCode: string;
  requisitionId: string;
  title: string;
  requestedLine: string;
  qty: number;
  unit: UnitType;
  supplierIds: string[];
  dueDate: string;
  terms: string;
  status: RFQStatus;
  selectedQuoteId?: string;
  linkedPoId?: string;
  createdAt: string;
  updatedAt: string;
  notes?: string;
}

export interface SupplierQuote {
  id: string;
  refCode: string;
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
  notes: string;
  status: QuoteStatus;
  manualSubmissionRef: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalStep {
  role: RoleId;
  approverName: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  decidedAt?: string;
  comment?: string;
}

export interface PurchaseOrder {
  id: string;
  poCode: string;
  requisitionId: string;
  rfqId: string;
  quoteId: string;
  supplierId: string;
  departmentId: string;
  itemDescription: string;
  orderedQty: number;
  unit: UnitType;
  unitPriceSnapshot: number;
  taxRateSnapshot: number;
  feesSnapshot: number;
  expectedDate: string;
  paymentTerms: string;
  status: POStatus;
  approvalChain: ApprovalStep[];
  createdAt: string;
  updatedAt: string;
  version: number;
  revisions: RevisionSnapshot[];
}

export interface Receipt {
  id: string;
  grnCode: string;
  poId: string;
  lineDescription: string;
  qtyReceived: number;
  qtyAccepted: number;
  qtyRejected: number;
  receiptDate: string;
  deliveryRef: string;
  discrepancyNote: string;
  reviewDecision: 'Pending Review' | 'Accepted' | 'Return Requested' | 'Credit Expected';
  status: ReceiptStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEntry {
  id: string;
  date: string;
  amount: number;
  method: string;
  reference: string;
  note?: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceRef: string;
  poId: string;
  receiptId: string;
  supplierId: string;
  qtyBilled: number;
  rateBilled: number;
  taxBilled: number;
  feesBilled: number;
  invoiceDate: string;
  dueDate: string;
  status: InvoiceStatus;
  discrepancyNote: string;
  approvalStatus: 'Pending' | 'Approved' | 'Hold';
  payments: PaymentEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  actor: string;
  role: RoleId;
  action: string;
  entityType: string;
  entityId: string;
  entityRef: string;
  detail?: string;
}

export interface NumberingFormats {
  reqPrefix: string;
  rfqPrefix: string;
  quotePrefix: string;
  poPrefix: string;
  grnPrefix: string;
  invPrefix: string;
}

export interface ScoringWeights {
  priceWeight: number;
  deliveryWeight: number;
  ratingWeight: number;
}

export interface OrgSettings {
  companyName: string;
  tagline: string;
  siteLocation: string;
  contactEmail: string;
  contactPhone: string;
  currency: CurrencyCode;
  dateFormat: 'DD/MM/YYYY' | 'YYYY-MM-DD';
  defaultTaxRate: number;
  autoApproveLimit: number;
  managerApprovalLimit: number;
  tolerancePct: number;
  workingHours: string;
  notificationsEnabled: boolean;
  invoiceFooterNote: string;
  theme: ThemePreference;
  numbering: NumberingFormats;
  scoringWeights: ScoringWeights;
}

export interface ProcureXState {
  schemaVersion: number;
  departments: Department[];
  requisitions: Requisition[];
  suppliers: Supplier[];
  rfqs: RFQ[];
  quotes: SupplierQuote[];
  purchaseOrders: PurchaseOrder[];
  receipts: Receipt[];
  invoices: InvoiceRecord[];
  activities: ActivityLog[];
  settings: OrgSettings;
  activeRole: RoleId;
}
