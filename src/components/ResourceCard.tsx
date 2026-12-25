import Link from 'next/link';
import { formatDate, formatTime } from '@/lib/format';
import type { ClinicSlot } from '@/lib/types';
import { Availability } from './Availability';

export function ResourceCard({ slot }: { slot: ClinicSlot }) {
  return (
    <article className="panel flex h-full flex-col items-start p-5">
      <h2 className="text-lg font-bold">{slot.name}</h2>
      <p className="mt-1">{formatDate(slot.date)}</p>
      <p className="mb-4 text-muted">{formatTime(slot)}</p>
      <Availability available={slot.available} capacity={slot.capacity} />
      <Link href={`/resources/${slot.id}`} className="link mt-4" aria-label={`View details for ${slot.name}, ${formatDate(slot.date)}, ${formatTime(slot)}`}>
        View details
      </Link>
    </article>
  );
}
