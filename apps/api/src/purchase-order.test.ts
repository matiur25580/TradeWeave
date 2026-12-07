import { describe, expect, it } from 'vitest';
import { calculatePurchaseOrderTotals, nextPurchaseOrderStatus } from './routes/purchase-order.routes.js';

describe('purchase order calculations', () => {
  it('rounds each line to currency minor units before summing', () => {
    expect(calculatePurchaseOrderTotals([
      { description: 'Widget A', quantity: 3, unitPrice: 10.105 },
      { description: 'Widget B', quantity: 2, unitPrice: 4.5 },
    ])).toMatchObject({ lines: [{ lineTotal: 30.32 }, { lineTotal: 9 }], subtotal: 39.32 });
  });
});

describe('purchase order lifecycle', () => {
  it('allows only the forward governed lifecycle', () => {
    expect(nextPurchaseOrderStatus('draft', 'submit')).toBe('submitted');
    expect(nextPurchaseOrderStatus('submitted', 'approve')).toBe('approved');
    expect(nextPurchaseOrderStatus('approved', 'issue')).toBe('issued');
    expect(nextPurchaseOrderStatus('issued', 'acknowledge')).toBe('acknowledged');
    expect(nextPurchaseOrderStatus('acknowledged', 'close')).toBe('closed');
  });
  it('rejects invalid or backwards transitions and permits cancellation only before close', () => {
    expect(nextPurchaseOrderStatus('draft', 'approve')).toBeNull();
    expect(nextPurchaseOrderStatus('issued', 'submit')).toBeNull();
    expect(nextPurchaseOrderStatus('closed', 'cancel')).toBeNull();
    expect(nextPurchaseOrderStatus('approved', 'cancel')).toBe('cancelled');
  });
});
