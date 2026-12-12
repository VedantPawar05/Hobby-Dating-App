import React from 'react';
import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading activities...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <Loader2 className="w-8 h-8 text-emerald-primary animate-spin mb-3" />
      <p className="font-label text-label-lg text-light-on-surface-variant">{message}</p>
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div
      aria-busy="true"
      className="bg-light-surface-container border border-light-outline-variant rounded-lg overflow-hidden animate-pulse"
    >
      <div className="h-44 bg-secondary-95" />
      <div className="p-5 space-y-3">
        <div className="h-4 bg-secondary-95 rounded w-1/4" />
        <div className="h-5 bg-secondary-90 rounded w-3/4" />
        <div className="space-y-2 pt-2">
          <div className="h-3.5 bg-secondary-95 rounded w-1/2" />
          <div className="h-3.5 bg-secondary-95 rounded w-2/3" />
        </div>
      </div>
    </div>
  );
}

export default LoadingState;
