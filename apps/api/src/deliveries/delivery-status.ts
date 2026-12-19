import { DeliveryStatus } from '@prisma/client';

export const DELIVERY_TRANSITIONS: Record<DeliveryStatus, DeliveryStatus[]> = {
  AVAILABLE: ['CANCELLED'],
  CLAIMED: ['PICKED_UP', 'CANCELLED'],
  PICKED_UP: ['IN_TRANSIT', 'DELIVERED', 'CANCELLED'],
  IN_TRANSIT: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransition(from: DeliveryStatus, to: DeliveryStatus): boolean {
  return DELIVERY_TRANSITIONS[from]?.includes(to) ?? false;
}

export function previousStatusesFor(target: DeliveryStatus): DeliveryStatus[] {
  return (Object.keys(DELIVERY_TRANSITIONS) as DeliveryStatus[]).filter((status) =>
    DELIVERY_TRANSITIONS[status].includes(target),
  );
}

export const ACTIVE_DELIVERY_STATUSES: DeliveryStatus[] = ['CLAIMED', 'PICKED_UP', 'IN_TRANSIT'];
