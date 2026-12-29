export default function EmptyState({ action, description, icon = '◇', title }) {
  return <div className="ui-empty"><span aria-hidden="true">{icon}</span><strong>{title}</strong><p>{description}</p>{action}</div>;
}
