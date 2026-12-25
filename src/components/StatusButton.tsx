'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { request } from '@/lib/client';
import type { BookingStatus } from '@/lib/types';

const NEXT: Partial<Record<BookingStatus, { status: BookingStatus; label: string }>> = {
  pending: { status: 'confirmed', label: 'Confirm' },
  confirmed: { status: 'completed', label: 'Mark completed' },
};

export function StatusButton({ id, status }: { id: number; status: BookingStatus }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const next = NEXT[status];
  const change = useMutation({
    mutationFn: (value: BookingStatus) => request(`/api/staff/bookings/${id}/status`, { method: 'PATCH', body: { status: value } }),
    // Also after an error: another staff member may have changed it already.
    onSettled: () => startRefresh(() => router.refresh()),
  });
  return (
    <>
      {next ? (
        <button type="button" className="button-quiet" disabled={change.isPending || refreshing} onClick={() => change.mutate(next.status)}
          aria-label={`${next.label} appointment ${id}`}>
          {next.label}
        </button>
      ) : <span className="text-muted">None</span>}
      {change.error && <p role="alert" className="mt-1 text-sm text-taken">{change.error.message}</p>}
    </>
  );
}
