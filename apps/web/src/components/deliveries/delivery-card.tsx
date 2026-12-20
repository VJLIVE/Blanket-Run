'use client';

import { useState } from 'react';
import type { Delivery, DeliveryStatus } from '@/lib/types';
import { formatDateTime, itemLabel, relativeTimeCompact, deliveryStatusLabel } from '@/lib/format';
import { api, errorMessage } from '@/lib/api';
import { deliveryStatusHint } from '@/lib/status-copy';
import { useToast } from '@/components/toast';
import {
  Alert,
  Button,
  DeliveryStatusPill,
  PriorityPill,
  Textarea,
} from '@/components/ui';

const PROGRESS_ACTIONS: Partial<
  Record<DeliveryStatus, Array<{ target: 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED'; label: string }>>
> = {
  CLAIMED: [{ target: 'PICKED_UP', label: "I've collected it" }],
  PICKED_UP: [
    { target: 'IN_TRANSIT', label: "I'm on my way" },
    { target: 'DELIVERED', label: "I've delivered it" },
  ],
  IN_TRANSIT: [{ target: 'DELIVERED', label: "I've delivered it" }],
};

export function DeliveryCard({
  delivery,
  viewer,
  currentUserId,
  allowClaim = false,
  allowProgress = false,
  allowCancel = false,
  onChanged,
}: {
  delivery: Delivery;
  viewer: 'volunteer' | 'admin' | 'centre' | 'shelter';
  currentUserId?: string;
  allowClaim?: boolean;
  allowProgress?: boolean;
  allowCancel?: boolean;
  onChanged?: (delivery: Delivery) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelNote, setCancelNote] = useState('');

  const canClaim = allowClaim && viewer === 'volunteer' && delivery.status === 'AVAILABLE';
  const canProgress =
    allowProgress &&
    viewer === 'volunteer' &&
    delivery.claimedById === currentUserId &&
    Boolean(PROGRESS_ACTIONS[delivery.status]);
  const activeStatuses: DeliveryStatus[] = ['AVAILABLE', 'CLAIMED', 'PICKED_UP', 'IN_TRANSIT'];
  const canCancel = allowCancel && activeStatuses.includes(delivery.status);

  const claim = async () => {
    setError(null);
    setBusy('claim');
    try {
      const updated = await api.post<Delivery>(`/deliveries/${delivery.id}/claim`);
      toast.success('Delivery taken', 'The collection details are now in your delivery list.');
      onChanged?.(updated);
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast.error('Could not take this delivery', message);
    } finally {
      setBusy(null);
    }
  };

  const transition = async (target: 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED') => {
    setError(null);
    setBusy(target);
    try {
      const updated = await api.post<Delivery>(`/deliveries/${delivery.id}/status`, {
        status: target,
      });
      toast.success(
        target === 'DELIVERED' ? 'Delivery completed' : 'Delivery updated',
        target === 'DELIVERED'
          ? 'The shelter has been marked as receiving the supplies.'
          : 'Everyone involved can see the new status.',
      );
      onChanged?.(updated);
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast.error('Could not update this delivery', message);
    } finally {
      setBusy(null);
    }
  };

  const cancel = async () => {
    setError(null);
    setBusy('CANCELLED');
    try {
      const updated = await api.post<Delivery>(`/deliveries/${delivery.id}/status`, {
        status: 'CANCELLED',
        ...(cancelNote.trim() ? { note: cancelNote.trim() } : {}),
      });
      toast.success('Delivery cancelled', "The supplies have gone back to the centre's available supplies.");
      setCancelOpen(false);
      setCancelNote('');
      onChanged?.(updated);
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast.error('Could not cancel this delivery', message);
    } finally {
      setBusy(null);
    }
  };

  const actions = PROGRESS_ACTIONS[delivery.status] ?? [];

  return (
    <article className="rounded-surface border border-line bg-surface p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-title-sm font-bold leading-tight tracking-[-0.02em] text-forest-700">
              {delivery.destinationOrganisation.name}
            </h3>
            <DeliveryStatusPill status={delivery.status} />
            <PriorityPill priority={delivery.allocation.request.priority} />
          </div>
          <p className="mt-1 text-label text-subtle">
            {delivery.reference} ·{' '}
            {delivery.claimedBy ? delivery.claimedBy.fullName : 'No volunteer yet'}
          </p>
          <p className="mt-2 max-w-[52ch] text-meta leading-5 text-muted">
            {deliveryStatusHint(delivery.status)}
          </p>
        </div>
        <p className="text-label text-subtle">{relativeTimeCompact(delivery.updatedAt)}</p>
      </div>

      {error ? <Alert className="mt-4">{error}</Alert> : null}

      <div className="mt-4 grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="min-w-0">
          <p className="text-label font-medium text-muted">What to collect</p>
          <p className="mt-1 text-body font-medium text-ink">
            {delivery.allocation.quantity} ×{' '}
            {itemLabel(delivery.allocation.inventoryItem.itemType).toLowerCase()}
            {delivery.allocation.inventoryItem.variant ? (
              <span className="font-normal text-muted"> / {delivery.allocation.inventoryItem.variant}</span>
            ) : null}
          </p>
          {delivery.allocation.inventoryItem.description ? (
            <p className="mt-1 max-w-md text-label leading-5 text-muted">
              {delivery.allocation.inventoryItem.description}
            </p>
          ) : null}
        </div>

        <div className="grid min-w-0 gap-3 border-t border-line pt-3 sm:grid-cols-[1fr_auto_1fr] sm:items-start lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-label font-medium text-muted">Collect from</p>
            <p className="mt-1 text-meta font-medium text-ink">{delivery.pickupOrganisation.name}</p>
            <p className="mt-0.5 text-label leading-5 text-muted">
              {delivery.pickupOrganisation.addressLine1}
              {delivery.pickupOrganisation.addressLine2
                ? `, ${delivery.pickupOrganisation.addressLine2}`
                : ''}
              <br />
              {delivery.pickupOrganisation.city} {delivery.pickupOrganisation.postcode}
            </p>
            <p className="mt-1 text-micro text-subtle">{delivery.pickupOrganisation.contactPhone}</p>
          </div>
          <span aria-hidden="true" className="hidden pt-5 text-subtle sm:block">
            →
          </span>
          <div>
            <p className="text-label font-medium text-muted">Deliver to</p>
            <p className="mt-1 text-meta font-medium text-ink">{delivery.destinationOrganisation.name}</p>
            <p className="mt-0.5 text-label leading-5 text-muted">
              {delivery.destinationOrganisation.addressLine1}
              {delivery.destinationOrganisation.addressLine2
                ? `, ${delivery.destinationOrganisation.addressLine2}`
                : ''}
              <br />
              {delivery.destinationOrganisation.city} {delivery.destinationOrganisation.postcode}
            </p>
            <p className="mt-1 text-micro text-subtle">{delivery.destinationOrganisation.contactPhone}</p>
          </div>
        </div>
      </div>

      {delivery.status === 'CANCELLED' && delivery.cancellationReason ? (
        <p className="mt-4 border-t border-line pt-3 text-label text-vermilion-700">
          Cancelled: {delivery.cancellationReason}
        </p>
      ) : null}

      {cancelOpen ? (
        <div className="mt-4 rounded-control border border-vermilion-200 bg-vermilion-50 p-3">
          <label
            htmlFor={`cancel-${delivery.id}`}
            className="text-meta font-medium text-vermilion-800"
          >
            Reason for cancelling (optional)
          </label>
          <Textarea
            id={`cancel-${delivery.id}`}
            value={cancelNote}
            onChange={(event) => setCancelNote(event.target.value)}
            className="mt-1.5 min-h-16 border-vermilion-200 bg-surface text-sm"
            placeholder="Why is this delivery being cancelled?"
            maxLength={500}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="danger" size="sm" loading={busy === 'CANCELLED'} onClick={cancel}>
              Cancel delivery
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setCancelOpen(false)}>
              Keep it
            </Button>
          </div>
        </div>
      ) : null}

      {(canClaim || canProgress || canCancel) && !cancelOpen ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {canClaim ? (
            <Button variant="accent" size="sm" loading={busy === 'claim'} onClick={claim}>
              I can deliver this
            </Button>
          ) : null}
          {canProgress
            ? actions.map((action) => (
                <Button
                  key={action.target}
                  size="sm"
                  variant={action.target === 'DELIVERED' ? 'accent' : 'primary'}
                  loading={busy === action.target}
                  onClick={() => transition(action.target)}
                >
                  {action.label}
                </Button>
              ))
            : null}
          {canCancel ? (
            <Button variant="danger-outline" size="sm" onClick={() => setCancelOpen(true)}>
              Cancel delivery
            </Button>
          ) : null}
        </div>
      ) : null}

      <details className="group mt-3 border-t border-line pt-3">
        <summary className="min-h-11 cursor-pointer select-none rounded-control py-3 text-meta font-bold text-forest-700 hover:text-forest-600">
          Delivery history ({delivery.events.length})
        </summary>
        <ol className="mt-3 divide-y divide-line">
          {delivery.events.map((event) => (
            <li key={event.id} className="grid gap-1 py-2 sm:grid-cols-[120px_110px_1fr] sm:gap-3">
              <span className="data-number text-micro text-subtle">
                {formatDateTime(event.createdAt)}
              </span>
              <span className="text-label font-medium text-ink">
                {deliveryStatusLabel(event.status)}
              </span>
              <span className="text-label text-muted">
                {event.actor.fullName}
                {event.note ? ` / ${event.note}` : ''}
              </span>
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}
