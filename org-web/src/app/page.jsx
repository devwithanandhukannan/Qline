'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { useReveal, useScrolled, cx } from '@/components/ui';
import { display, mono, sans } from '@/lib/landingFont';

const CARDS = [
  ['Hours and days off', 'Weekly hours, split shifts and a day you need to close. The queue stops when you close.'],
  ['Today’s queue', 'See who is waiting, start a chair, add a walk-in, and pause when you need a breather.'],
  ['A counter PIN', 'Leave the phone on the counter. A 4 digit PIN stops anyone else from tapping Start.'],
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
    <div className={cx('land', display.variable, sans.variable, mono.variable)}>
      <header className={cx('topbar', scrolled && 'scrolled')}>
        <div className="topbar-in">
          <Link href="/" className="land-mark">Qline</Link>
          <span className="land-quiet">for shops</span>
          <div className="grow" />
          <Link href={cta.href} className="btn sm">{ready && user ? 'Open dashboard' : 'Sign in'}</Link>
        </div>
      </header>

      <main>
        <div className="land-wrap">
          <section className="land-hero">
            <div className="enter">
              <p className="land-kicker">For shops</p>
              <h1>Run your queue.<br />Not your stress.</h1>
              <p className="lede">A free queue for barbers, salons and cafes. Set your hours once, put a QR code on the wall, and let customers line up on their phones.</p>
              <div className="land-cta">
                <Link href={cta.href} className="btn">{cta.label}</Link>
                <a href="#how" className="land-textlink">See how it works</a>
              </div>
            </div>
            <figure className="land-frame enter">
              <figcaption className="land-meta"><span>Now serving 12</span><span>Counter view</span></figcaption>
              <div className="land-shot">
                <img src="/hero-shop.jpg" alt="Shop counter with a live queue display and a QR code" />
              </div>
            </figure>
          </section>

          <section className="land-section reveal">
            <div className="land-head">
              <p className="land-kicker">The line</p>
              <h2>Set your limits once. Qline keeps the line honest, even on your busiest day.</h2>
            </div>
            <div className="land-notes">
              {CARDS.map(([title, detail], i) => (
                <article key={title}>
                  <span className="land-idx">0{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </article>
              ))}
            </div>
          </section>
        </div>

        <section className="land-band reveal" id="how">
          <div className="land-wrap">
            <p className="land-kicker">Set up</p>
            <h2 className="land-statement">Three steps, then the QR goes on the wall.</h2>
            <div className="land-steps">
              {STEPS.map(([title, detail], i) => (
                <div key={title} className="land-stepcard">
                  <span className="land-idx">0{i + 1}</span>
                  <b>{title}</b>
                  <span className="small">{detail}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="land-wrap">
          <section className="land-section reveal">
            <div className="land-head">
              <p className="land-kicker">Questions</p>
              <h2>Before you open the queue</h2>
            </div>
            <div className="land-faq">
              {FAQ.map(([q, a], i) => (
                <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>
              ))}
            </div>
          </section>

          <section className="land-close reveal">
            <div>
              <h2>Ready to calm the chaos?</h2>
              <p>Set up your shop in a few minutes.</p>
            </div>
            <div className="btns">
              <Link href={cta.href} className="btn">{cta.label}</Link>
            </div>
          </section>
        </div>
      </main>

      <footer className="land-foot">
        <div className="land-wrap">
          <div className="bottom"><span className="logo">Qline</span><span>{year} Qline</span></div>
        </div>
      </footer>
    </div>
  );
}
