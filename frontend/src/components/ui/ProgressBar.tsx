export default function ProgressBar({
  label,
  value = 0,
  displayValue,
}: {
  label?: string;
  value?: number;
  displayValue?: string;
}) {
  const safeValue = Math.min(100, Math.max(0, value));
  return (
    <div className="ui-progress">
      {label && (
        <div className="ui-progress__label">
          <span>{label}</span>
          <strong>{displayValue ?? `${safeValue}%`}</strong>
        </div>
      )}
      <div
        className="ui-progress__track"
        role="progressbar"
        aria-label={label || 'Progress'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={safeValue}
      >
        <span style={{ width: `${safeValue}%` }} />
      </div>
    </div>
  );
}
