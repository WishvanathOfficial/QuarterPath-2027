import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './authState.js';
import { Logo } from '../landing/LandingPage';
import './auth.scss';

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const isSignUp = mode === 'signup';
  const { ready, user, signIn, signInDemo, signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [visiblePasswords, setVisiblePasswords] = useState({ password: false, confirm: false });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setForm({ name: '', email: '', password: '', confirm: '' });
    setVisiblePasswords({ password: false, confirm: false });
    setError('');
    setSubmitting(false);
  }, [isSignUp]);

  const destination = location.state?.from?.pathname || '/dashboard';
  if (!ready) return null;
  if (user) return <Navigate to={destination} replace />;

  const update = ({ target }: ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [target.name]: target.value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError('');
    const email = form.email.trim();
    if (!email || !form.password) return setError('Enter your email and password.');
    if (isSignUp && (!form.name.trim() || form.password.length < 8 || form.password.length > 128)) {
      return setError('Enter your name and a password of 8–128 characters.');
    }
    if (isSignUp && form.password !== form.confirm) return setError('Your passwords don’t match.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('Enter a valid email address.');
    setSubmitting(true);
    try {
      if (isSignUp) await signUp({ ...form, email });
      else await signIn({ ...form, email });
      navigate(destination, { replace: true });
    } catch (caughtError) {
      setError(
        typeof caughtError === 'string'
          ? caughtError
          : caughtError instanceof Error
            ? caughtError.message
            : 'Authentication failed. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function openDemo() {
    await signInDemo();
    navigate(destination, { replace: true });
  }

  return (
    <div className="auth-page">
      <aside className="auth-art">
        <Link className="auth-logo" to="/">
          <Logo light />
          QuarterPath
        </Link>
        <div className="auth-art-copy">
          <p className="auth-kicker">Make every quarter count</p>
          <h1>
            A clearer path to <em>your best year.</em>
          </h1>
          <p>Give every quarter a focus and each day a plan.</p>
          <div className="auth-quarter-grid">
            {[
              ['Q1', 'Foundation', 'January – March'],
              ['Q2', 'Build & Grow', 'April – June'],
              ['Q3', 'Accelerate', 'July – September'],
              ['Q4', 'Achieve & Reflect', 'October – December'],
            ].map(([quarter, title, dates]) => (
              <div key={quarter}>
                <b>{quarter}</b>
                <span>{title}</span>
                <small>{dates}</small>
              </div>
            ))}
          </div>
        </div>
        <small>QuarterPath 2027</small>
      </aside>
      <main className="auth-main">
        <div className="auth-mobile-logo">
          <Link className="auth-logo" to="/">
            <Logo />
            QuarterPath
          </Link>
        </div>
        <div className="auth-top">
          <Link to="/">Back to home</Link>
          <span>
            {isSignUp ? (
              <>
                Already have an account? <Link to="/login">Log in</Link>
              </>
            ) : (
              <>
                New to QuarterPath? <Link to="/signup">Sign up</Link>
              </>
            )}
          </span>
        </div>
        <section className="auth-panel" aria-labelledby="auth-title">
          <p className="auth-panel-kicker">
            {isSignUp ? 'Your 2027 journey starts here' : 'Welcome back'}
          </p>
          <h2 id="auth-title">{isSignUp ? 'Create your account' : 'Welcome back.'}</h2>
          <p>
            {isSignUp
              ? 'Create a personal workspace for your quarterly plans and daily goals.'
              : 'Log in to your 2027 planner and pick up where you left off.'}
          </p>
          <form className="auth-form" onSubmit={submit} noValidate>
            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}
            {isSignUp && (
              <div className="auth-field">
                <label htmlFor="auth-name">Full name</label>
                <input
                  id="auth-name"
                  name="name"
                  autoComplete="name"
                  maxLength={80}
                  required
                  value={form.name}
                  onChange={update}
                  placeholder="Your name"
                  autoFocus
                />
              </div>
            )}
            <div className="auth-field">
              <label htmlFor="auth-email">Email address</label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                value={form.email}
                onChange={update}
                placeholder="you@example.com"
                autoFocus={!isSignUp}
              />
            </div>
            <div className="auth-field">
              <label htmlFor="auth-password">Password</label>
              <div className="password-field">
                <input
                  id="auth-password"
                  name="password"
                  type={visiblePasswords.password ? 'text' : 'password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  minLength={8}
                  maxLength={128}
                  required
                  value={form.password}
                  onChange={update}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  aria-controls="auth-password"
                  aria-pressed={Boolean(visiblePasswords.password)}
                  onClick={() =>
                    setVisiblePasswords((current) => ({ ...current, password: !current.password }))
                  }
                  aria-label={`${visiblePasswords.password ? 'Hide' : 'Show'} password`}
                >
                  {visiblePasswords.password ? 'Hide' : 'Show'}
                </button>
              </div>
              {isSignUp && (
                <small className="auth-field-hint">
                  Use at least 8 characters for your test password.
                </small>
              )}
            </div>
            {isSignUp && (
              <div className="auth-field">
                <label htmlFor="auth-confirm">Confirm password</label>
                <div className="password-field">
                  <input
                    id="auth-confirm"
                    name="confirm"
                    type={visiblePasswords.confirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                    value={form.confirm}
                    onChange={update}
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    aria-controls="auth-confirm"
                    aria-pressed={Boolean(visiblePasswords.confirm)}
                    onClick={() =>
                      setVisiblePasswords((current) => ({ ...current, confirm: !current.confirm }))
                    }
                    aria-label={`${visiblePasswords.confirm ? 'Hide' : 'Show'} confirm password`}
                  >
                    {visiblePasswords.confirm ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
            )}
            <button className="auth-submit" type="submit" disabled={submitting}>
              {submitting
                ? isSignUp
                  ? 'Creating account…'
                  : 'Logging in…'
                : isSignUp
                  ? 'Create account'
                  : 'Log in'}
            </button>
            <div className="auth-notice">
              Sign in to save your planner. Existing browser profiles stay on this device.
            </div>
          </form>
          <div className="auth-divider">
            <span>or</span>
          </div>
          <button disabled={submitting} className="auth-demo" type="button" onClick={openDemo}>
            Explore demo
          </button>
          <p className="auth-switch">
            {isSignUp ? (
              <>
                Already have an account? <Link to="/login">Log in</Link>
              </>
            ) : (
              <>
                Don’t have an account? <Link to="/signup">Create an account</Link>
              </>
            )}
          </p>
        </section>
        <small className="auth-foot">QuarterPath · 2027 planner</small>
      </main>
    </div>
  );
}
