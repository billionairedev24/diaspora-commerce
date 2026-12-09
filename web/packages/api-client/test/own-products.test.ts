import { describe, expect, it } from 'vitest';

import { offerBlocker, productNeedsExpiry, receiptBody, validateOwnReceipt, variantLabel } from '../src/own-products';

const today = '2026-12-01';
const ok = { atin: 'ATEGUSI001', nodeId: 'HOU-FC', qty: 24, lotNo: 'L-2026-11', expDate: '2027-11-01' };

describe('AfroTransact products rules', () => {
  it('words a variant by its options, the ATIN when it has none', () => {
    expect(variantLabel({ atin: 'AT1', options: { colour: 'Red', size: 'M' } })).toBe('Red / M');
    expect(variantLabel({ atin: 'AT1', options: {} })).toBe('AT1');
    expect(variantLabel({ atin: 'AT1', options: null })).toBe('AT1');
  });

  it('asks for an expiry date on food and perishables only', () => {
    expect(productNeedsExpiry({ productType: 'grocery' })).toBe(true);
    expect(productNeedsExpiry({ productType: 'Perishable' })).toBe(true);
    expect(productNeedsExpiry({ productType: 'body_butter' })).toBe(false);
    expect(productNeedsExpiry(null)).toBe(false);
    expect(validateOwnReceipt({ ...ok, expDate: undefined }, true, today).expDate).toMatch(/expiry/);
    expect(validateOwnReceipt({ ...ok, expDate: undefined }, false, today)).toEqual({});
  });

  it('checks the receipt the way inventory does', () => {
    expect(validateOwnReceipt(ok, true, today)).toEqual({});
    const e = validateOwnReceipt({ atin: '', nodeId: '', qty: 0, lotNo: ' bad lot', expDate: '2026-11-30', mfgDate: '2026-12-02' }, true, today);
    expect(Object.keys(e).sort()).toEqual(['atin', 'expDate', 'lotNo', 'mfgDate', 'nodeId', 'qty']);
    expect(validateOwnReceipt({ ...ok, qty: 2.5 }, true, today).qty).toBeDefined();
    expect(validateOwnReceipt({ ...ok, mfgDate: '2027-12-01' }, true, today).mfgDate).toBeDefined();
    expect(validateOwnReceipt({ ...ok, unitCostMinor: -1 }, true, today).unitCost).toBeDefined();
  });

  it('builds one receipt line under the variant ATIN, with no owner (the BFF forces AfroTransact Retail)', () => {
    const b = receiptBody({ ...ok, unitCostMinor: 450 }, 'key-1');
    expect(b).toEqual({ receiptRef: 'key-1', nodeId: 'HOU-FC', lines: [{ sku: 'ATEGUSI001', lotNo: 'L-2026-11', qtyGood: 24, qtyDamaged: 0, currency: 'USD', unitLandedCostMinor: 450, expDate: '2027-11-01' }] });
    expect(b).not.toHaveProperty('ownerOrg');
  });

  it('says why an offer cannot be bought yet', () => {
    const live = { status: 'ACTIVE', heldReason: null, availableQty: 5, productLive: true };
    expect(offerBlocker(live)).toBeNull();
    expect(offerBlocker({ ...live, availableQty: 0 })).toBe('No stock');
    expect(offerBlocker({ ...live, status: 'TAX_HELD', heldReason: 'TAX_PENDING_REVIEW' })).toBe('Waiting for tax review');
    expect(offerBlocker({ ...live, status: 'PAUSED' })).toBe('Paused');
    expect(offerBlocker({ ...live, productLive: false })).toBe('Product not live yet');
  });
});
