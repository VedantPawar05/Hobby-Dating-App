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
      className="bg-light-surface-container border border-light-error rounded-lg py-12 px-6 flex flex-col items-center justify-center text-center max-w-xl mx-auto"
    >
      <div className="w-12 h-12 rounded-full bg-light-error-container text-light-error flex items-center justify-center mb-3">
        <AlertTriangle className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="font-title text-title-lg text-charcoal-text mb-1.5">{title}</h3>
      <p className="text-body-md text-light-on-surface-variant max-w-md mb-5">{message}</p>
      {onRetry && (
        <Button variant="outline" size="md" onClick={onRetry}>
          <RefreshCw className="w-4 h-4 mr-2" aria-hidden="true" />
          Try Again
        </Button>
      )}
    </div>
  );
}

export default ErrorState;
