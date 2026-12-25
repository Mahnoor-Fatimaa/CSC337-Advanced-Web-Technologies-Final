import type { Metadata } from 'next';
import Link from 'next/link';
import { ResourceCard } from '@/components/ResourceCard';
import { api } from '@/lib/api';
import { requestContext } from '@/lib/logger';
import type { ClinicSlot, Page } from '@/lib/types';

export const metadata: Metadata = { title: 'Clinic slots' };
// SSR: search, page number and availability are read fresh on every request.
export const dynamic = 'force-dynamic';

const LIMIT = 9;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

function pageHref(page: number, q: string) {
  const params = new URLSearchParams({ page: String(page) });
  if (q) params.set('q', q);
  return `/resources?${params}`;
}

export default async function ResourcesPage({ searchParams }: PageProps<'/resources'>) {
  const query = await searchParams;
  const q = first(query.q).trim();
  const requested = Math.max(1, Number.parseInt(first(query.page), 10) || 1);
  const params = new URLSearchParams({ page: String(requested), limit: String(LIMIT), q });
  const { data, meta } = await api<Page<ClinicSlot>>(`/api/v1/resources?${params}`, { context: await requestContext() });

  return (
    <>
      <h1 className="text-3xl font-bold">Clinic slots</h1>
      <form action="/resources" role="search" className="mt-6 flex max-w-xl flex-wrap gap-3">
        <label htmlFor="q" className="w-full font-semibold">Search by clinic, date or start time</label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="Dental, 2027-01-05 or 09:00" className="field flex-1" />
        <button type="submit" className="button">Search</button>
      </form>
      <p className="mt-6 text-muted" role="status">
        {meta.total} {meta.total === 1 ? 'slot' : 'slots'}{q && <> matching “{q}”. <Link href="/resources" className="link">Clear search</Link></>}
      </p>

      {data.length > 0 ? (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map(slot => <li key={slot.id}><ResourceCard slot={slot} /></li>)}
        </ul>
      ) : (
        <p className="panel mt-4 p-6">
          {meta.total > 0 ? 'This page is past the end of the list.' : 'No clinic slots match. Try a clinic name such as “Dental”.'}
        </p>
      )}

      <nav aria-label="Pagination" className="mt-8 flex items-center gap-4">
        {meta.page > 1 && <Link className="button-quiet" href={pageHref(Math.min(meta.page - 1, meta.totalPages), q)}>Previous</Link>}
        <span>Page {meta.page} of {meta.totalPages}</span>
        {meta.page < meta.totalPages && <Link className="button-quiet" href={pageHref(meta.page + 1, q)}>Next</Link>}
      </nav>
    </>
  );
}
