import type { ButtonHTMLAttributes } from 'react';
import { useAppSelector } from '../../app/hooks';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: string;
}

export default function Button({
  children,
  className = '',
  variant = 'primary',
  disabled,
  ...props
}: ButtonProps) {
  const saving = useAppSelector(
    (state) => !state.auth.user?.demo && state.planner.status === 'loading' && !!state.planner.plan,
  );
  const busy = saving && props.type === 'submit';
  return (
    <button
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`ui-button ui-button--${variant} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
