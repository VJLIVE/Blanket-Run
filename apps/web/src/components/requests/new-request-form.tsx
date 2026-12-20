'use client';

import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { ItemType, Priority } from '@/lib/types';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import { Alert, Button, Field, Input, Select, Textarea } from '@/components/ui';
import { ITEM_TYPES, itemLabel } from '@/lib/format';

interface RequestLine {
  key: number;
  itemType: ItemType;
  quantity: string;
}

let nextLineKey = 1;

function newLine(): RequestLine {
  return { key: nextLineKey++, itemType: 'BLANKET', quantity: '10' };
}

export function NewRequestForm({ onCreated }: { onCreated: () => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<RequestLine[]>([newLine()]);
  const [priority, setPriority] = useState<Priority>('NORMAL');
  const [neededBy, setNeededBy] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (window.location.hash === '#new-request') {
      setOpen(true);
    }
  }, []);

  const updateLine = (key: number, patch: Partial<RequestLine>) => {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const seen = new Set<ItemType>();
    const items: Array<{ itemType: ItemType; quantity: number }> = [];
    for (const line of lines) {
      const quantity = Number(line.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        setError('Enter a whole number of at least 1 for each item.');
        return;
      }
      if (seen.has(line.itemType)) {
        setError('Choose each item once. Combine the amounts into one line.');
        return;
      }
      seen.add(line.itemType);
      items.push({ itemType: line.itemType, quantity });
    }
    if (items.length === 0) {
      setError('Add at least one item to the request.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post<{ reference: string }>('/requests', {
        priority,
        ...(neededBy ? { neededBy: new Date(`${neededBy}T12:00:00Z`).toISOString() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        items,
      });
      toast.success('Request sent', 'Your request is waiting for review.');
      setLines([newLine()]);
      setPriority('NORMAL');
      setNeededBy('');
      setNotes('');
      setOpen(false);
      onCreated();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) {
    return (
      <div
        id="new-request"
        className="flex flex-wrap items-center justify-between gap-3 border-y border-line py-4 scroll-mt-24"
      >
        <div>
          <h2 className="font-sans text-title-sm font-semibold leading-tight text-ink">
            Need winter supplies?
          </h2>
          <p className="mt-1 max-w-xl text-meta leading-5 text-muted">
            Tell us what you need and how soon. Your local network will review it before supplies
            are set aside.
          </p>
        </div>
        <Button variant="accent" size="sm" onClick={() => setOpen(true)}>
          <Plus size={13} aria-hidden="true" />
          Ask for supplies
        </Button>
      </div>
    );
  }

  return (
    <section id="new-request" className="scroll-mt-24 border-t border-line pt-4" aria-labelledby="new-request-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="new-request-heading" className="font-sans text-title-sm font-semibold leading-tight text-ink">
            Ask for supplies
          </h2>
          <p className="mt-1 text-meta text-muted">
            Add each item you need. You will see progress here as it is reviewed.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Close
        </Button>
      </div>

      <form onSubmit={submit} className="mt-5 space-y-6">
        {error ? <Alert>{error}</Alert> : null}

        <div>
          <div className="flex items-center justify-between gap-3 border-b border-line pb-2">
            <p className="text-label font-medium text-muted">What you need</p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setLines((current) => [...current, newLine()])}
              disabled={lines.length >= ITEM_TYPES.length}
            >
              <Plus size={12} aria-hidden="true" />
              Add item
            </Button>
          </div>
          <div className="divide-y divide-line">
            {lines.map((line) => (
              <div key={line.key} className="grid gap-3 py-3 sm:grid-cols-[1fr_9rem_auto] sm:items-end">
                <Field label="Item" htmlFor={`request-item-${line.key}`}>
                  <Select
                    id={`request-item-${line.key}`}
                    value={line.itemType}
                    onChange={(event) =>
                      updateLine(line.key, { itemType: event.target.value as ItemType })
                    }
                  >
                    {ITEM_TYPES.map((itemType) => (
                      <option key={itemType} value={itemType}>
                        {itemLabel(itemType)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Amount" htmlFor={`request-quantity-${line.key}`}>
                  <Input
                    id={`request-quantity-${line.key}`}
                    type="number"
                    min={1}
                    step={1}
                    value={line.quantity}
                    onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                  />
                </Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  onClick={() =>
                    setLines((current) =>
                      current.length === 1 ? current : current.filter((item) => item.key !== line.key),
                    )
                  }
                  disabled={lines.length === 1}
                  aria-label="Remove item line"
                >
                  <Minus size={14} aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="How urgent is it?" htmlFor="request-priority-new">
            <Select
              id="request-priority-new"
              value={priority}
              onChange={(event) => setPriority(event.target.value as Priority)}
            >
              <option value="LOW">Not urgent</option>
              <option value="NORMAL">Normal</option>
              <option value="HIGH">Urgent</option>
              <option value="CRITICAL">Very urgent</option>
            </Select>
          </Field>
          <Field label="Needed by (optional)" htmlFor="request-needed-by">
            <Input
              id="request-needed-by"
              type="date"
              value={neededBy}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(event) => setNeededBy(event.target.value)}
            />
          </Field>
          <Field label="Anything else we should know? (optional)" htmlFor="request-notes" className="sm:col-span-2">
            <Textarea
              id="request-notes"
              value={notes}
              maxLength={1000}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="For example, how many people you are supporting or what you have already run out of."
            />
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <Button type="submit" variant="accent" loading={submitting}>
            Send request
          </Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      </form>
    </section>
  );
}
