'use client';

import React from 'react';

export function Table({ children, className = '' }) {
  return (
    <div className={`vm-table-wrap ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">{children}</table>
      </div>
    </div>
  );
}

export function TableHead({ children, className = '' }) {
  return (
    <thead
      className={`border-b border-[#123524]/10 bg-[#F8F5EE] text-xs uppercase tracking-wider text-[#123524]/65 ${className}`}
    >
      {children}
    </thead>
  );
}

export function TableBody({ children, className = '' }) {
  return <tbody className={`divide-y divide-[#123524]/8 ${className}`}>{children}</tbody>;
}

export function TableRow({ children, className = '' }) {
  return (
    <tr className={`hover:bg-[#F8F5EE]/55 transition-colors ${className}`}>{children}</tr>
  );
}

export function TableHeaderCell({ children, className = '' }) {
  return <th className={`py-3.5 px-5 font-bold ${className}`}>{children}</th>;
}

export function TableCell({ children, className = '' }) {
  return <td className={`py-4 px-5 ${className}`}>{children}</td>;
}

export default Table;
