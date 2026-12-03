'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { useReveal, useScrolled, cx } from '@/components/ui';
import { Coffee, Gem, Scissors } from '@/components/icons';
import ThemeToggle from '@/components/ThemeToggle';

const SHOPS = [
  ['Barbers', Scissors],
  ['Salons', Gem],
  ['Cafes', Coffee],
];
const WHY = [
  ['Honest waits', 'The estimate counts the people ahead, and the shop’s own service times.'],
  ['Clear limits', 'Shops set hours and queue limits, so you never join a line that cannot finish today.'],
  ['One minute sign up', 'A six digit code to your email, or Google. No passwords to remember.'],
];
const STEPS = [
  ['Find your shop', 'Scan the QR on the wall or search by name or area.'],
  ['Join the queue', 'Leave your name and take a live token. No account needed.'],
  ['Walk in on time', 'Watch your turn live, then rate the visit.'],
];
const FAQ = [
  ['Is Qline free for customers?', 'Yes. You never pay to join a queue.'],
  ['Do I need to install an app?', 'No. Qline runs in your browser, and you can add it to your home screen.'],
  ['What if the shop closes early?', 'Your ticket shows that the visit was cancelled, and why.'],
  ['Who can leave a rating?', 'Only customers with a completed visit.'],
];

export default function Landing() {
  const { user } = useAuth();
  const scrolled = useScrolled();
  useReveal();
  const orgUrl = process.env.NEXT_PUBLIC_ORG_URL;
  const year = new Date().getFullYear();

  useEffect(() => {
    document.body.classList.add('land-on');
    return () => document.body.classList.remove('land-on');
  }, []);

  return (
    <div className="land">
      <header className={cx('topbar', scrolled && 'scrolled')}>
        <div className="topbar-in">
          <Link href="/" className="land-mark">Qline</Link>
          <div className="grow" />
          <nav className="anav" aria-label="Site">
            <ThemeToggle />
            {orgUrl && <a href={orgUrl}>For shops</a>}
            <Link href={user ? '/explore' : '/login'}>{user ? 'Open app' : 'Sign in'}</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="ahero">
          <h1 className="enter">Skip the wait.<span>Walk in on time.</span></h1>
          <p className="asub enter">See your turn live at your local barber, salon or cafe, and join the queue from your phone.</p>
          <p className="alinks enter">
            <Link href="/explore">Find a shop <span aria-hidden="true">›</span></Link>
            <Link href="/explore?scan=1">Scan a QR code <span aria-hidden="true">›</span></Link>
          </p>
          <figure className="aboard turn enter">
            <figcaption>Your turn</figcaption>
            <strong>2</strong>
            <p>people ahead</p>
            <p>About 15 min</p>
          </figure>
        </section>

        <section className="aband reveal">
          <h2>No more guessing.</h2>
          <p className="asub">Qline shows the real line, then tells you when to leave.</p>
          <div className="atiles">
            {SHOPS.map(([label, Icon]) => (
              <article key={label} className="atile">
                <Icon />
                <b>{label}</b>
              </article>
            ))}
          </div>
        </section>

        <section className="asection reveal">
          <h2>A free queue for local shops.</h2>
          <p className="asub">Customers join from their phone. Shops run the line from theirs. Nobody waits in the dark.</p>
          <p className="awords">Live queue · QR scan · Your name · Email code · Google sign in · Ratings</p>
        </section>

        <section className="asection reveal">
          <h2>Built for the customer first.</h2>
          <div className="acols">
            {WHY.map(([title, detail]) => (
              <article key={title}>
                <h3>{title}</h3>
                <p>{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="how" className="aband reveal">
          <h2>Three steps.</h2>
          <div className="acols">
            {STEPS.map(([title, detail], i) => (
              <article key={title}>
                <h3>{i + 1}. {title}</h3>
                <p>{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="asection reveal">
          <h2>Questions.</h2>
          <div className="afaq">
            {FAQ.map(([q, a], i) => (
              <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>
            ))}
          </div>
        </section>

        <section className="aband reveal">
          <h2>Ready to skip the wait?</h2>
          <p className="asub">Find a shop near you in a few taps.</p>
          <p className="alinks">
            <Link href="/explore">Find a shop <span aria-hidden="true">›</span></Link>
            {orgUrl && <a href={orgUrl}>I run a shop <span aria-hidden="true">›</span></a>}
          </p>
        </section>
      </main>

      <footer className="afoot">
        <div className="afoot-in">
          <div className="acols foot">
            <div><b>Product</b><Link href="/explore">Find a shop</Link><a href="#how">How it works</a></div>
            {orgUrl && <div><b>Shops</b><a href={orgUrl}>Qline for shops</a></div>}
          </div>
          <p>Copyright © {year} Qline.</p>
        </div>
      </footer>
    </div>
  );
}
