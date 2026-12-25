import { formatDate, formatTime } from '@/lib/format';
import type { Appointment } from '@/lib/types';
import { StatusBadge } from './StatusBadge';

export function BookingList({ bookings }: { bookings: Appointment[] }) {
  if (bookings.length === 0) return <p className="panel p-6">You have no appointments yet. Choose a clinic slot to book your first one.</p>;
  return (
    <ul className="panel divide-y divide-line" aria-label="My appointments">
      {bookings.map(booking => {
        const saving = booking.id < 0;
        return (
          <li key={booking.id} className={`flex flex-wrap items-center justify-between gap-3 p-5 ${saving ? 'opacity-60' : ''}`}>
            <div>
              <p className="font-bold">{booking.resource.name}</p>
              <p className="text-muted">{formatDate(booking.resource.date)}, {formatTime(booking.resource)}</p>
            </div>
            {saving ? <span className="text-sm font-semibold">Saving…</span> : <StatusBadge status={booking.status} />}
          </li>
        );
      })}
    </ul>
  );
}
