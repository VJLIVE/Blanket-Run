'use client';

import { Inbox } from 'lucide-react';
import type {
  AuditEvent,
  LowStockItem,
  RecentDelivery,
  RecentRequest,
} from '@/lib/types';
import {
  formatDate,
  itemLabel,
  relativeTimeCompact,
  roleLabel,
} from '@/lib/format';
import {
  DeliveryStatusPill,
  EmptyState,
  PriorityPill,
  RequestStatusPill,
} from '@/components/ui';

export function EventsList({ events }: { events: AuditEvent[] }) {
  if (events.length === 0) {
    return (
      <EmptyState
        compact
        title="No activity yet"
        description="Requests, deliveries and changes will appear here."
      />
    );
  }
  return (
    <ul className="divide-y divide-line">
      {events.map((event) => (
        <li key={event.id} className="grid grid-cols-[64px_1fr] gap-3 py-3 first:pt-0 last:pb-0">
          <span className="pt-0.5 text-label leading-4 text-subtle">
            {relativeTimeCompact(event.createdAt)}
          </span>
          <div className="min-w-0">
            <p className="text-meta leading-5 text-ink">{event.summary}</p>
            <p className="mt-0.5 text-label text-subtle">
              {event.actor?.fullName ?? 'Blanket Run'}
              {event.actor?.role ? ` · ${roleLabel(event.actor.role)}` : ''}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function LowStockList({
  items,
  showOrganisation = true,
}: {
  items: LowStockItem[];
  showOrganisation?: boolean;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        compact
        title="Nothing is running low"
        description="All supplies are above their alert level."
      />
    );
  }
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => {
        const available = Math.max(0, item.totalQuantity - item.reservedQuantity);
        return (
          <li key={item.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="text-meta font-medium text-ink">
                {itemLabel(item.itemType)}
                {item.variant ? <span className="font-normal text-subtle"> / {item.variant}</span> : null}
              </p>
              {showOrganisation ? (
                <p className="mt-0.5 truncate text-label text-subtle">{item.organisationName}</p>
              ) : null}
            </div>
            <div className="shrink-0 text-right">
              <p className="data-number text-body font-semibold text-vermilion-700">{available} left</p>
              <p className="text-label text-subtle">Alert at {item.lowStockThreshold}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function RecentDeliveriesTable({
  deliveries,
  emptyTitle = 'No deliveries in progress',
  emptyDescription = 'Deliveries appear here when supplies are confirmed for a shelter.',
}: {
  deliveries: RecentDelivery[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (deliveries.length === 0) {
    return (
      <EmptyState
        compact
        title={emptyTitle}
        description={emptyDescription}
        icon={<Inbox size={16} aria-hidden="true" />}
      />
    );
  }
  return (
    <>
      <ul className="divide-y divide-line md:hidden">
        {deliveries.map((delivery) => (
          <li key={delivery.id} className="py-3 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-meta font-medium text-ink">
                  {delivery.destinationOrganisation.name}
                </p>
                <p className="mt-0.5 text-label text-subtle">
                  From {delivery.pickupOrganisation.name}
                </p>
              </div>
              <DeliveryStatusPill status={delivery.status} />
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 text-label text-muted">
              <span>
                {delivery.allocation.quantity} ×{' '}
                {itemLabel(delivery.allocation.inventoryItem.itemType).toLowerCase()}
              </span>
              <span className="text-subtle">{relativeTimeCompact(delivery.updatedAt)}</span>
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[36rem] border-collapse">
          <thead>
            <tr>
              <th scope="col" className="table-heading">Going to</th>
              <th scope="col" className="table-heading">From</th>
              <th scope="col" className="table-heading">Items</th>
              <th scope="col" className="table-heading">Updated</th>
              <th scope="col" className="table-heading">Status</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.map((delivery) => (
              <tr key={delivery.id} className="border-b border-line last:border-0 hover:bg-surface/60">
                <td className="table-cell">
                  <span className="block text-meta font-medium text-ink">
                    {delivery.destinationOrganisation.name}
                  </span>
                  <span className="mt-0.5 block text-label text-subtle">
                    {delivery.destinationOrganisation.city}
                  </span>
                </td>
                <td className="table-cell">
                  <span className="block text-meta text-ink">
                    {delivery.pickupOrganisation.name}
                  </span>
                  <span className="mt-0.5 block text-label text-subtle">
                    {delivery.pickupOrganisation.city}
                  </span>
                </td>
                <td className="table-cell data-number text-meta text-muted">
                  {delivery.allocation.quantity} ×{' '}
                  {itemLabel(delivery.allocation.inventoryItem.itemType).toLowerCase()}
                </td>
                <td className="table-cell text-label text-subtle">
                  {relativeTimeCompact(delivery.updatedAt)}
                </td>
                <td className="table-cell">
                  <DeliveryStatusPill status={delivery.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function RecentRequestsTable({
  requests,
  showOrganisation = true,
  emptyTitle = 'No requests yet',
  emptyDescription = 'Shelter requests will appear here as they are sent.',
}: {
  requests: RecentRequest[];
  showOrganisation?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (requests.length === 0) {
    return (
      <EmptyState
        compact
        title={emptyTitle}
        description={emptyDescription}
        icon={<Inbox size={16} aria-hidden="true" />}
      />
    );
  }
  return (
    <>
      <ul className="divide-y divide-line md:hidden">
        {requests.map((request) => (
          <li key={request.id} className="py-3 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-meta font-medium text-ink">
                  {showOrganisation ? request.organisation.name : `Asked ${formatDate(request.createdAt)}`}
                </p>
                {showOrganisation ? (
                  <p className="mt-0.5 text-label text-subtle">{request.organisation.city}</p>
                ) : null}
              </div>
              <RequestStatusPill status={request.status} />
            </div>
            <div className="mt-2 flex items-start justify-between gap-3">
              <p className="text-label leading-5 text-muted">
                {request.items
                  .map((item) => `${item.quantity} ${itemLabel(item.itemType).toLowerCase()}`)
                  .join(', ')}
              </p>
              <PriorityPill priority={request.priority} />
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[36rem] border-collapse">
          <thead>
            <tr>
              <th scope="col" className="table-heading">
                {showOrganisation ? 'Shelter' : 'Asked'}
              </th>
              <th scope="col" className="table-heading">What they need</th>
              <th scope="col" className="table-heading">Urgency</th>
              <th scope="col" className="table-heading">Status</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((request) => (
              <tr key={request.id} className="border-b border-line last:border-0 hover:bg-surface/60">
                <td className="table-cell">
                  <span className="block text-meta font-medium text-ink">
                    {showOrganisation ? request.organisation.name : formatDate(request.createdAt)}
                  </span>
                  <span className="mt-0.5 block text-label text-subtle">
                    {showOrganisation ? request.organisation.city : request.reference}
                  </span>
                </td>
                <td className="table-cell text-meta text-muted">
                  {request.items
                    .map((item) => `${item.quantity} ${itemLabel(item.itemType).toLowerCase()}`)
                    .join(', ')}
                </td>
                <td className="table-cell">
                  <PriorityPill priority={request.priority} />
                </td>
                <td className="table-cell">
                  <RequestStatusPill status={request.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
