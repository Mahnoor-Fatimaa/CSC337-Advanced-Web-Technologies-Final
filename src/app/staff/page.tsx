import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getToken } from 'next-auth/jwt';
import { StatusBadge } from '@/components/StatusBadge';
import { StatusButton } from '@/components/StatusButton';
import { api } from '@/lib/api';
import { formatDate, formatTime } from '@/lib/format';
import { requestContext } from '@/lib/logger';
import type { StaffAppointment } from '@/lib/types';

export const metadata: Metadata = { title: 'Staff dashboard' };
// SSR: private data that must never be cached or shared between users.
export const dynamic = 'force-dynamic';

export default async function StaffPage() {
  const context = await requestContext();
  // Second role check, on the server: middleware alone is not trusted.
  const token = await getToken({
    req: { headers: await headers(), cookies: await cookies() } as unknown as Parameters<typeof getToken>[0]['req'],
  });
  if (!token) redirect('/login?callbackUrl=/staff');
  if (token.role !== 'staff') {
    context.log.warn({ username: token.username, role: token.role }, 'staff page refused');
    redirect('/dashboard?denied=staff');
  }

  const { data } = await api<{ data: StaffAppointment[] }>('/api/v1/bookings', { token: token.accessToken, context });
  const waiting = data.filter(item => item.status === 'pending').length;

  return (
    <>
      <h1 className="text-3xl font-bold">Staff dashboard</h1>
      <p className="mt-2 text-muted">
        {waiting === 0 ? 'No appointments are waiting for confirmation.' : `${waiting} waiting for confirmation.`}
      </p>
      {data.length === 0 ? (
        <p className="panel mt-6 p-6">No student has booked an appointment yet.</p>
      ) : (
        <div className="panel mt-6 overflow-x-auto">
          <table className="w-full min-w-3xl text-left">
            <caption className="sr-only">All student appointments, newest first</caption>
            <thead className="border-b border-line text-muted">
              <tr>{['No.', 'Student', 'Clinic', 'Date and time', 'Status', 'Next step'].map(h => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map(item => (
                <tr key={item.id}>
                  <td className="px-4 py-3">{item.id}</td>
                  <td className="px-4 py-3 font-semibold">{item.student.name}</td>
                  <td className="px-4 py-3">{item.resource.name}</td>
                  <td className="px-4 py-3">{formatDate(item.resource.date)}, {formatTime(item.resource)}</td>
                  <td className="px-4 py-3"><StatusBadge status={item.status} /></td>
                  <td className="px-4 py-3"><StatusButton id={item.id} status={item.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
