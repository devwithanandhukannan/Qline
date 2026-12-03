'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { useReveal, useScrolled, cx } from '@/components/ui';
import ThemeToggle from '@/components/ThemeToggle';
import { Calendar, Lock, Users } from '@/components/icons';

const CARDS = [
  [Calendar, 'Hours and days off', 'Weekly hours, split shifts and a day you need to close. The queue stops when you close.'],
  [Users, 'Today’s queue', 'See who is waiting, start a chair, add a walk-in, and pause when you need a breather.'],
  [Lock, 'A counter PIN', 'Leave the phone on the counter. A 4 digit PIN stops anyone else from tapping Start.'],
];
const STEPS = [
  ['Create your shop', 'Name, area, services and prices.'],
  ['Set hours and limits', 'Opening times, days off, queue size.'],
  ['Print your QR', 'Stick it on the wall. Done.'],
];
const FAQ = [
  ['Is it free for shops?', 'Yes. Qline is built to run free for small shops.'],
  ['Do my customers need an app?', 'No. They scan the QR and it opens in their browser.'],
  ['Can I close for a day?', 'Yes. Close a single date. People still waiting are told on their ticket.'],
];

export default function Landing() {
  const { user, ready } = useAuth();
  const scrolled = useScrolled();
  useReveal();
  const cta = ready && user ? { href: '/dashboard', label: 'Open dashboard' } : { href: '/login', label: 'Set up your shop' };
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
            <span>For shops</span>
            <Link href={cta.href}>{ready && user ? 'Open dashboard' : 'Sign in'}</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="ahero">
          <div className="ahero-copy enter">
            <h1>Run your queue.<span>Not your stress.</span></h1>
            <p className="asub">A free queue for barbers, salons and cafes. Set your hours once, put a QR code on the wall, and let customers line up on their phones.</p>
            <p className="alinks">
              <Link href={cta.href}>{cta.label}</Link>
              <a href="#how">See how it works</a>
            </p>
          </div>
          <figure className="aboard queue enter">
            <img src="/today.jpg" alt="" />
            <figcaption>Today</figcaption>
            <ol>
              <li><b>Now</b><span>In the chair</span></li>
              <li><b>Next</b><span>About 15 min</span></li>
              <li><b>After</b><span>About 30 min</span></li>
            </ol>
          </figure>
        </section>

        <section className="asection reveal">
          <h2>Set your limits once.</h2>
          <p className="asub">Qline keeps the line honest, even on your busiest day.</p>
          <div className="acols">
            {CARDS.map(([Icon, title, detail]) => (
              <article key={title}>
                <Icon />
                <h3>{title}</h3>
                <p>{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="how" className="aband reveal">
          <h2>Three steps.</h2>
          <p className="asub">Then the QR goes on the wall.</p>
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
          <h2>Ready to calm the chaos?</h2>
          <p className="asub">Set up your shop in a few minutes.</p>
          <p className="alinks">
            <Link href={cta.href}>{cta.label}</Link>
          </p>
        </section>
      </main>

      <footer className="afoot">
        <div className="afoot-in">
          <p>Copyright © {year} Qline.</p>
        </div>
      </footer>
    </div>
  );
}
