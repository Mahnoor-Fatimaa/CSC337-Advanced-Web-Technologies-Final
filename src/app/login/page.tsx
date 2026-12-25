import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/components/LoginForm';

export const metadata: Metadata = { title: 'Log in' };

export default function LoginPage() {
  return (
    <div className="panel mx-auto max-w-md p-6 sm:p-8">
      <h1 className="text-3xl font-bold">Log in</h1>
      <p className="mt-2 text-muted">Use your campus account to book or manage appointments.</p>
      <Suspense><LoginForm /></Suspense>
    </div>
  );
}
