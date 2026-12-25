import { NextResponse } from 'next/server';
import { api } from '@/lib/api';
import { requireRole, withRequest } from '@/lib/route';
import type { Appointment } from '@/lib/types';

export const GET = withRequest(async (request, context) => {
  const { accessToken } = await requireRole(request, 'student');
  return NextResponse.json(await api<{ data: Appointment[] }>('/api/v1/bookings/mine', { token: accessToken, context }));
});
