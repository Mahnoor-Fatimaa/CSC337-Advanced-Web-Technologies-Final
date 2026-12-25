'use client';

import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';

// Reads the session in the browser so that the layout, and the pages in it, can stay static.
export function NavBar() {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: session, status } = useSession();
  const links = [{ href: '/', label: 'Home' }, { href: '/resources', label: 'Clinic slots' }];
  if (session?.user.role === 'student') links.push({ href: '/dashboard', label: 'My appointments' });
  if (session?.user.role === 'staff') links.push({ href: '/staff', label: 'Staff dashboard' });

  async function logOut() {
    queryClient.clear();
    await signOut({ callbackUrl: '/' });
  }

  return (
    <header className="border-b border-line bg-white">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" className="mr-auto text-lg font-bold text-brand">Campus Clinic</Link>
        <ul className="order-last flex w-full flex-wrap gap-x-5 sm:order-none sm:w-auto">
          {links.map(({ href, label }) => {
            const current = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <li key={href}>
                <Link href={href} aria-current={current ? 'page' : undefined}
                  className={`inline-flex min-h-11 items-center border-b-2 font-medium hover:text-brand ${current ? 'border-brand text-brand' : 'border-transparent'}`}>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="flex min-h-11 items-center gap-3">
          {session ? (
            <>
              <span className="text-sm text-muted">{session.user.name}</span>
              <button type="button" className="button-quiet" onClick={logOut}>Log out</button>
            </>
          ) : status === 'unauthenticated' && <Link href="/login" className="button">Log in</Link>}
        </div>
      </nav>
    </header>
  );
}
