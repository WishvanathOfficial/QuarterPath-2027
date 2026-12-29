import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './authState.js';
import './auth.css';

export default function AuthPage({ mode }) {
  const isSignUp = mode === 'signup';
  const { user, signIn, signInDemo, signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const destination = location.state?.from?.pathname || '/dashboard';
  if (user) return <Navigate to={destination} replace />;

  const update = ({ target }) => setForm((current) => ({ ...current, [target.name]: target.value }));

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (isSignUp && form.name.trim().length < 2) return setError('Please enter your full name.');
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setError('Please enter a valid email address.');
    if (form.password.length < 8) return setError('Password must contain at least 8 characters.');
    if (isSignUp && form.password !== form.confirm) return setError('The passwords do not match.');
    setSubmitting(true);
    try {
      if (isSignUp) await signUp(form);
      else await signIn(form);
      navigate(destination, { replace: true });
    } catch (caughtError) {
      setError(caughtError.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function openDemo() {
    signInDemo();
    navigate(destination, { replace: true });
  }

  return (
    <div className="auth-page">
      <aside className="auth-art">
        <Link className="auth-logo" to="/"><span>◈</span>QuarterPath</Link>
        <div className="auth-art-copy"><p className="auth-kicker">Make every quarter count</p><h1>A clearer path to <em>your best year.</em></h1><p>From a big annual vision to small daily wins. Plan your year, measure your progress and keep moving forward.</p><div className="auth-quarter-grid">{[['Q1', 'Foundation', 'January – March'], ['Q2', 'Build & Grow', 'April – June'], ['Q3', 'Accelerate', 'July – September'], ['Q4', 'Achieve & Reflect', 'October – December']].map(([quarter, title, dates]) => <div key={quarter}><b>{quarter}</b><span>{title}</span><small>{dates}</small></div>)}</div></div>
        <small>QuarterPath · Personal goal & execution management</small>
      </aside>
      <main className="auth-main">
        <div className="auth-mobile-logo"><Link className="auth-logo" to="/"><span>◈</span>QuarterPath</Link></div>
        <div className="auth-top"><Link to="/">← Back to home</Link><span>{isSignUp ? <>Already have an account? <Link to="/login">Log in</Link></> : <>New to QuarterPath? <Link to="/signup">Sign up</Link></>}</span></div>
        <section className="auth-panel" aria-labelledby="auth-title">
          <p className="auth-kicker">{isSignUp ? 'Your 2027 journey starts here' : 'Welcome back'}</p>
          <h2 id="auth-title">{isSignUp ? 'Create your account' : 'Welcome back.'}</h2>
          <p>{isSignUp ? 'Create a personal workspace for your quarterly plans and daily goals.' : 'Log in to your 2027 planner and pick up where you left off.'}</p>
          <form className="auth-form" onSubmit={submit} noValidate>
            {error && <div className="auth-error" role="alert">{error}</div>}
            {isSignUp && <label>Full name<input name="name" autoComplete="name" value={form.name} onChange={update} placeholder="Your name" autoFocus /></label>}
            <label>Email address<input name="email" type="email" autoComplete="email" value={form.email} onChange={update} placeholder="you@example.com" autoFocus={!isSignUp} /></label>
            <label>Password<div className="password-field"><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={isSignUp ? 'new-password' : 'current-password'} value={form.password} onChange={update} placeholder="At least 8 characters" /><button type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={`${showPassword ? 'Hide' : 'Show'} password`}>{showPassword ? 'Hide' : 'Show'}</button></div></label>
            {isSignUp && <label>Confirm password<input name="confirm" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={form.confirm} onChange={update} placeholder="Repeat your password" /></label>}
            <button className="auth-submit" type="submit" disabled={submitting}>{submitting ? 'Please wait…' : isSignUp ? 'Create account →' : 'Log in →'}</button>
            <div className="auth-notice">Prototype only. Account details stay in this browser. Use test details, not a real password.</div>
          </form>
          <div className="auth-divider"><span>or</span></div>
          <button className="auth-demo" type="button" onClick={openDemo}>Sign in to demo workspace →</button>
          <p className="auth-switch">{isSignUp ? <>Already have an account? <Link to="/login">Log in</Link></> : <>Don’t have an account? <Link to="/signup">Create an account</Link></>}</p>
        </section>
        <small className="auth-foot">QuarterPath · Browser-local prototype</small>
      </main>
    </div>
  );
}
