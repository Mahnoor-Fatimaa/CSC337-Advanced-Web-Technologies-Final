import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Availability } from '@/components/Availability';
import { api, ApiError } from '@/lib/api';
import { formatDate, formatTime } from '@/lib/format';
import type { ClinicSlot } from '@/lib/types';

// ISR: each slot page is generated on its first visit, then refreshed at most once a minute.
export const revalidate = 60;
export const generateStaticParams = () => [];

const getSlot = cache(async (id: string) => {
  try {
    return await api<ClinicSlot>(`/api/v1/resources/${encodeURIComponent(id)}`, { revalidate });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: PageProps<'/resources/[id]'>): Promise<Metadata> {
  const slot = await getSlot((await params).id);
  return { title: `${slot.name}, ${formatDate(slot.date)}` };
}

export default async function ResourcePage({ params }: PageProps<'/resources/[id]'>) {
  const slot = await getSlot((await params).id);
  const details = [
    ['Date', formatDate(slot.date)],
    ['Time', formatTime(slot)],
    ['Places', `${slot.available} of ${slot.capacity} free`],
    ['Slot number', slot.id],
  ];
  return (
    <>
      <Link href="/resources" className="link">All clinic slots</Link>
      <article className="panel mt-5 max-w-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">{slot.name}</h1>
          <Availability available={slot.available} capacity={slot.capacity} />
        </div>
        <dl className="mt-6 divide-y divide-line border-y border-line">
          {details.map(([term, value]) => (
            <div key={term} className="grid grid-cols-[8rem_1fr] py-3">
              <dt className="text-muted">{term}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {slot.available > 0 ? (
          <Link href={`/dashboard?slot=${slot.id}`} className="button mt-6">Book this slot</Link>
        ) : (
          <p className="mt-6">This slot is taken. <Link href="/resources" className="link">Choose another slot</Link></p>
        )}
      </article>
    </>
  );
}
