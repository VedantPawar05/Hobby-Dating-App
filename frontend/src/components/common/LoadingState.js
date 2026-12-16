import React from 'react';
import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading activities...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#C6E9D1] text-[#123524] flex items-center justify-center mb-3">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
      <p className="text-sm font-semibold text-[#123524]/75">{message}</p>
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div
      aria-busy="true"
      className="bg-white border border-[#123524]/12 rounded-3xl overflow-hidden animate-pulse"
    >
      <div className="h-48 bg-[#123524]/10" />
      <div className="p-5 space-y-3">
        <div className="h-4 bg-[#123524]/10 rounded-full w-1/4" />
        <div className="h-5 bg-[#123524]/15 rounded-full w-3/4" />
        <div className="space-y-2 pt-2">
          <div className="h-3.5 bg-[#123524]/10 rounded-full w-1/2" />
          <div className="h-3.5 bg-[#123524]/10 rounded-full w-2/3" />
        </div>
      </div>
    </div>
  );
}

export default LoadingState;
