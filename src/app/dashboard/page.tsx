import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Dashboard } from '@/components/Dashboard';

export const metadata: Metadata = { title: 'My appointments' };

export default function DashboardPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">My appointments</h1>
      <Suspense><Dashboard /></Suspense>
    </>
  );
}
