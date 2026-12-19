import { DeliveryStatus } from '@prisma/client';
import {
  ACTIVE_DELIVERY_STATUSES,
  canTransition,
  previousStatusesFor,
} from './delivery-status';

describe('delivery status machine', () => {
  it('allows the expected forward workflow', () => {
    expect(canTransition(DeliveryStatus.CLAIMED, DeliveryStatus.PICKED_UP)).toBe(true);
    expect(canTransition(DeliveryStatus.PICKED_UP, DeliveryStatus.IN_TRANSIT)).toBe(true);
    expect(canTransition(DeliveryStatus.IN_TRANSIT, DeliveryStatus.DELIVERED)).toBe(true);
    expect(canTransition(DeliveryStatus.PICKED_UP, DeliveryStatus.DELIVERED)).toBe(true);
  });

  it('rejects skips and rewinds', () => {
    expect(canTransition(DeliveryStatus.AVAILABLE, DeliveryStatus.DELIVERED)).toBe(false);
    expect(canTransition(DeliveryStatus.CLAIMED, DeliveryStatus.DELIVERED)).toBe(false);
    expect(canTransition(DeliveryStatus.DELIVERED, DeliveryStatus.IN_TRANSIT)).toBe(false);
    expect(canTransition(DeliveryStatus.CANCELLED, DeliveryStatus.CLAIMED)).toBe(false);
  });

  it('allows cancellation only from non-terminal states', () => {
    expect(canTransition(DeliveryStatus.AVAILABLE, DeliveryStatus.CANCELLED)).toBe(true);
    expect(canTransition(DeliveryStatus.CLAIMED, DeliveryStatus.CANCELLED)).toBe(true);
    expect(canTransition(DeliveryStatus.IN_TRANSIT, DeliveryStatus.CANCELLED)).toBe(true);
    expect(canTransition(DeliveryStatus.DELIVERED, DeliveryStatus.CANCELLED)).toBe(false);
  });

  it('derives the previous statuses accepted by an atomic update', () => {
    expect(previousStatusesFor(DeliveryStatus.PICKED_UP)).toEqual([DeliveryStatus.CLAIMED]);
    expect(previousStatusesFor(DeliveryStatus.DELIVERED).sort()).toEqual(
      [DeliveryStatus.PICKED_UP, DeliveryStatus.IN_TRANSIT].sort(),
    );
    expect(previousStatusesFor(DeliveryStatus.CANCELLED)).toHaveLength(4);
  });

  it('classifies active delivery statuses', () => {
    expect(ACTIVE_DELIVERY_STATUSES).toContain(DeliveryStatus.CLAIMED);
    expect(ACTIVE_DELIVERY_STATUSES).not.toContain(DeliveryStatus.AVAILABLE);
  });
});
