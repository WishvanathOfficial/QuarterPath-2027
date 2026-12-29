import { createElement } from 'react';

export default function Card({ as = 'div', children, className = '', ...props }) {
  return createElement(as, { className: `ui-card ${className}`.trim(), ...props }, children);
}
