import Link from 'next/link';

// SSG: nothing here depends on the request or on live data.
export const dynamic = 'force-static';

const steps = [
  ['Find a slot', 'Search by clinic or date and see which times are still free.'],
  ['Book it', 'Log in with your student account and reserve the slot. Each place can be taken once.'],
  ['Get confirmed', 'Clinic staff confirm the appointment and mark it completed after your visit.'],
];

export default function HomePage() {
  return (
    <>
      <section className="rounded-lg bg-brand px-6 py-14 text-white sm:px-12 sm:py-20">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          Book a campus clinic appointment
        </h1>
        <p className="mt-5 max-w-xl text-lg text-white/85">
          See the open slots at every campus clinic, reserve the one that suits you and follow it until your visit.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/resources" className="button-quiet border-white">Browse clinic slots</Link>
          <Link href="/dashboard" className="button border border-white/50">My appointments</Link>
        </div>
      </section>
      <section className="mt-12">
        <h2 className="text-2xl font-bold">How booking works</h2>
        <ol className="mt-6 grid gap-8 sm:grid-cols-3">
          {steps.map(([title, text], index) => (
            <li key={title} className="border-t-2 border-brand pt-4">
              <h3 className="text-lg font-semibold">{index + 1}. {title}</h3>
              <p className="mt-2 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
