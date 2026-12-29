import { Link } from 'react-router-dom';
import './landing.css';

const quarters = [
  ['Q1', 'Foundation', 'January – March', '90 days', '#56846d'],
  ['Q2', 'Build & Grow', 'April – June', '91 days', '#bd8d44'],
  ['Q3', 'Accelerate', 'July – September', '92 days', '#6e81b8'],
  ['Q4', 'Achieve & Reflect', 'October – December', '92 days', '#b9765d'],
];

const features = [
  ['▤', 'Quarterly roadmap', 'Define meaningful quarterly goals and break them into monthly milestones without losing sight of the year.'],
  ['▦', 'Daily execution', 'Schedule work on any day, set priorities, and move each action from planned to completed.'],
  ['▥', 'Progress insights', 'Compare planned and completed work, review your rhythm, and adjust the next quarter with confidence.'],
];

function ProductPreview() {
  return (
    <div className="landing-preview" aria-label="Illustrative QuarterPath dashboard preview">
      <span className="preview-label">Sample dashboard preview</span>
      <div className="preview-window" aria-hidden="true">
        <div className="preview-toolbar"><span>● ● ●</span><b>QuarterPath · 2027 Workspace</b><span>↗</span></div>
        <div className="preview-layout">
          <aside><strong>◈ QuarterPath</strong><span className="selected">⌂ Overview</span><span>▤ Quarters</span><span>▦ Calendar</span><span>▥ Reports</span><span>✎ Review</span><small>2027 Workspace</small></aside>
          <div className="preview-content">
            <small>Your 2027 workspace</small><h2>Good day, Wishvanath.</h2>
            <div className="preview-banner"><div><b>Q1 is underway.</b><span>Build momentum, one action at a time.</span></div><div className="preview-ring">57%</div></div>
            <div className="preview-stats"><div>Scheduled<b>35</b></div><div>Completed<b>20</b></div><div>Outstanding<b>15</b></div></div>
            <small>2027 quarterly roadmap</small>
            <div className="preview-quarters">{quarters.map(([label], index) => <div key={label}><b>{label}</b><span>{index === 0 ? 'Jan–Mar' : index === 1 ? 'Apr–Jun' : index === 2 ? 'Jul–Sep' : 'Oct–Dec'}</span><i><em style={{ width: index === 0 ? '57%' : '0' }} /></i></div>)}</div>
            <div className="preview-panels"><div><b>Daily focus · 18 Jan</b><span>✓ Sketch calendar interactions</span><span>✓ Evening walk</span><span>○ Design dashboard structure</span></div><div><b>Quarter activity</b><div className="preview-bars">{[95, 69, 26, 12, 30, 7].map((height, index) => <i key={height} style={{ height: `${height}%` }} data-alt={index % 2 === 1} />)}</div></div></div>
          </div>
        </div>
      </div>
      <div className="preview-toast"><span>✓</span><div><b>20 tasks completed</b><small>Progress worth celebrating.</small></div></div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-shell"><nav className="landing-nav" aria-label="Landing navigation"><a className="landing-logo" href="#top"><span>◈</span>QuarterPath</a><div className="landing-links"><a href="#features">Features</a><a href="#how-it-works">How it works</a></div><div className="landing-actions"><Link className="button text" to="/login">Log in</Link><Link className="button primary" to="/signup">Sign up <span>↗</span></Link></div></nav></header>
      <main id="top">
        <section className="landing-shell landing-hero"><div><p className="landing-kicker">Your personal 2027 planner</p><h1>Make 2027 the year you <em>follow through.</em></h1><p className="landing-lede">Turn your biggest goals into quarterly plans, daily actions and visible progress. Organize the year around what matters to you.</p><div className="landing-actions hero-actions"><Link className="button primary large" to="/signup">Start planning your year <span>→</span></Link><Link className="button secondary large" to="/login">Explore the demo</Link></div><div className="hero-checks"><span>✓ 4 focused quarters</span><span>✓ Daily execution</span><span>✓ Progress insights</span></div></div><ProductPreview /></section>
        <section className="landing-facts" aria-label="Year overview"><div><b>365</b><span>Days of opportunity</span></div><div><b>12</b><span>Monthly milestones</span></div><div><b>4</b><span>Focused quarters</span></div><div><b>1</b><span>Connected workspace</span></div></section>
        <section className="landing-shell landing-section" id="features"><div className="section-heading"><p className="landing-kicker">Plan with clarity</p><h2>Everything you need to stay on course.</h2><p>Move seamlessly from your annual vision to the work that needs your attention today.</p></div><div className="feature-grid">{features.map(([icon, title, text]) => <article key={title}><span>{icon}</span><h3>{title}</h3><p>{text}</p></article>)}</div></section>
        <section className="quarter-section" id="how-it-works"><div className="landing-shell"><div className="section-heading"><p className="landing-kicker">A year made manageable</p><h2>Four chapters. Your own direction.</h2><p>Start with a vision for 2027, define your next quarter, then take one purposeful action each day.</p></div><div className="landing-quarter-grid">{quarters.map(([label, title, dates, days, color]) => <article key={label} style={{ '--quarter-color': color }}><strong>{label}</strong><h3>{title}</h3><p>{dates}</p><small>{days}</small></article>)}</div></div></section>
        <section className="landing-shell landing-section"><div className="landing-cta"><div><h2>Make room for your goals.</h2><p>Build a year you can look back on with pride.</p></div><Link className="button gold large" to="/signup">Create your planner →</Link></div></section>
      </main>
      <footer className="landing-shell landing-footer"><div><strong>QuarterPath</strong> · Your year. Your goals. Your progress.</div><div><a href="#features">Features</a><Link to="/login">Log in</Link><Link to="/signup">Sign up</Link></div><span>2027 · React preview</span></footer>
    </div>
  );
}
