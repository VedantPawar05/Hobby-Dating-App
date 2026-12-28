import React from 'react';

export function Card({ children, className = '', hover = false, ...props }) {
  return (
    <div
      className={`bg-white border border-[#123524]/12 rounded-3xl shadow-[0_4px_20px_-6px_rgba(18,53,36,0.06)] overflow-hidden transition-all duration-200 ease-out ${
        hover
          ? 'hover:-translate-y-0.5 hover:border-[#123524]/25 hover:shadow-[0_14px_30px_-10px_rgba(18,53,36,0.12)]'
          : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '' }) {
  return <div className={`p-6 border-b border-[#123524]/10 ${className}`}>{children}</div>;
}

export function CardBody({ children, className = '' }) {
  return <div className={`p-6 ${className}`}>{children}</div>;
}

export function CardFooter({ children, className = '' }) {
  return (
    <div className={`p-4 bg-[#F8F5EE] border-t border-[#123524]/10 ${className}`}>
      {children}
    </div>
  );
}

export default Card;
