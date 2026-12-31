import { createElement, type ElementType, type HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
}

export default function Card({ as = 'div', children, className = '', ...props }: CardProps) {
  return createElement(as, { className: `ui-card ${className}`.trim(), ...props }, children);
}
