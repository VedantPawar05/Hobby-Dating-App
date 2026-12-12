import React from 'react';

export default function MainLayout({ children }) {
  return (
    <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg lg:px-gutter-xl py-gutter-lg w-full">
      {children}
    </div>
  );
}
