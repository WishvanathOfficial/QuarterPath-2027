export default function Toast({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div className="ui-toast" role="status" aria-live="polite">
      <span>✓</span>
      {message}
    </div>
  );
}
