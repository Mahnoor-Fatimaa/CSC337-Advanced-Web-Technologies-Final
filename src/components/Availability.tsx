export function Availability({ available, capacity }: { available: number; capacity: number }) {
  const open = available > 0;
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${open ? 'bg-open-soft text-open' : 'bg-taken-soft text-taken'}`}>
      {open ? `${available} of ${capacity} available` : 'Slot taken'}
    </span>
  );
}
