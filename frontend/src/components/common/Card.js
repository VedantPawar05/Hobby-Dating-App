import React from 'react';

export function Card({ children, className = '', hover = false, ...props }) {
  return (
    <div
      className={`bg-light-surface-container border border-light-outline-variant rounded-lg overflow-hidden transition-all duration-state-change shadow-[0_1px_2px_rgba(23,35,31,0.04)] ${
        hover ? 'hover:border-light-outline hover:shadow-[0_6px_16px_rgba(23,35,31,0.06)]' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '' }) {
  return <div className={`p-5 border-b border-light-outline-variant ${className}`}>{children}</div>;
}

export function CardBody({ children, className = '' }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}

export function CardFooter({ children, className = '' }) {
  return (
    <div className={`p-4 bg-light-surface border-t border-light-outline-variant ${className}`}>
      {children}
    </div>
  );
}

export default Card;
