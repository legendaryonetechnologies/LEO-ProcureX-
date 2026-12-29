interface StatusBadgeProps {
  status: string;
}

const STYLE_MAP: Record<string, { bg: string; color: string; dot: string }> = {
  Approved: { bg: 'var(--success-soft)', color: 'var(--success)', dot: '#10b981' },
  'Approved for Payment': { bg: 'var(--success-soft)', color: 'var(--success)', dot: '#10b981' },
  Matched: { bg: 'var(--success-soft)', color: 'var(--success)', dot: '#10b981' },
  Paid: { bg: 'var(--success-soft)', color: 'var(--success)', dot: '#10b981' },
  Received: { bg: 'var(--success-soft)', color: 'var(--success)', dot: '#10b981' },
  Accepted: { bg: 'var(--success-soft)', color: 'var(--success)', dot: '#10b981' },
  Selected: { bg: 'var(--success-soft)', color: 'var(--success)', dot: '#10b981' },
  Awarded: { bg: 'var(--success-soft)', color: 'var(--success)', dot: '#10b981' },
  Active: { bg: 'var(--mint-soft)', color: 'var(--mint)', dot: '#10b981' },

  Issued: { bg: 'var(--brand-soft)', color: 'var(--brand-text)', dot: '#4f46e5' },
  'RFQ Created': { bg: 'var(--brand-soft)', color: 'var(--brand-text)', dot: '#4f46e5' },
  Shortlisted: { bg: 'var(--brand-soft)', color: 'var(--brand-text)', dot: '#4f46e5' },
  Submitted: { bg: 'var(--info-soft)', color: 'var(--info)', dot: '#0ea5e9' },
  'Collecting Quotes': { bg: 'var(--info-soft)', color: 'var(--info)', dot: '#0ea5e9' },
  Evaluation: { bg: 'var(--info-soft)', color: 'var(--info)', dot: '#0ea5e9' },
  Medium: { bg: 'var(--info-soft)', color: 'var(--info)', dot: '#0ea5e9' },
  Open: { bg: 'var(--info-soft)', color: 'var(--info)', dot: '#0ea5e9' },

  'Budget Review': { bg: 'var(--warning-soft)', color: 'var(--warning)', dot: '#f59e0b' },
  'Pending Approval': { bg: 'var(--warning-soft)', color: 'var(--warning)', dot: '#f59e0b' },
  'Pending Match': { bg: 'var(--warning-soft)', color: 'var(--warning)', dot: '#f59e0b' },
  'Partially Received': { bg: 'var(--warning-soft)', color: 'var(--warning)', dot: '#f59e0b' },
  'Partial / Exception': { bg: 'var(--warning-soft)', color: 'var(--warning)', dot: '#f59e0b' },
  'Partially Paid': { bg: 'var(--warning-soft)', color: 'var(--warning)', dot: '#f59e0b' },
  'Pending Review': { bg: 'var(--warning-soft)', color: 'var(--warning)', dot: '#f59e0b' },
  Pending: { bg: 'var(--warning-soft)', color: 'var(--warning)', dot: '#f59e0b' },
  Hold: { bg: 'var(--warning-soft)', color: 'var(--warning)', dot: '#f59e0b' },
  High: { bg: 'var(--warning-soft)', color: 'var(--warning)', dot: '#f59e0b' },

  Urgent: { bg: 'var(--danger-soft)', color: 'var(--danger)', dot: '#ef4444' },
  Rejected: { bg: 'var(--danger-soft)', color: 'var(--danger)', dot: '#ef4444' },
  Discrepancy: { bg: 'var(--danger-soft)', color: 'var(--danger)', dot: '#ef4444' },
  Returned: { bg: 'var(--danger-soft)', color: 'var(--danger)', dot: '#ef4444' },
  'Return Requested': { bg: 'var(--danger-soft)', color: 'var(--danger)', dot: '#ef4444' },
  Reversed: { bg: 'var(--danger-soft)', color: 'var(--danger)', dot: '#ef4444' },
  Declined: { bg: 'var(--danger-soft)', color: 'var(--danger)', dot: '#ef4444' },
  Voided: { bg: 'var(--danger-soft)', color: 'var(--danger)', dot: '#ef4444' },
  Cancelled: { bg: 'var(--danger-soft)', color: 'var(--danger)', dot: '#ef4444' },

  Draft: { bg: 'var(--bg-hover)', color: 'var(--text-secondary)', dot: '#64748b' },
  Low: { bg: 'var(--bg-hover)', color: 'var(--text-secondary)', dot: '#64748b' },
  Closed: { bg: 'var(--bg-hover)', color: 'var(--text-secondary)', dot: '#64748b' },
  Archived: { bg: 'var(--bg-hover)', color: 'var(--text-secondary)', dot: '#64748b' },
  Inactive: { bg: 'var(--bg-hover)', color: 'var(--text-secondary)', dot: '#64748b' },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const s = STYLE_MAP[status] ?? {
    bg: 'var(--bg-hover)',
    color: 'var(--text-secondary)',
    dot: '#64748b',
  };

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap"
      style={{ backgroundColor: s.bg, color: s.color }}
    >
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: s.dot }} />
      {status}
    </span>
  );
}
