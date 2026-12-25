import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { api } from '@/lib/api';
import { requireRole, withRequest } from '@/lib/route';
import type { Appointment } from '@/lib/types';

export const POST = withRequest(async (request, context) => {
  const { accessToken } = await requireRole(request, 'student');
  const input = await request.json().catch(() => null);
  const booking = await api<Appointment>('/api/v1/bookings', {
    method: 'POST',
    body: { resourceId: input?.resourceId },
    token: accessToken,
    context,
  });
  // Refresh the ISR page now rather than waiting for its revalidate window.
  revalidatePath(`/resources/${booking.resourceId}`);
  return NextResponse.json(booking, { status: 201 });
});
