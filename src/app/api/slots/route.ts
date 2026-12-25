import { NextResponse } from 'next/server';
import { api } from '@/lib/api';
import { withRequest } from '@/lib/route';
import type { ClinicSlot, Page } from '@/lib/types';

/** Public list of slots for the booking form. */
export const GET = withRequest(async (_request, context) =>
  NextResponse.json(await api<Page<ClinicSlot>>('/api/v1/resources?page=1&limit=100', { context })),
);
