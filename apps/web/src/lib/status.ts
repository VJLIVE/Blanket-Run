import type {
  DeliveryStatus,
  Priority,
  RequestStatus,
} from './types';

export type BadgeTone =
  | 'neutral'
  | 'pending'
  | 'approved'
  | 'allocated'
  | 'fulfilled'
  | 'rejected'
  | 'cancelled'
  | 'available'
  | 'claimed'
  | 'transit'
  | 'low'
  | 'normal'
  | 'high'
  | 'critical';

export function requestStatusTone(status: RequestStatus): BadgeTone {
  switch (status) {
    case 'PENDING':
      return 'pending';
    case 'APPROVED':
      return 'approved';
    case 'ALLOCATED':
      return 'allocated';
    case 'FULFILLED':
      return 'fulfilled';
    case 'REJECTED':
      return 'rejected';
    case 'CANCELLED':
      return 'cancelled';
  }
}

export function deliveryStatusTone(status: DeliveryStatus): BadgeTone {
  switch (status) {
    case 'AVAILABLE':
      return 'available';
    case 'CLAIMED':
      return 'claimed';
    case 'PICKED_UP':
      return 'approved';
    case 'IN_TRANSIT':
      return 'transit';
    case 'DELIVERED':
      return 'fulfilled';
    case 'CANCELLED':
      return 'cancelled';
  }
}

export function priorityTone(priority: Priority): BadgeTone {
  switch (priority) {
    case 'LOW':
      return 'low';
    case 'NORMAL':
      return 'normal';
    case 'HIGH':
      return 'high';
    case 'CRITICAL':
      return 'critical';
  }
}
