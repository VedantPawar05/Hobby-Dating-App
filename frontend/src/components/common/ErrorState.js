import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import Button from './Button.js';

export function ErrorState({
  title = 'Something went wrong',
  message = 'An unexpected error occurred while loading content.',
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="bg-white border border-[#F58FA3]/60 rounded-3xl py-10 px-6 flex flex-col items-center justify-center text-center max-w-lg mx-auto"
    >
      <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#991B1B] flex items-center justify-center mb-4">
        <AlertTriangle className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="font-display text-lg font-bold text-[#123524] mb-1.5">{title}</h3>
      <p className="text-sm text-[#123524]/75 max-w-sm mb-5 leading-relaxed">{message}</p>
      {onRetry && (
        <Button variant="primary" size="md" onClick={onRetry}>
          <RefreshCw className="w-4 h-4 mr-2" aria-hidden="true" />
          Try Again
        </Button>
      )}
    </div>
  );
}

export default ErrorState;
