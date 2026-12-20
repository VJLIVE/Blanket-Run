import type { DeliveryStatus, RequestStatus } from './types';

export function requestStatusHint(status: RequestStatus): string {
  switch (status) {
    case 'PENDING':
      return 'Waiting for a collection centre to review it.';
    case 'APPROVED':
      return 'Reviewed. Supplies are being matched.';
    case 'ALLOCATED':
      return 'Supplies are set aside and being prepared.';
    case 'FULFILLED':
      return 'Received. This request is complete.';
    case 'REJECTED':
      return 'The network could not meet this request.';
    case 'CANCELLED':
      return 'This request was cancelled.';
  }
}

export function deliveryStatusHint(status: DeliveryStatus): string {
  switch (status) {
    case 'AVAILABLE':
      return 'Ready for a volunteer to collect.';
    case 'CLAIMED':
      return 'A volunteer has taken this delivery.';
    case 'PICKED_UP':
      return 'The supplies have been collected.';
    case 'IN_TRANSIT':
      return 'The volunteer is on the way.';
    case 'DELIVERED':
      return 'The shelter has received the supplies.';
    case 'CANCELLED':
      return 'This delivery was cancelled.';
  }
}
