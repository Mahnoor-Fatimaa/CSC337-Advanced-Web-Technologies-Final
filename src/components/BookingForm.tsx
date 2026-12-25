'use client';

import { useState, type FormEvent } from 'react';
import type { RequestError } from '@/lib/client';
import { formatDate, formatTime } from '@/lib/format';
import type { ClinicSlot } from '@/lib/types';

interface Props {
  slots: ClinicSlot[];
  initialSlotId?: string;
  pending?: boolean;
  /** Error returned by the API for the last attempt. */
  error?: Pick<RequestError, 'status' | 'message'> | null;
  onSubmit: (slot: ClinicSlot) => void;
}

export function BookingForm({ slots, initialSlotId = '', pending = false, error, onSubmit }: Props) {
  const [slotId, setSlotId] = useState(initialSlotId);
  const [invalid, setInvalid] = useState(false);
  const selected = slots.find(slot => String(slot.id) === slotId);

  function submit(event: FormEvent) {
    event.preventDefault();
    setInvalid(!selected);
    if (selected) onSubmit(selected);
  }

  return (
    <form onSubmit={submit} noValidate className="panel p-5">
      <h2 className="text-xl font-bold">Book an appointment</h2>
      <label htmlFor="slot" className="mt-4 mb-2 block font-semibold">Clinic slot</label>
      <select id="slot" className="field" value={selected ? slotId : ''} aria-invalid={invalid}
        aria-describedby={invalid ? 'slot-error' : 'slot-help'}
        onChange={event => { setSlotId(event.target.value); setInvalid(false); }}>
        <option value="">Choose a clinic slot</option>
        {slots.map(slot => (
          <option key={slot.id} value={slot.id}>
            {slot.name}, {formatDate(slot.date)}, {formatTime(slot)}{slot.available === 0 ? ' (taken)' : ''}
          </option>
        ))}
      </select>
      {invalid
        ? <p id="slot-error" role="alert" className="mt-2 text-taken">Please choose a clinic slot.</p>
        : <p id="slot-help" className="mt-2 text-sm text-muted">The clinic checks that the slot is still free when you book.</p>}
      <button type="submit" className="button mt-4 w-full" disabled={pending}>{pending ? 'Booking…' : 'Book appointment'}</button>
      {error && (
        <div role="alert" className="notice-error mt-4">
          <p className="font-bold">{error.status === 409 ? 'Booking conflict (409)' : 'Appointment not booked'}</p>
          <p>{error.message}</p>
        </div>
      )}
    </form>
  );
}
