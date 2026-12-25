import type { BookingStatus } from '@/lib/types';

const styles: Record<BookingStatus, string> = {
  pending: 'bg-[#fdf1d8] text-[#7a4d00]',
  confirmed: 'bg-open-soft text-open',
  completed: 'bg-[#e6ebf5] text-[#2b4170]',
  cancelled: 'bg-taken-soft text-taken',
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold capitalize ${styles[status]}`}>{status}</span>;
}
