import Link from 'next/link';

export default function SlotNotFound() {
  return (
    <div className="py-12">
      <h1 className="text-3xl font-bold">Clinic slot not found</h1>
      <p className="mt-3 text-muted">This slot does not exist or has been removed by the clinic (404).</p>
      <Link href="/resources" className="button mt-6">Browse clinic slots</Link>
    </div>
  );
}
