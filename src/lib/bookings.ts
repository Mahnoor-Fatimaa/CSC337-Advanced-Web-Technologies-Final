'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from './client';
import type { Appointment, ClinicSlot, Page } from './types';

const bookingsKey = ['bookings', 'mine'];
const slotsKey = ['slots'];

export const useMyBookings = () =>
  useQuery({
    queryKey: bookingsKey,
    queryFn: async () => (await request<{ data: Appointment[] }>('/api/bookings/mine')).data,
  });

export const useSlots = () =>
  useQuery({
    queryKey: slotsKey,
    queryFn: async () => (await request<Page<ClinicSlot>>('/api/slots')).data,
  });

export function useCreateBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slot: ClinicSlot) => request<Appointment>('/api/bookings', { method: 'POST', body: { resourceId: slot.id } }),

    // Optimistic update: show the appointment before the API has answered.
    onMutate: async slot => {
      await queryClient.cancelQueries({ queryKey: bookingsKey });
      const previous = queryClient.getQueryData<Appointment[]>(bookingsKey);
      const now = new Date().toISOString();
      const draft: Appointment = {
        id: -Date.now(), // negative marks it as not saved yet
        resourceId: slot.id, status: 'pending', createdAt: now, updatedAt: now, resource: slot,
      };
      queryClient.setQueryData<Appointment[]>(bookingsKey, [draft, ...(previous ?? [])]);
      return { previous };
    },

    // Rollback: put back exactly what was there before.
    onError: (_error, _slot, context) => {
      if (context?.previous) queryClient.setQueryData(bookingsKey, context.previous);
      else queryClient.removeQueries({ queryKey: bookingsKey });
    },

    onSettled: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: bookingsKey }),
      queryClient.invalidateQueries({ queryKey: slotsKey }),
    ]),
  });
}
