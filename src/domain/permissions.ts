import type { RoleId } from '@/types/procurement';

export interface RoleDefinition {
  id: RoleId;
  label: string;
  userName: string;
  shortDesc: string;
  permissions: {
    requisitionsCreate: boolean;
    requisitionsApprove: boolean;
    rfqsManage: boolean;
    quotesCompare: boolean;
    quotesSelect: boolean;
    posCreate: boolean;
    posApprove: boolean;
    receiptsManage: boolean;
    invoicesManage: boolean;
    paymentsPost: boolean;
    reportsExport: boolean;
    settingsManage: boolean;
    archiveRecords: boolean;
  };
}

export const ROLES: Record<RoleId, RoleDefinition> = {
  purchasing_manager: {
    id: 'purchasing_manager',
    label: 'Purchasing Manager',
    userName: 'Karthik Sundaram',
    shortDesc: 'Full procurement governance, approvals, configuration, and exports (Demo Admin).',
    permissions: {
      requisitionsCreate: true,
      requisitionsApprove: true,
      rfqsManage: true,
      quotesCompare: true,
      quotesSelect: true,
      posCreate: true,
      posApprove: true,
      receiptsManage: true,
      invoicesManage: true,
      paymentsPost: true,
      reportsExport: true,
      settingsManage: true,
      archiveRecords: true,
    },
  },
  requester: {
    id: 'requester',
    label: 'Requester',
    userName: 'Divya Natarajan',
    shortDesc: 'Raise and edit draft purchase requisitions and monitor delivery progress.',
    permissions: {
      requisitionsCreate: true,
      requisitionsApprove: false,
      rfqsManage: false,
      quotesCompare: true,
      quotesSelect: false,
      posCreate: false,
      posApprove: false,
      receiptsManage: false,
      invoicesManage: false,
      paymentsPost: false,
      reportsExport: false,
      settingsManage: false,
      archiveRecords: false,
    },
  },
  buyer: {
    id: 'buyer',
    label: 'Buyer',
    userName: 'Senthil Kumar',
    shortDesc: 'Manage suppliers, issue multi-supplier RFQs, record quotes, and prepare POs.',
    permissions: {
      requisitionsCreate: true,
      requisitionsApprove: false,
      rfqsManage: true,
      quotesCompare: true,
      quotesSelect: true,
      posCreate: true,
      posApprove: false,
      receiptsManage: false,
      invoicesManage: false,
      paymentsPost: false,
      reportsExport: true,
      settingsManage: false,
      archiveRecords: false,
    },
  },
  department_approver: {
    id: 'department_approver',
    label: 'Department Approver',
    userName: 'Meenakshi Iyer',
    shortDesc: 'Review departmental budgets, approve/reject requisitions and purchase orders.',
    permissions: {
      requisitionsCreate: false,
      requisitionsApprove: true,
      rfqsManage: false,
      quotesCompare: true,
      quotesSelect: true,
      posCreate: false,
      posApprove: true,
      receiptsManage: false,
      invoicesManage: false,
      paymentsPost: false,
      reportsExport: true,
      settingsManage: false,
      archiveRecords: false,
    },
  },
  receiving_clerk: {
    id: 'receiving_clerk',
    label: 'Receiving Clerk',
    userName: 'Aravind Raj',
    shortDesc: 'Record partial/full goods receipts, rejections, returns, and discrepancies.',
    permissions: {
      requisitionsCreate: false,
      requisitionsApprove: false,
      rfqsManage: false,
      quotesCompare: false,
      quotesSelect: false,
      posCreate: false,
      posApprove: false,
      receiptsManage: true,
      invoicesManage: false,
      paymentsPost: false,
      reportsExport: false,
      settingsManage: false,
      archiveRecords: false,
    },
  },
  accountant: {
    id: 'accountant',
    label: 'Accountant',
    userName: 'Priya Balasubramanian',
    shortDesc: 'Verify 3-way match, approve invoices, post demo payments, and export reports.',
    permissions: {
      requisitionsCreate: false,
      requisitionsApprove: false,
      rfqsManage: false,
      quotesCompare: true,
      quotesSelect: false,
      posCreate: false,
      posApprove: false,
      receiptsManage: false,
      invoicesManage: true,
      paymentsPost: true,
      reportsExport: true,
      settingsManage: false,
      archiveRecords: true,
    },
  },
};

export const ROLE_LIST = Object.values(ROLES);
