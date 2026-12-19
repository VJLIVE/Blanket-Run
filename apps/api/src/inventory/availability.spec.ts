import { availableQuantity, isLowStock } from './availability';

describe('inventory availability', () => {
  it('subtracts reservations from total stock', () => {
    expect(availableQuantity(40, 12)).toBe(28);
  });

  it('never reports negative availability', () => {
    expect(availableQuantity(10, 10)).toBe(0);
    expect(availableQuantity(10, 15)).toBe(0);
  });

  it('flags low stock at or below the threshold', () => {
    expect(isLowStock(20, 15, 5)).toBe(true);
    expect(isLowStock(20, 14, 5)).toBe(false);
    expect(isLowStock(20, 0, 10)).toBe(false);
  });
});
