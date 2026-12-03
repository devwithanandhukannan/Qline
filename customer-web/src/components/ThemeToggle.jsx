'use client';
import { useEffect, useState } from 'react';

const KEY = 'qline:theme';

function activeTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function paintTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#000000' : '#ffffff');
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState(null);

  useEffect(() => {
    const current = activeTheme();
    paintTheme(current);
    setTheme(current);
  }, []);

  function toggle() {
    const next = activeTheme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch {}
    paintTheme(next);
    setTheme(next);
  }

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-label={theme === 'dark' ? 'Use light theme' : theme === 'light' ? 'Use dark theme' : 'Toggle color theme'}
    >
      <svg className="theme-sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.2M12 19.3v2.2M4.8 4.8l1.6 1.6M17.6 17.6l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6" />
      </svg>
      <svg className="theme-moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M16.2 3.4A8.2 8.2 0 1 0 20.6 14 6.5 6.5 0 0 1 16.2 3.4Z" />
      </svg>
    </button>
  );
}
