'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { getSession, signIn, useSession } from 'next-auth/react';
import { useState, type FormEvent } from 'react';

// Only same-site paths, so a crafted link cannot send a user elsewhere after login.
const safePath = (value: string | null) => (value && /^\/(?![/\\])/.test(value) ? value : null);

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  // The first session request also sets NextAuth's CSRF cookie. Signing in before
  // it finishes can overwrite that cookie and make the login silently fail.
  const ready = useSession().status !== 'loading';
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const username = String(form.get('username')).trim();
    const password = String(form.get('password'));
    if (!username || !password) return setError('Enter your username and password.');

    setPending(true);
    setError('');
    const result = await signIn('credentials', { username, password, redirect: false }).catch(() => undefined);
    if (!result?.ok) {
      setPending(false);
      return setError(result?.error ?? 'Could not log in. Please try again.');
    }
    const session = await getSession();
    router.replace(safePath(params.get('callbackUrl')) ?? (session?.user.role === 'staff' ? '/staff' : '/dashboard'));
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="mt-6 space-y-4">
      <div>
        <label htmlFor="username" className="mb-2 block font-semibold">Username</label>
        <input id="username" name="username" autoComplete="username" autoCapitalize="none" className="field" />
      </div>
      <div>
        <label htmlFor="password" className="mb-2 block font-semibold">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" className="field" />
      </div>
      {error && <p role="alert" className="notice-error">{error}</p>}
      <button type="submit" className="button w-full" disabled={pending || !ready}>{pending ? 'Logging in…' : 'Log in'}</button>
    </form>
  );
}
