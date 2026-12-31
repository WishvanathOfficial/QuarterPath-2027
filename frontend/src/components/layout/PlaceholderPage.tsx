import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';

export default function PlaceholderPage({ title }: { title: string }) {
  return (
    <section className="page">
      <p className="eyebrow">QuarterPath module</p>
      <h1>{title}</h1>
      <Card className="empty-state">
        <EmptyState
          title={`${title} foundation is ready.`}
          description="The feature folder and route boundary are in place for implementation from the approved wireframe."
        />
      </Card>
    </section>
  );
}
