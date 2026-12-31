import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/authState.js';
import './landing.scss';

const quarters = ['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Oct – Dec'];
const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const examples = [
  'Set a weekly running routine',
  'Run 3 km without stopping',
  'Complete a 5K',
  'Choose a side project',
  'Build a working prototype',
  'Share a first release',
  'Choose a new skill',
  'Complete a short course',
  'Put your skills to work',
  'Review your goals',
  'Finish open projects',
  'Reflect on the year',
];

export function Logo({ light = false }: { light?: boolean }) {
  const green = light ? '#e3f2da' : '#17523d';
  return (
    <svg className="qp-logo-mark" aria-hidden="true" viewBox="0 0 40 40">
      <path fill={green} d="M1 18.6A18 18 0 0 1 18.6 1v17.6Z" />
      <path fill="#e4a036" d="M21.4 1A18 18 0 0 1 39 18.6H21.4Z" />
      <path fill="#79a68a" d="M1 21.4h17.6V39A18 18 0 0 1 1 21.4Z" />
      <path fill={green} d="M21.4 21.4H39A18 18 0 0 1 21.4 39Z" />
    </svg>
  );
}

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths = {
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1" />
      </>
    ),
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    check: <path d="M20 12v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h9M8 11l4 4L22 5" />,
    play: (
      <>
        <circle cx="12" cy="12" r="9.8" />
        <path d="M10 8.5 15.5 12 10 15.5Z" fill="currentColor" />
      </>
    ),
    home: <path d="M3 10 12 3l9 7v11h-6v-7H9v7H3z" />,
    chart: <path d="M3 3v18h18M8 16v-5m5 5V5m5 11V8" />,
    review: (
      <path d="M20 14v4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h5M9 12l10-10 3 3-10 10-4 1Z" />
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="m9 4 1-2h4l1 2 2 1 2 .2 2 3.5-1 2v2.6l1 2-2 3.5-2 .2-2 1-1 2h-4l-1-2-2-1-2-.2-2-3.5 1-2v-2.6l-1-2 2-3.5L7 5Z" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.7"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name as keyof typeof paths]}
    </svg>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();
  const { user, signInDemo, signOut } = useAuth();
  const pageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState('quarters');
  const [selected, setSelected] = useState<number | null>(null);
  const items = scale === 'quarters' ? quarters : months;
  const start = scale === 'quarters' ? (selected ?? 0) * 3 : (selected ?? 0);
  const count = scale === 'quarters' ? 3 : 1;
  useEffect(() => {
    const root = pageRef.current;
    if (
      !root ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window)
    )
      return undefined;
    const observer = new IntersectionObserver(
      (entries, activeObserver) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          activeObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -24px 0px' },
    );
    root.classList.add('qp-motion-ready');
    root.querySelectorAll('[data-reveal]').forEach((element) => observer.observe(element));
    return () => {
      observer.disconnect();
      root.classList.remove('qp-motion-ready');
    };
  }, []);
  async function exploreDemo() {
    await signInDemo();
    navigate('/dashboard');
  }

  return (
    <div className="qp-public" id="home" ref={pageRef}>
      <div className="qp-summit">
        <header className="qp-bound">
          <nav className="qp-mast" aria-label="Main">
            <a className="qp-brand" href="#home">
              <Logo />
              QuarterPath
            </a>
            <div className="qp-links">
              <a href="#overview">Year overview</a>
              <a href="#how-it-works">How it works</a>
              <a href="#faq">FAQ</a>
            </div>
            <div className="qp-account">
              {user ? (
                <>
                  <Link className="qp-button qp-primary" to="/dashboard">
                    Dashboard
                  </Link>
                  <button className="qp-button qp-text" type="button" onClick={signOut}>
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link className="qp-button qp-text" to="/login">
                    Log in
                  </Link>
                  <Link className="qp-button qp-primary" to="/signup">
                    Sign up
                  </Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <div className="qp-bound qp-intro">
          <div className="qp-kicker">
            <Icon name="calendar" />
            2027 Personal Planner
          </div>
          <h1>
            Your year, one
            <br />
            <em>quarter at a time.</em>
          </h1>
          <p>
            Turn your 2027 goals into quarterly milestones, monthly plans, and daily tasks you can
            check off.
          </p>
          <div className="qp-intro-actions">
            <Link className="qp-button qp-primary" to={user ? '/dashboard' : '/signup'}>
              {user ? 'Open dashboard' : 'Start planning'}
            </Link>
            {!user && (
              <button className="qp-button qp-demo" type="button" onClick={exploreDemo}>
                <Icon name="play" size={21} />
                Explore demo
              </button>
            )}
          </div>
        </div>
      </div>
      <main>
        <section
          className="qp-bound qp-overview"
          id="overview"
          aria-labelledby="qp-map-title"
          data-reveal
        >
          <div className="qp-map-title">
            <h2 id="qp-map-title">2027 at a glance</h2>
            <div className="qp-segments" role="group" aria-label="View year by">
              <button
                type="button"
                aria-pressed={scale === 'quarters'}
                onClick={() => {
                  setScale('quarters');
                  setSelected(null);
                }}
              >
                <Icon name="grid" size={16} />
                Quarters
              </button>
              <button
                type="button"
                aria-pressed={scale === 'months'}
                onClick={() => {
                  setScale('months');
                  setSelected(null);
                }}
              >
                <Icon name="calendar" size={17} />
                Months
              </button>
            </div>
          </div>
          <div className={`qp-seasons ${scale === 'months' ? 'qp-by-month' : ''}`}>
            {items.map((item, index) => {
              const season = scale === 'quarters' ? index + 1 : Math.floor(index / 3) + 1;
              const title = scale === 'quarters' ? `Q${season}` : item;
              const range =
                scale === 'quarters'
                  ? item
                  : `Q${season} · ${new Date(2027, index + 1, 0).getDate()} days`;
              return (
                <button
                  key={title}
                  type="button"
                  className={`qp-season qp-season-${season}`}
                  aria-controls="qp-detail"
                  aria-expanded={selected === index}
                  onClick={() => setSelected(selected === index ? null : index)}
                >
                  <b>{title}</b>
                  <span>{range}</span>
                  <i aria-hidden="true" />
                </button>
              );
            })}
          </div>
          {selected !== null && (
            <div className="qp-detail" id="qp-detail" aria-live="polite">
              <div className="qp-sample-title">
                Example {count === 1 ? 'milestone' : 'milestones'} · Q{Math.floor(start / 3) + 1}
              </div>
              <div className="qp-sample-months">
                {examples.slice(start, start + count).map((example, index) => (
                  <div key={example}>
                    <b>{months[start + index]}</b>
                    <p>{example}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
        <section className="qp-bound qp-explainer" id="how-it-works" data-reveal>
          <h2>How it works</h2>
          <div className="qp-steps">
            <article data-reveal>
              <Icon name="grid" size={34} />
              <h3>Choose a quarterly goal</h3>
              <p>
                Give each quarter a theme and a clear outcome. For example, aim to run your first 5K
                by March.
              </p>
            </article>
            <article data-reveal>
              <Icon name="calendar" size={34} />
              <h3>Set monthly milestones</h3>
              <p>
                Start with a 1 km jog in January, build to 3 km in February, then run the full
                distance in March.
              </p>
            </article>
            <article data-reveal>
              <Icon name="check" size={34} />
              <h3>Plan your days</h3>
              <p>
                Schedule your runs, check them off, and review your progress before planning the
                next quarter.
              </p>
            </article>
          </div>
        </section>
        <section className="qp-bound qp-questions" id="faq" data-reveal>
          <h2>Frequently asked questions</h2>
          <div>
            {[
              <details key="ahead" data-reveal>
                <summary>Can I plan ahead?</summary>
                <p>
                  Yes. Open any quarter on your dashboard to set goals and monthly milestones. You
                  can schedule tasks on any date in 2027.
                </p>
              </details>,
              <details key="progress" data-reveal>
                <summary>How is progress calculated?</summary>
                <p>
                  Each period shows the share of scheduled tasks you’ve completed, including those
                  planned for later. The completion log also shows when you did the work.
                </p>
              </details>,
              <details key="storage" data-reveal>
                <summary>Where are my plans saved?</summary>
                <p>
                  This version saves your planner in this browser. Use a test email and password to
                  create a local profile. Export a backup from Settings &amp; data before clearing
                  your browser or switching devices.
                </p>
              </details>,
              <details key="demo" data-reveal>
                <summary>Can I try the planner first?</summary>
                <p>
                  Explore demo opens a separate sample workspace for January 2027. Log out and sign
                  up when you’re ready to start your own plan.
                </p>
              </details>,
            ]}
          </div>
        </section>
      </main>
      <footer className="qp-bound qp-bottom">
        <a className="qp-brand" href="#home">
          <Logo />
          QuarterPath
        </a>
        <Link className="qp-button qp-primary" to={user ? '/dashboard' : '/signup'}>
          {user ? 'Open dashboard' : 'Start planning'}
        </Link>
      </footer>
    </div>
  );
}
