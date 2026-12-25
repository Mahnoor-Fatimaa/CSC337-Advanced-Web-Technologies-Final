import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Footer } from '@/components/Footer';
import { NavBar } from '@/components/NavBar';
import { Providers } from '@/components/Providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Campus Clinic Booking', template: '%s | Campus Clinic Booking' },
  description: 'Find a free campus clinic slot and book an appointment.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col">
        <Providers>
          <NavBar />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
