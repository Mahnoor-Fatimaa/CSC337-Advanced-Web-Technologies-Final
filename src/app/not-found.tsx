import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="py-12">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-3 text-muted">There is nothing at this address.</p>
      <Link href="/" className="button mt-6">Go to the home page</Link>
    </div>
  );
}
