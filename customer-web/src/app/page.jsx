'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { useReveal, useScrolled, cx } from '@/components/ui';
import { Scissors, Gem, Coffee, Store } from '@/components/icons';
import { BookTokenArt, FindShopArt, WalkInArt } from '@/components/HowItWorksArt';
import { display, mono, sans } from '@/lib/landingFont';

const TILES = [
  ['Barbers', Scissors],
  ['Salons', Gem],
  ['Cafes and tables', Coffee],
  ['And more shops', Store],
];
const WHY = [
  ['Honest waits', 'The estimate counts the people ahead, and the shop’s own service times.'],
  ['Clear limits', 'Shops set hours and queue limits, so you never join a line that cannot finish today.'],
  ['One minute sign up', 'A six digit code to your email, or Google. No passwords to remember.'],
];
const STEPS = [
  ['1. Find your shop', 'Scan the QR on the wall or search by name or area.', FindShopArt],
  ['2. Join the queue', 'Leave your name and take a live token. No account needed.', BookTokenArt],
  ['3. Walk in on time', 'Watch your turn live, then rate the visit.', WalkInArt],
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
    <div className={cx('land', display.variable, sans.variable, mono.variable)}>
      <header className={cx('topbar', scrolled && 'scrolled')}>
        <div className="topbar-in">
          <Link href="/" className="land-mark">Qline</Link>
          <div className="grow" />
          {orgUrl && <a href={orgUrl} className="land-quiet">For shops</a>}
          <Link href={user ? '/explore' : '/login'} className="btn sm">{user ? 'Open app' : 'Sign in'}</Link>
        </div>
      </header>

      <main>
        <div className="land-wrap">
          <section className="land-hero">
            <div className="enter">
              <p className="land-kicker">Live queue</p>
              <h1>Skip the wait.<br />Join the queue.<br />Walk in on time.</h1>
              <p className="lede">See your turn live at your local barber, salon or cafe, and walk in right on time.</p>
              <div className="land-cta">
                <Link href="/explore" className="btn">Find a shop</Link>
                <Link href="/explore?scan=1" className="land-textlink">Scan a QR code</Link>
              </div>
            </div>
            <figure className="land-frame enter">
              <figcaption className="land-meta"><span>Token 14</span><span>Your place, live</span></figcaption>
              <div className="land-shot">
                <img src="/hero-stage.jpg" alt="A person waiting with a Qline token numbered 14" />
              </div>
            </figure>
          </section>

          <section className="land-section reveal">
            <h2>No more guessing how long it will take. Qline shows the real line, then tells you when to leave.</h2>
            <ul className="land-shops">
              {TILES.map(([label, Icon]) => (
                <li key={label}><Icon />{label}</li>
              ))}
            </ul>
          </section>
        </div>

        <section className="land-band reveal">
          <div className="land-wrap">
            <p className="land-kicker">What is Qline</p>
            <p className="land-statement">Qline is a free, simple queue for local shops. <span>Customers join from their phone. Shops run the line from theirs. Nobody waits in the dark.</span></p>
            <div className="land-words"><span>Live queue</span><span>QR scan</span><span>Your name</span><span>Email code</span><span>Google sign in</span><span>Ratings</span></div>
          </div>
        </section>

        <div className="land-wrap">
          <section className="land-section reveal">
            <div className="land-head">
              <p className="land-kicker">Why Qline</p>
              <h2>Built for the customer first</h2>
            </div>
            <div className="land-why">
              {WHY.map(([title, detail], i) => (
                <article key={title}>
                  <span className="land-idx">0{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </article>
              ))}
            </div>
          </section>

          <section id="how" className="land-section reveal">
            <div className="land-head">
              <p className="land-kicker">How it works</p>
              <h2>Three steps, then you walk in</h2>
            </div>
            <div className="land-steps">
              {STEPS.map(([title, detail, Art]) => (
                <div key={title} className="land-step">
                  <div className="art"><Art /></div>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="land-section reveal">
            <div className="land-head">
              <p className="land-kicker">Questions</p>
              <h2>Before you join</h2>
            </div>
            <div className="land-faq">
              {FAQ.map(([q, a], i) => (
                <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>
              ))}
            </div>
          </section>

          <section className="land-close reveal">
            <div>
              <h2>Ready to skip the wait?</h2>
              <p>Find a shop near you in a few taps.</p>
            </div>
            <div className="btns">
              <Link href="/explore" className="btn">Find a shop</Link>
              {orgUrl && <a href={orgUrl} className="btn secondary">I run a shop</a>}
            </div>
          </section>
        </div>
      </main>

      <footer className="land-foot">
        <div className="land-wrap">
          <div className="cols">
            <div><b>Product</b><Link href="/explore">Find a shop</Link><a href="#how">How it works</a></div>
            {orgUrl && <div><b>Shops</b><a href={orgUrl}>Qline for shops</a></div>}
          </div>
          <div className="bottom"><span className="logo">Qline</span><span>{year} Qline</span></div>
        </div>
      </footer>
    </div>
  );
}
