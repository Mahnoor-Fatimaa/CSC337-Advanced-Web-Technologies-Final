import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { api } from '@/lib/api';
import { requireRole, withRequest } from '@/lib/route';
import type { StaffAppointment } from '@/lib/types';

export const PATCH = withRequest<{ id: string }>(async (request, context, { id }) => {
  // Role is checked here as well as in middleware and in the API.
  const { accessToken } = await requireRole(request, 'staff');
  const input = await request.json().catch(() => null);
  const booking = await api<StaffAppointment>(`/api/v1/bookings/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { status: input?.status },
    token: accessToken,
    context,
  });
  revalidatePath(`/resources/${booking.resourceId}`);
  return NextResponse.json(booking);
});
