import type { DeliveryStatus, ItemType, Priority, RequestStatus, Role } from './types';

export const ITEM_TYPES: ItemType[] = [
  'BLANKET',
  'JACKET',
  'SWEATER',
  'SLEEPING_BAG',
  'THERMAL_WEAR',
  'SOCKS',
  'GLOVES',
  'HAT',
  'OTHER',
];

const ITEM_LABELS: Record<ItemType, string> = {
  BLANKET: 'Blankets',
  JACKET: 'Jackets',
  SWEATER: 'Sweaters',
  SLEEPING_BAG: 'Sleeping bags',
  THERMAL_WEAR: 'Thermal wear',
  SOCKS: 'Socks',
  GLOVES: 'Gloves',
  HAT: 'Hats',
  OTHER: 'Other supplies',
};

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrator',
  COLLECTION_CENTRE: 'Collection centre',
  SHELTER: 'Shelter or community group',
  VOLUNTEER: 'Volunteer',
};

const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  PENDING: 'Waiting for review',
  APPROVED: 'Approved',
  ALLOCATED: 'Supplies confirmed',
  FULFILLED: 'Completed',
  REJECTED: 'Not approved',
  CANCELLED: 'Cancelled',
};

const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  AVAILABLE: 'Needs a volunteer',
  CLAIMED: 'Volunteer assigned',
  PICKED_UP: 'Collected',
  IN_TRANSIT: 'On the way',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: 'Low',
  NORMAL: 'Normal',
  HIGH: 'Urgent',
  CRITICAL: 'Very urgent',
};

export function itemLabel(itemType: ItemType): string {
  return ITEM_LABELS[itemType] ?? itemType;
}

export function roleLabel(role: Role): string {
  return ROLE_LABELS[role] ?? role;
}

export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function requestStatusLabel(status: RequestStatus): string {
  return REQUEST_STATUS_LABELS[status] ?? titleCase(status);
}

export function deliveryStatusLabel(status: DeliveryStatus): string {
  return DELIVERY_STATUS_LABELS[status] ?? titleCase(status);
}

export function priorityLabel(priority: Priority): string {
  return PRIORITY_LABELS[priority] ?? titleCase(priority);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-GB').format(value);
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDay(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(date);
}

export function relativeTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const diff = date.getTime() - Date.now();
  const abs = Math.abs(diff);
  const minutes = Math.round(abs / 60000);
  const rtf = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' });
  if (minutes < 60) return rtf.format(Math.round(diff / 60000), 'minute');
  const hours = Math.round(abs / 3600000);
  if (hours < 24) return rtf.format(Math.round(diff / 3600000), 'hour');
  const days = Math.round(abs / 86400000);
  if (days < 30) return rtf.format(Math.round(diff / 86400000), 'day');
  return formatDate(value);
}

export function relativeTimeCompact(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const minutes = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function itemsSummary(items: Array<{ itemType: ItemType; quantity: number }>): string {
  return items
    .map((item) => `${formatNumber(item.quantity)} ${itemLabel(item.itemType).toLowerCase()}`)
    .join(' · ');
}
