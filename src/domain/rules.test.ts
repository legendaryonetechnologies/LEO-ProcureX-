import { describe, expect, it } from 'vitest';
import {
  calcInvoiceTotals,
  calcPoReceiptSummary,
  calcPoTotals,
  calcQuoteTotals,
  evaluateThreeWayMatch,
  scoreQuotesForRfq,
} from './rules';
import { INITIAL_PROCUREX_STATE } from '@/data/seedData';
import { validateBackupState } from '@/store/ProcureXContext';

describe('LEO ProcureX domain rules', () => {
  it('calculates quote totals and normalized unit cost deterministically', () => {
    const quote = INITIAL_PROCUREX_STATE.quotes[0]; // 200 * 410 = 82000; 18% tax = 14760; fees = 1200 -> 97960
    const res = calcQuoteTotals(quote);
    expect(res.subtotal).toBe(82000);
    expect(res.taxAmount).toBe(14760);
    expect(res.total).toBe(97960);
    expect(res.normalizedUnitCost).toBe(489.8);
  });

  it('scores quotes transparently with configured weights', () => {
    const rfqQuotes = INITIAL_PROCUREX_STATE.quotes.filter((q) => q.rfqId === 'RFQ-001');
    const scores = scoreQuotesForRfq(
      rfqQuotes,
      INITIAL_PROCUREX_STATE.suppliers,
      INITIAL_PROCUREX_STATE.settings.scoringWeights
    );
    expect(scores['QTN-001'].isLowestPrice).toBe(true);
    expect(scores['QTN-002'].isFastestDelivery).toBe(true);
    expect(scores['QTN-001'].compositeScore).toBeGreaterThan(0);
    expect(scores['QTN-001'].compositeScore).toBeLessThanOrEqual(100);
  });

  it('calculates PO totals and partial receipt outstanding quantities', () => {
    const po = INITIAL_PROCUREX_STATE.purchaseOrders[0]; // 200 ordered
    const totals = calcPoTotals(po);
    expect(totals.total).toBe(97960);

    const rec = calcPoReceiptSummary(po, INITIAL_PROCUREX_STATE.receipts);
    expect(rec.totalAccepted).toBe(140);
    expect(rec.totalRejected).toBe(10);
    expect(rec.outstandingQty).toBe(60);
  });

  it('flags 3-way match discrepancy when billed qty exceeds accepted GRN qty', () => {
    const inv = INITIAL_PROCUREX_STATE.invoices[0]; // billed 150 vs 140 accepted
    const po = INITIAL_PROCUREX_STATE.purchaseOrders[0];
    const receipt = INITIAL_PROCUREX_STATE.receipts[0];
    const match = evaluateThreeWayMatch(inv, po, receipt, 2);
    expect(match.isMatched).toBe(false);
    expect(match.qtyVariance).toBe(10);
  });

  it('passes 3-way match and computes paid balance on matched invoice', () => {
    const inv = INITIAL_PROCUREX_STATE.invoices[1]; // INV-DEC-3341 paid in full
    const po = INITIAL_PROCUREX_STATE.purchaseOrders[2];
    const receipt = INITIAL_PROCUREX_STATE.receipts[1];
    const match = evaluateThreeWayMatch(inv, po, receipt, 2);
    expect(match.isMatched).toBe(true);
    const totals = calcInvoiceTotals(inv);
    expect(totals.balanceDue).toBe(0);
  });

  it('rejects invalid backup JSON without required collections', () => {
    expect(validateBackupState({ foo: 'bar' }).valid).toBe(false);
    expect(validateBackupState(INITIAL_PROCUREX_STATE).valid).toBe(true);
  });
});
