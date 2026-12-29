import Badge from '../../components/ui/Badge.jsx';
import Card from '../../components/ui/Card.jsx';
import ProgressBar from '../../components/ui/ProgressBar.jsx';

const quarters = [
  ['Q1', 'Foundation & clarity', 'Jan – Mar'],
  ['Q2', 'Build & momentum', 'Apr – Jun'],
  ['Q3', 'Expand & refine', 'Jul – Sep'],
  ['Q4', 'Complete & reflect', 'Oct – Dec'],
];

export default function DashboardPage() {
  return (
    <section className="page">
      <p className="eyebrow">2027 at a glance</p>
      <h1>Build the year one quarter at a time.</h1>
      <p className="lede">Turn annual direction into focused goals, scheduled work, and a steady review rhythm.</p>
      <Card className="hero-card">
        <div><small>Annual vision</small><h2>A calmer, more intentional year.</h2><p>Define what matters, then let each quarter carry a manageable part of the plan.</p></div>
        <div className="progress-ring">0%<small>complete</small></div>
      </Card>
      <div className="stats">
        {[['Quarters', '4', '2027 roadmap'], ['Active goals', '0', 'Start with Q1'], ['Scheduled tasks', '0', 'Plan your first day'], ['Reviews', '0', 'Reflect as you go']].map(([label, value, hint], index) => <Card className="stat-card" key={label}><div><span>{label}</span><Badge tone={index === 0 ? 'green' : 'neutral'}>{index === 0 ? 'Ready' : 'Empty'}</Badge></div><strong>{value}</strong><small>{hint}</small></Card>)}
      </div>
      <h2>Your four chapters</h2>
      <div className="quarter-grid">
        {quarters.map(([label, title, dates]) => <Card as="article" className="quarter-card" key={label}><strong>{label}</strong><h3>{title}</h3><small>{dates}</small><ProgressBar value={0} label={`${label} progress`} /></Card>)}
      </div>
    </section>
  );
}
