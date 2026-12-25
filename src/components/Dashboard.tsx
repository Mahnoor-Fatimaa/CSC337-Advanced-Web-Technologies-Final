'use client';

import { useSearchParams } from 'next/navigation';
import { useCreateBooking, useMyBookings, useSlots } from '@/lib/bookings';
import type { RequestError } from '@/lib/client';
import { BookingForm } from './BookingForm';
import { BookingList } from './BookingList';

function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <div role="alert" className="notice-error">
      <p>{error.message}</p>
      <button type="button" className="mt-2 cursor-pointer font-semibold underline" onClick={retry}>Try again</button>
    </div>
  );
}

export function Dashboard() {
  const params = useSearchParams();
  const bookings = useMyBookings();
  const slots = useSlots();
  const create = useCreateBooking();

  return (
    <>
      {params.get('denied') === 'staff' && (
        <p role="alert" className="notice-error mt-5">The staff dashboard is only open to staff accounts.</p>
      )}
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[27rem_1fr]">
        <section aria-label="Booking form">
          {slots.data ? (
            <BookingForm slots={slots.data} initialSlotId={params.get('slot') ?? ''} pending={create.isPending}
              error={create.error as RequestError | null} onSubmit={slot => create.mutate(slot)} />
          ) : slots.error ? <LoadError error={slots.error} retry={slots.refetch} />
            : <p role="status" className="panel p-6 text-muted">Loading clinic slots…</p>}
        </section>
        <section aria-label="Appointments">
          {bookings.data ? <BookingList bookings={bookings.data} />
            : bookings.error ? <LoadError error={bookings.error} retry={bookings.refetch} />
            : <p role="status" className="panel p-6 text-muted">Loading your appointments…</p>}
        </section>
      </div>
    </>
  );
}
