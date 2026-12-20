'use client';

import { useState } from 'react';
import type { RequestRecord } from '@/lib/types';
import { formatDate, formatDateTime, itemLabel, relativeTimeCompact } from '@/lib/format';
import { ApiError, api, errorMessage } from '@/lib/api';
import { requestStatusHint } from '@/lib/status-copy';
import { useToast } from '@/components/toast';
import {
  Alert,
  Badge,
  Button,
  DeliveryStatusPill,
  EmptyState,
  PriorityPill,
  RequestStatusPill,
  Textarea,
} from '@/components/ui';

export function RequestCard({
  request,
  mode,
  onChanged,
}: {
  request: RequestRecord;
  mode: 'admin' | 'centre' | 'shelter';
  onChanged: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);

  const canDecide = mode !== 'shelter' && request.status === 'PENDING';
  const canAllocate = mode !== 'shelter' && request.status === 'APPROVED';
  const canCancel =
    mode === 'shelter' && (request.status === 'PENDING' || request.status === 'APPROVED');

  const approve = async () => {
    setError(null);
    setBusy('approve');
    try {
      await api.post(`/requests/${request.id}/approve`, {});
      toast.success('Request approved', 'Supplies can now be confirmed for this shelter.');
      onChanged();
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast.error('Could not approve request', message);
    } finally {
      setBusy(null);
    }
  };

  const reject = async () => {
    if (!rejectReason.trim()) {
      setError('Choose a reason before rejecting this request.');
      return;
    }
    setError(null);
    setBusy('reject');
    try {
      await api.post(`/requests/${request.id}/reject`, { notes: rejectReason.trim() });
      toast.success('Request not approved', 'The shelter can see your reason.');
      setRejectOpen(false);
      setRejectReason('');
      onChanged();
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast.error('Could not reject request', message);
    } finally {
      setBusy(null);
    }
  };

  const allocate = async () => {
    setError(null);
    setBusy('allocate');
    try {
      const result = await api.post<{
        unitsAllocated: number;
        deliveriesCreated: number;
      }>(`/allocations/request/${request.id}`, {});
      toast.success(
        'Supplies confirmed',
        `${result.unitsAllocated} item${result.unitsAllocated === 1 ? '' : 's'} set aside across ${
          result.deliveriesCreated
        } deliver${result.deliveriesCreated === 1 ? 'y' : 'ies'}.`,
      );
      onChanged();
    } catch (caught) {
      let message = errorMessage(caught);
      if (caught instanceof ApiError && caught.code === 'INSUFFICIENT_STOCK') {
        const shortages = (
          caught.details as {
            shortages?: Array<{ itemType: string; requested: number; available: number }>;
          }
        )?.shortages;
        if (shortages?.length) {
          message = `Not enough supplies: ${shortages
            .map(
              (shortage) =>
                `${itemLabel(shortage.itemType as Parameters<typeof itemLabel>[0])} (needs ${shortage.requested}, ${shortage.available} available)`,
            )
            .join('; ')}.`;
        }
      }
      setError(message);
      toast.error('Could not confirm supplies', message);
    } finally {
      setBusy(null);
    }
  };

  const cancel = async () => {
    setError(null);
    setBusy('cancel');
    try {
      await api.post(`/requests/${request.id}/cancel`);
      toast.success('Request cancelled');
      setCancelOpen(false);
      onChanged();
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast.error('Could not cancel request', message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <article className="rounded-surface border border-line bg-surface p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-title-sm font-bold leading-tight tracking-[-0.02em] text-forest-700">
              {mode === 'shelter' ? request.reference : request.organisation.name}
            </h3>
            <RequestStatusPill status={request.status} />
            <PriorityPill priority={request.priority} />
          </div>
          <p className="mt-1 text-label text-subtle">
            {mode === 'shelter'
              ? `${request.organisation.city} · asked ${relativeTimeCompact(request.createdAt)}`
              : `${request.reference} · ${request.organisation.city} · asked ${relativeTimeCompact(request.createdAt)}`}
          </p>
          <p className="mt-2 max-w-[52ch] text-meta leading-5 text-muted">
            {requestStatusHint(request.status)}
          </p>
        </div>
        {request.neededBy ? (
          <p className="text-label text-subtle">Needed by {formatDate(request.neededBy)}</p>
        ) : null}
      </div>

      {error ? <Alert className="mt-4">{error}</Alert> : null}

      <div className="mt-4 grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[24rem] border-collapse">
              <thead>
                <tr>
                  <th scope="col" className="table-heading">Item</th>
                  <th scope="col" className="table-heading text-right">Asked for</th>
                  <th scope="col" className="table-heading text-right">Confirmed</th>
                  <th scope="col" className="table-heading text-right">Still needed</th>
                </tr>
              </thead>
              <tbody>
                {request.items.map((item) => (
                  <tr key={item.id} className="border-b border-line last:border-0">
                    <td className="table-cell text-meta">
                      <span className="block">{itemLabel(item.itemType)}</span>
                      <span className="mt-1 block h-1 w-full max-w-[8rem] bg-sunken">
                        <span
                          className="block h-full bg-forest-600"
                          style={{
                            width: `${Math.min(100, (item.allocatedQuantity / item.quantity) * 100)}%`,
                          }}
                        />
                      </span>
                    </td>
                    <td className="table-cell data-number text-right text-meta">{item.quantity}</td>
                    <td className="table-cell data-number text-right text-meta text-muted">
                      {item.allocatedQuantity}
                    </td>
                    <td className="table-cell data-number text-right text-meta">
                      <span className={item.remainingQuantity > 0 ? 'text-vermilion-700' : 'text-ink'}>
                        {item.remainingQuantity}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {request.notes ? (
            <p className="mt-3 border-t border-line pt-3 text-label leading-5 text-muted">
              <span className="font-semibold text-ink">Shelter note: </span>
              {request.notes}
            </p>
          ) : null}
          {request.decisionNotes ? (
            <p className="mt-2 border-t border-line pt-3 text-label leading-5 text-muted">
              <span className="font-semibold text-ink">Decision note: </span>
              {request.decisionNotes}
            </p>
          ) : null}
        </div>

        <div className="min-w-0">
          <dl className="space-y-2 border-t border-line pt-3 text-label leading-5 text-muted lg:border-t-0 lg:pt-0">
            <div className="flex justify-between gap-3">
              <dt>Asked by</dt>
              <dd className="text-right font-medium text-ink">{request.requestedBy.fullName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Asked</dt>
              <dd className="text-right text-ink">{formatDateTime(request.createdAt)}</dd>
            </div>
            {request.decidedBy ? (
              <div className="flex justify-between gap-3">
                <dt>Reviewed by</dt>
                <dd className="text-right text-ink">
                  {request.decidedBy.fullName}
                  <span className="block text-micro text-subtle">
                    {formatDateTime(request.decidedAt)}
                  </span>
                </dd>
              </div>
            ) : null}
            {request.fulfilledAt ? (
              <div className="flex justify-between gap-3">
                <dt>Completed</dt>
                <dd className="text-right text-ink">{formatDateTime(request.fulfilledAt)}</dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-4 border-t border-line pt-3">
            <p className="text-label font-medium text-muted">Supplies set aside</p>
            {request.allocations.length === 0 ? (
              <p className="mt-2 text-label leading-5 text-subtle">
                No supplies have been confirmed yet.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {request.allocations.map((allocation) => (
                  <li key={allocation.id} className="py-2 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-label font-medium text-ink">
                        {allocation.quantity} ×{' '}
                        {itemLabel(allocation.inventoryItem?.itemType ?? 'OTHER').toLowerCase()}
                      </span>
                      {allocation.delivery ? (
                        <DeliveryStatusPill status={allocation.delivery.status} />
                      ) : (
                        <Badge tone="neutral">No delivery yet</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-label text-subtle">
                      From {allocation.organisation?.name ?? 'collection centre'}
                      {allocation.releasedAt ? ' · returned to available supplies' : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {rejectOpen ? (
        <div className="mt-4 rounded-control border border-vermilion-200 bg-vermilion-50 p-3">
          <label
            htmlFor={`reject-${request.id}`}
            className="text-meta font-medium text-vermilion-800"
          >
            Reason for rejection
          </label>
          <Textarea
            id={`reject-${request.id}`}
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            placeholder="Tell the shelter why this request cannot be met."
            maxLength={1000}
            className="mt-1.5 bg-surface"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="danger" size="sm" loading={busy === 'reject'} onClick={reject}>
              Reject request
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setRejectOpen(false)}>
              Go back
            </Button>
          </div>
        </div>
      ) : null}

      {cancelOpen ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-control border border-vermilion-200 bg-vermilion-50 px-3 py-2.5">
          <p className="text-label text-vermilion-800">Cancel this request? This cannot be undone.</p>
          <Button variant="danger" size="sm" loading={busy === 'cancel'} onClick={cancel}>
            Cancel request
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setCancelOpen(false)}>
            Keep request
          </Button>
        </div>
      ) : null}

      {canDecide || canAllocate || canCancel ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {canDecide ? (
            <>
              <Button size="sm" loading={busy === 'approve'} onClick={approve}>
                Approve request
              </Button>
              <Button variant="danger-outline" size="sm" onClick={() => setRejectOpen(true)}>
                Reject request
              </Button>
            </>
          ) : null}
          {canAllocate ? (
            <Button variant="accent" size="sm" loading={busy === 'allocate'} onClick={allocate}>
              Confirm supplies
            </Button>
          ) : null}
          {canCancel ? (
            <Button variant="danger-outline" size="sm" onClick={() => setCancelOpen(true)}>
              Cancel request
            </Button>
          ) : null}
          <p className="text-label text-subtle">
            {mode === 'centre'
              ? "We'll set aside available supplies from your centre."
              : mode === 'admin'
                ? "We'll find supplies across active collection centres."
                : 'Delivery updates will appear here.'}
          </p>
        </div>
      ) : null}

      {request.status === 'REJECTED' && request.decisionNotes ? (
        <p className="mt-3 border-t border-vermilion-200 pt-2 text-label text-vermilion-700">
          Rejected: {request.decisionNotes}
        </p>
      ) : null}
    </article>
  );
}

export function RequestsEmpty() {
  return (
    <EmptyState
      title="No requests match these filters"
      description="Try a different status or clear the search."
    />
  );
}
